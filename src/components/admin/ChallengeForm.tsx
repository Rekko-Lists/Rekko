import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { extractApiError } from '@/lib/apiErrors';
import AnimePicker, { type PickedAnime } from './challenges/AnimePicker';
import FileField from './challenges/FileField';
import {
  ANIME_IMAGES,
  AUDIO_MIME,
  EMOJI_COUNT,
  FILES_BY_TYPE,
  IMAGE_MIME,
  MAX_FILE_BYTES,
  TYPE_META,
  TYPE_ORDER,
  formatDate,
  mediaUrl,
  readEmojis,
  type AdminChallenge,
  type ChallengeType,
  type FileKey,
} from './challenges/shared';

interface ChallengeFormProps {
  date: string;
  onSuccess: () => void;
  onCancel?: () => void;
  /** Present together with `challengeId` when editing. */
  initialData?: AdminChallenge;
  challengeId?: number;
  /** New challenge: type selected when the form opens. */
  defaultType?: ChallengeType;
  /** New challenge: types the day does not have yet. Defaults to all four. */
  availableTypes?: ChallengeType[];
}

type MediaType = 'opening' | 'ending';
type FieldErrors = Partial<Record<'anime' | 'emojis' | FileKey, string>>;

const NO_FILES: Record<FileKey, File | null> = {
  hard: null, medium: null, easy: null, veryEasy: null, character: null, opening: null,
};

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

const styles = {
  form:       'rk-card scroll-mt-4 p-4 font-gabarito sm:p-6',
  head:       'flex flex-wrap items-end justify-between gap-x-4 gap-y-1',
  headDate:   'pb-2 text-sm text-text-secondary',
  fields:     'mt-5 flex min-w-0 flex-col gap-5 border-0 p-0',
  chips:      'flex flex-wrap gap-1.5',
  note:       'mt-1.5 text-[13px] leading-snug text-text-muted',
  imageGrid:  'grid gap-x-6 gap-y-5 sm:grid-cols-2',
  select:     'rk-input h-10 max-w-[200px] text-base sm:h-9 sm:text-sm',
  emojiRow:   'flex gap-2',
  emojiInput: 'h-11 w-11 flex-none rounded-btn border-[1.5px] border-border bg-surface p-0 text-center text-xl focus:border-primary focus:outline-none',
  emojiErr:   'border-status-red',
  error:      'mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-status-red',
  formError:  'flex items-start gap-1.5 text-sm leading-snug text-status-red',
  footer:     'mt-6 flex flex-col gap-3 border-t border-border-light pt-4',
  buttons:    'flex flex-wrap items-center gap-2',
  submit:     'rk-btn-primary h-10 min-w-[150px] sm:h-9',
  cancel:     'rk-btn-ghost h-10 sm:h-9',
};

function checkFile(key: FileKey, file: File): string | null {
  const audio = key === 'opening';
  // Some browsers report no MIME type for .mp3; trust the extension then.
  const typeOk = audio
    ? AUDIO_MIME.includes(file.type) || (!file.type && /\.mp3$/i.test(file.name))
    : IMAGE_MIME.includes(file.type);
  if (!typeOk) return audio ? 'Use an MP3 file.' : 'Use a JPG, PNG or WebP image.';
  if (file.size > MAX_FILE_BYTES) return 'This file is over the 10 MB limit.';
  return null;
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function ChallengeForm({
  date,
  onSuccess,
  onCancel,
  initialData,
  challengeId,
  defaultType,
  availableTypes,
}: ChallengeFormProps) {
  const isEdit = challengeId !== undefined;
  const typeOptions = availableTypes?.length ? availableTypes : TYPE_ORDER;
  const stored = initialData?.data ?? {};

  const [type, setType] = useState<ChallengeType>(
    initialData?.type ?? (defaultType && typeOptions.includes(defaultType) ? defaultType : typeOptions[0]),
  );
  const [anime, setAnime] = useState<PickedAnime | null>(
    initialData?.anime?.malId
      ? {
          malId: initialData.anime.malId,
          name: initialData.anime.name,
          image: initialData.anime.imgMedium || initialData.anime.imgLarge,
        }
      : null,
  );
  const [files, setFiles] = useState<Record<FileKey, File | null>>(NO_FILES);
  const [mediaType, setMediaType] = useState<MediaType>(stored.mediaType === 'ending' ? 'ending' : 'opening');
  const [emojis, setEmojis] = useState<string[]>(() => readEmojis(stored));

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  // Blocks a second submit before React has re-rendered the disabled button.
  const savingRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  function clearError(key: keyof FieldErrors) {
    setErrors(prev => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setFormError(null);
  }

  function pickFile(key: FileKey, file: File | null) {
    if (file) {
      const problem = checkFile(key, file);
      if (problem) {
        setErrors(prev => ({ ...prev, [key]: problem }));
        return;
      }
    }
    setFiles(prev => ({ ...prev, [key]: file }));
    clearError(key);
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (!anime && !isEdit) found.anime = 'Choose the anime players have to guess.';

    // A new challenge needs all of its media; when editing, files are optional
    // and only replace what is already stored.
    if (!isEdit) {
      for (const key of FILES_BY_TYPE[type]) {
        if (!files[key]) found[key] = key === 'opening' ? 'Add the audio file.' : 'Add this image.';
      }
    }
    if (type === 'emoji' && emojis.some(e => !e.trim())) {
      found.emojis = `Fill in all ${EMOJI_COUNT} emojis.`;
    }
    return found;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (savingRef.current) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Some fields need attention before this can be saved.');
      return;
    }

    const cleanEmojis = emojis.map(x => x.trim());
    const chosenFiles = FILES_BY_TYPE[type].filter(key => files[key]);

    if (isEdit) {
      const unchanged =
        chosenFiles.length === 0 &&
        (type !== 'opening' || mediaType === stored.mediaType) &&
        (type !== 'emoji' || sameJson(cleanEmojis, readEmojis(stored)));
      if (unchanged) {
        setFormError('Nothing has changed yet.');
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setFormError(null);

    try {
      // Each submit sends exactly one challenge, and the backend always
      // enriches it at array index 0, so file fields must use index 0.
      const idx = 0;
      const challengePayload = {
        date,
        challenges: [
          {
            type,
            malId: anime?.malId ?? 0,
            ...(type === 'emoji' ? { data: { emojis: cleanEmojis } } : {}),
            ...(type === 'opening' ? { data: { mediaType } } : {}),
          },
        ],
      };

      const formData = new FormData();
      formData.append('challenges', JSON.stringify(challengePayload));
      for (const key of chosenFiles) {
        formData.append(`challenge_${idx}_${key}`, files[key] as File);
      }

      if (!isEdit) {
        await api.post('/challenges', formData, MULTIPART);
      } else {
        // What the row should hold once this edit is applied.
        const wanted: Record<string, unknown> = { ...stored };
        if (type === 'opening') wanted.mediaType = mediaType;
        if (type === 'emoji') {
          for (let i = 1; i <= EMOJI_COUNT; i++) delete wanted[`emoji${i}`];
          wanted.emojis = cleanEmojis;
        }

        // PATCH reads `type` and `date` (the upload folder) next to the files,
        // or a `data` JSON field when there are none.
        formData.append('type', type);
        formData.append('date', date);
        if (chosenFiles.length === 0) formData.append('data', JSON.stringify(wanted));

        const res = await api.patch<{ data?: { challenge?: { data?: Record<string, unknown> } } }>(
          `/challenges/${challengeId}`,
          formData,
          MULTIPART,
        );

        // An upload makes the backend store only the uploaded fields, dropping
        // the other images or the opening/ending flag. Put those back.
        if (chosenFiles.length > 0) {
          const saved = res.data?.data?.challenge?.data ?? {};
          const merged = { ...wanted, ...saved };
          // Only when the reply really carries the new uploads; otherwise
          // `merged` would point back at the old files.
          const replyHasUploads = chosenFiles.every(key => mediaUrl(saved[key]));
          const lost = Object.keys(merged).some(key => !sameJson(merged[key], saved[key]));
          if (replyHasUploads && lost) {
            const restore = new FormData();
            restore.append('type', type);
            restore.append('date', date);
            restore.append('data', JSON.stringify(merged));
            await api.patch(`/challenges/${challengeId}`, restore, MULTIPART);
          }
        }
      }

      onSuccess();
    } catch (err: unknown) {
      setFormError(extractApiError(err, 'Could not save the challenge. Please try again.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const typeLabel = TYPE_META[type].label;

  let submitLabel = isEdit ? 'Save changes' : 'Create challenge';
  if (saving) submitLabel = isEdit ? 'Saving…' : 'Creating…';

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className={styles.form}>
      <div className={styles.head}>
        <h3 className="rk-heading">{isEdit ? `Edit ${typeLabel} challenge` : 'New challenge'}</h3>
        <span className={styles.headDate}>{formatDate(date, 'short')}</span>
      </div>

      <fieldset disabled={saving} className={styles.fields}>
        {!isEdit && (
          <div>
            <span id="challenge-type-label" className="rk-label">Type</span>
            <div className={styles.chips} role="group" aria-labelledby="challenge-type-label">
              {typeOptions.map(option => {
                const Icon = TYPE_META[option].icon;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={type === option}
                    className={`rk-chip h-9 ${type === option ? 'rk-chip-on' : ''}`}
                    onClick={() => {
                      setType(option);
                      setErrors(prev => (prev.anime ? { anime: prev.anime } : {}));
                      setFormError(null);
                    }}
                  >
                    <Icon size={14} />
                    {TYPE_META[option].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="challenge-anime" className="rk-label">Anime</label>
          <AnimePicker
            id="challenge-anime"
            value={anime}
            locked={isEdit}
            error={errors.anime}
            onChange={next => {
              setAnime(next);
              clearError('anime');
            }}
          />
          {isEdit && (
            <p className={styles.note}>The anime is fixed once the challenge exists.</p>
          )}
        </div>

        {type === 'anime' && (
          <div className={styles.imageGrid}>
            {ANIME_IMAGES.map(img => (
              <FileField
                key={img.key}
                id={`challenge-file-${img.key}`}
                kind="image"
                label={`${img.label} image`}
                hint={img.hint}
                file={files[img.key]}
                existingUrl={mediaUrl(stored[img.key])}
                error={errors[img.key]}
                onPick={file => pickFile(img.key, file)}
              />
            ))}
          </div>
        )}

        {type === 'character' && (
          <FileField
            id="challenge-file-character"
            kind="image"
            label="Character image"
            file={files.character}
            existingUrl={mediaUrl(stored.character)}
            error={errors.character}
            onPick={file => pickFile('character', file)}
          />
        )}

        {type === 'opening' && (
          <>
            <div>
              <label htmlFor="challenge-media-type" className="rk-label">Theme</label>
              <select
                id="challenge-media-type"
                className={styles.select}
                value={mediaType}
                onChange={e => {
                  setMediaType(e.target.value as MediaType);
                  setFormError(null);
                }}
              >
                <option value="opening">Opening</option>
                <option value="ending">Ending</option>
              </select>
            </div>
            <FileField
              id="challenge-file-opening"
              kind="audio"
              label="Audio"
              hint="MP3, up to 10 MB"
              file={files.opening}
              existingUrl={mediaUrl(stored.opening)}
              error={errors.opening}
              onPick={file => pickFile('opening', file)}
            />
          </>
        )}

        {type === 'emoji' && (
          <div>
            <span id="challenge-emojis-label" className="rk-label">
              Emojis<span className="ml-1 font-normal text-text-muted">five clues, in order</span>
            </span>
            <div className={styles.emojiRow} role="group" aria-labelledby="challenge-emojis-label">
              {emojis.map((emoji, i) => (
                <input
                  key={i}
                  type="text"
                  inputMode="text"
                  aria-label={`Emoji ${i + 1}`}
                  aria-invalid={errors.emojis && !emoji.trim() ? true : undefined}
                  value={emoji}
                  maxLength={8}
                  autoComplete="off"
                  onChange={e => {
                    const next = [...emojis];
                    next[i] = e.target.value;
                    setEmojis(next);
                    clearError('emojis');
                  }}
                  className={`${styles.emojiInput} ${errors.emojis && !emoji.trim() ? styles.emojiErr : ''}`}
                />
              ))}
            </div>
            {errors.emojis && (
              <p role="alert" className={styles.error}>
                <AlertCircle size={15} className="mt-px flex-none" />
                <span>{errors.emojis}</span>
              </p>
            )}
          </div>
        )}
      </fieldset>

      <div className={styles.footer}>
        {formError && (
          <p role="alert" className={styles.formError}>
            <AlertCircle size={16} className="mt-px flex-none" />
            <span>{formError}</span>
          </p>
        )}
        <div className={styles.buttons}>
          <button type="submit" disabled={saving} className={styles.submit}>
            {saving && <Loader2 size={15} className="animate-spin" />}
            {submitLabel}
          </button>
          {onCancel && (
            <button type="button" disabled={saving} onClick={onCancel} className={styles.cancel}>
              Cancel
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
