import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Music, Upload, X } from 'lucide-react';
import { AUDIO_ACCEPT, IMAGE_ACCEPT, formatBytes } from './shared';

interface Props {
  id: string;
  label: string;
  /** Short note next to the label, e.g. the reveal order. */
  hint?: string;
  kind: 'image' | 'audio';
  /** File picked in this session, not uploaded yet. */
  file: File | null;
  /** URL of the file already stored for this slot, when editing. */
  existingUrl?: string;
  error?: string;
  onPick: (file: File | null) => void;
}

const styles = {
  hint:      'ml-1 font-normal text-text-muted',
  row:       'flex items-center gap-3',
  thumb:     'h-[54px] w-24 flex-none rounded-[4px] border-[1.5px] border-border bg-app-bg object-cover',
  empty:     'flex h-[54px] w-24 flex-none items-center justify-center rounded-[4px] border-[1.5px] border-dashed border-border text-text-muted',
  emptyErr:  'border-status-red text-status-red',
  side:      'flex min-w-0 flex-1 flex-col items-start gap-1.5',
  fileName:  'max-w-full truncate text-[13px] leading-tight text-text-main',
  fileMuted: 'text-[13px] leading-tight text-text-muted',
  actions:   'flex flex-wrap items-center gap-1',
  pick:      'rk-btn h-8 px-2.5 text-[13px]',
  remove:    'rk-btn-ghost h-8 px-2 text-[13px]',
  audio:     'mt-2 block h-9 w-full max-w-[320px]',
  error:     'mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug text-status-red',
};

/** One upload slot: label, a preview of what is chosen or stored, and the picker. */
export default function FileField({ id, label, hint, kind, file, existingUrl, error, onPick }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setLocalUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setLocalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const previewUrl = localUrl ?? existingUrl ?? '';
  const hasStored = Boolean(existingUrl);
  const errorId = `${id}-error`;

  let status = 'No file chosen';
  if (file) status = `${file.name} (${formatBytes(file.size)})`;
  else if (hasStored) status = 'Current file';

  return (
    <div>
      <span id={`${id}-label`} className="rk-label">
        {label}
        {hint && <span className={styles.hint}>{hint}</span>}
      </span>

      <div className={styles.row}>
        {kind === 'image' && (
          previewUrl
            ? <img src={previewUrl} alt="" className={styles.thumb} />
            : (
              <span className={`${styles.empty} ${error ? styles.emptyErr : ''}`} aria-hidden="true">
                <ImagePlus size={18} />
              </span>
            )
        )}
        {kind === 'audio' && !previewUrl && (
          <span className={`${styles.empty} ${error ? styles.emptyErr : ''}`} aria-hidden="true">
            <Music size={18} />
          </span>
        )}

        <div className={styles.side}>
          <span className={file ? styles.fileName : styles.fileMuted} title={file?.name}>{status}</span>
          <div className={styles.actions}>
            <button
              type="button"
              id={id}
              className={styles.pick}
              aria-labelledby={`${id}-label ${id}`}
              aria-describedby={error ? errorId : undefined}
              onClick={() => inputRef.current?.click()}
            >
              <Upload size={14} />
              {file || hasStored ? 'Replace' : 'Choose file'}
            </button>
            {file && (
              <button type="button" className={styles.remove} onClick={() => onPick(null)}>
                <X size={14} />
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {kind === 'audio' && previewUrl && (
        <audio controls preload="none" src={previewUrl} className={styles.audio} />
      )}

      <input
        ref={inputRef}
        type="file"
        accept={kind === 'image' ? IMAGE_ACCEPT : AUDIO_ACCEPT}
        className="hidden"
        tabIndex={-1}
        onChange={e => {
          const picked = e.target.files?.[0] ?? null;
          // Reset so picking the same file again still fires a change.
          e.target.value = '';
          if (picked) onPick(picked);
        }}
      />

      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          <AlertCircle size={15} className="mt-px flex-none" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
