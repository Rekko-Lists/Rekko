import { useRef, useState, useEffect, useCallback, useId } from 'react';
import { X, ImageIcon } from 'lucide-react';
import { createPost, type PostType } from '@/lib/postService';
import { usePostComposer, type ComposerCommunity } from '@/store/usePostComposer';
import { searchAnimes } from '@/lib/searchService';
import { extractApiError } from '@/lib/apiErrors';
import type { Anime } from '@/types/anime';

const MAX_TITLE = 120;
const MAX_DESC = 1500;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_ANIMES = 10;
const DEBOUNCE_MS = 300;
const SEARCH_MIN_CHARS = 3;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Which kind the modal starts on. */
  initialType?: PostType;
  /** Comunidad en la que se publica, si no es el feed. */
  community?: ComposerCommunity | null;
}

const TYPE_OPTIONS: { value: PostType; label: string; hint: string }[] = [
  { value: 'RECOMMENDATION', label: 'Recommendation', hint: 'Tell people what to watch' },
  { value: 'POST', label: 'Post', hint: 'Anything else on your mind' },
];

const field =
  'w-full rounded-btn border-[1.5px] border-border bg-app-bg text-text-main text-sm px-3 py-2.5 placeholder:text-text-muted focus:outline-none focus:border-primary transition-colors';

export default function CreatePostModal({ isOpen, onClose, initialType = 'POST', community = null }: Props) {
  const markPublished = usePostComposer((s) => s.markPublished);
  const [type, setType] = useState<PostType>(initialType);
  const isRecommendation = type === 'RECOMMENDATION';

  useEffect(() => {
    if (isOpen) setType(initialType);
  }, [isOpen, initialType]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  const headingId = useId();
  onCloseRef.current = onClose;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const animeInputRef = useRef<HTMLInputElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState('');

  const [animeQuery, setAnimeQuery] = useState('');
  const [animeResults, setAnimeResults] = useState<Anime[]>([]);
  const [selectedAnimes, setSelectedAnimes] = useState<Anime[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  useEffect(() => {
    if (animeResults.length || searchLoading) {
      resultsRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [animeResults, searchLoading]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    titleRef.current?.focus();

    function focusableElements() {
      return Array.from(dialog?.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      ) ?? []).filter((element) =>
        !element.hasAttribute('disabled') && element.tabIndex >= 0 && element.getClientRects().length > 0
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        const elements = focusableElements();
        const first = elements[0];
        const last = elements[elements.length - 1];
        if (!first || !last) {
          event.preventDefault();
          dialog?.focus();
        } else if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    function handleFocus(event: FocusEvent) {
      if (dialog && !dialog.contains(event.target as Node)) {
        (focusableElements()[0] ?? dialog).focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocus);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocus);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  // Clean up object URL on photo change or unmount
  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  // Cancel pending search + debounce timer on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  function resetForm() {
    setTitle('');
    setDescription('');
    setPhoto(null);
    // Use the functional updater so we always read the latest URL, not the
    // stale closure value captured by the effect that calls resetForm.
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setImageError('');
    setAnimeQuery('');
    setAnimeResults([]);
    setSelectedAnimes([]);
    setError('');
    setLoading(false);
    setSearchLoading(false);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Image must be 2 MB or less.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setImageError('');
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function removePhoto() {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhoto(null);
    setPhotoPreview(null);
    setImageError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  const runSearch = useCallback(async (query: string) => {
    if (query.trim().length < SEARCH_MIN_CHARS) {
      setAnimeResults([]);
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    setSearchLoading(true);
    try {
      const results = await searchAnimes(query, abortRef.current.signal);
      // Filter out already-selected animes
      setAnimeResults(
        results.filter((r) => !selectedAnimes.some((s) => s.malId === r.malId))
      );
    } catch (err: unknown) {
      // Ignore aborted / cancelled requests (Axios uses 'ERR_CANCELED')
      const isAbort =
        (err as { name?: string })?.name === 'AbortError' ||
        (err as { code?: string })?.code === 'ERR_CANCELED' ||
        (err as { name?: string })?.name === 'CanceledError';
      if (!isAbort) {
        setAnimeResults([]);
      }
    } finally {
      setSearchLoading(false);
    }
  }, [selectedAnimes]);

  function handleAnimeQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const q = e.target.value;
    setAnimeQuery(q);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSearch(q);
    }, DEBOUNCE_MS);
  }

  function addAnime(anime: Anime) {
    if (selectedAnimes.length >= MAX_ANIMES) return;
    if (selectedAnimes.some((a) => a.malId === anime.malId)) return;
    if (selectedAnimes.length === MAX_ANIMES - 1) {
      cancelButtonRef.current?.focus();
    } else {
      animeInputRef.current?.focus();
    }
    setSelectedAnimes((prev) => [...prev, anime]);
    setAnimeQuery('');
    setAnimeResults([]);
  }

  function removeAnime(malId: number) {
    setSelectedAnimes((prev) => prev.filter((a) => a.malId !== malId));
  }

  async function handleSubmit() {
    if (!title.trim()) {
      setError('A title is required.');
      return;
    }
    if (isRecommendation && selectedAnimes.length === 0) {
      setError('Pick at least one anime to recommend.');
      animeInputRef.current?.focus();
      return;
    }
    setError('');
    setLoading(true);
    try {
      await createPost({
        title: title.trim(),
        description: description.trim() || undefined,
        animeIds: selectedAnimes.map((a) => a.malId),
        photo,
        type,
        spoiler,
        communitySlug: community?.slug,
      });
      markPublished();
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Could not create post. Please try again.'));
    } finally {
      setLoading(false);
    }
  }

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={handleOverlayClick}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        className="bg-surface rounded-card border-[1.5px] border-border w-full max-w-xl flex flex-col font-gabarito max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 border-b border-border-light">
          <h2 id={headingId} className="text-[18px] font-medium text-text-main">{isRecommendation ? 'New recommendation' : 'New post'}{community ? ` in ${community.name}` : ''}</h2>
          <button
            className="min-w-11 min-h-11 inline-flex items-center justify-center text-text-muted hover:text-text-main transition-colors"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col gap-4 px-5 py-4">

          {/* Kind of post */}
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kind of post">
            {TYPE_OPTIONS.map((option) => {
              const active = option.value === type;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setType(option.value)}
                  className={`rounded-btn border-[1.5px] px-3 py-2 text-left transition-colors ${
                    active ? 'border-primary bg-primary/10' : 'border-border hover:border-text-secondary'
                  }`}
                >
                  <span className="block text-sm font-medium text-text-main">{option.label}</span>
                  <span className="block text-xs text-text-muted">{option.hint}</span>
                </button>
              );
            })}
          </div>

{isRecommendation && (<>
          {/* Related animes */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-text-main">{isRecommendation ? 'What are you recommending?' : 'Animes mentioned'}{!isRecommendation && <span className="font-normal text-text-muted"> (optional)</span>}</label>
              <span className="text-xs text-text-muted">{selectedAnimes.length}/{MAX_ANIMES}</span>
            </div>

            {/* Selected chips */}
            {selectedAnimes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedAnimes.map((anime, index) => (
                  <span
                    key={anime.malId}
                    className={`flex items-center gap-1.5 border text-text-main text-xs rounded-[4px] pl-2.5 ${
                      isRecommendation && index === 0 ? 'border-primary bg-primary/10' : 'border-border-light bg-app-bg'
                    }`}
                  >
                    {isRecommendation && index === 0 && <span className="font-medium text-primary-dark">Main</span>}
                    {anime.name}
                    <button
                      onClick={() => removeAnime(anime.malId)}
                      className="h-8 w-8 inline-flex items-center justify-center text-text-muted hover:text-status-red transition-colors"
                      aria-label={`Remove ${anime.name}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search results remain in the modal's scrollable flow. */}
            {selectedAnimes.length < MAX_ANIMES && (
              <div className="relative">
                <input
                  ref={animeInputRef}
                  type="text"
                  value={animeQuery}
                  onChange={handleAnimeQueryChange}
                  placeholder={isRecommendation && selectedAnimes.length > 0 ? 'Add other animes you mention' : 'Search an anime by name'}
                  className={`${field}`}
                />
              </div>
            )}
            {(animeResults.length > 0 || searchLoading) && (
              <div
                ref={resultsRef}
                className="bg-surface border border-border rounded-btn shadow-card max-h-48 overflow-y-auto"
              >
                {searchLoading && (
                  <div className="px-3 py-2 text-sm text-text-muted">Searching...</div>
                )}
                {!searchLoading && animeResults.map((anime) => (
                  <button
                    key={anime.malId}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-app-bg transition-colors text-left"
                     onClick={() => addAnime(anime)}
                  >
                    {anime.imgMedium && (
                      <img
                        src={anime.imgMedium}
                        alt={anime.name}
                        className="w-8 h-10 object-cover rounded-[4px] flex-shrink-0"
                      />
                    )}
                    <span className="text-sm text-text-main line-clamp-2">{anime.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

</>)}

          {/* Title */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-text-main">{isRecommendation ? 'Headline' : 'Title'}</label>
              <span className="text-xs text-text-muted">{MAX_TITLE - title.length}</span>
            </div>
            <input
              ref={titleRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={MAX_TITLE}
              placeholder={isRecommendation ? 'Why should people watch it, in one line' : 'Give it a title'}
              className={`${field}`}
            />
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-text-main">{isRecommendation ? 'Your pitch' : 'Text'}</label>
              <span className="text-xs text-text-muted">{MAX_DESC - description.length}</span>
            </div>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={MAX_DESC}
              placeholder={isRecommendation ? 'What makes it worth the time? No spoilers.' : 'What do you want to talk about?'}
              rows={isRecommendation ? 4 : 6}
              className={`${field} resize-y`}
            />
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-btn border border-border-light px-3 py-2.5">
            <input
              type="checkbox"
              checked={spoiler}
              onChange={(e) => setSpoiler(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#FF9E00]"
            />
            <span className="text-sm leading-snug text-text-main">
              Contains spoilers
              <span className="block text-xs text-text-muted">
                The post stays covered until the reader chooses to see it. Unmarked spoilers get a warning.
              </span>
            </span>
          </label>

          {/* Image upload */}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text-main">Image <span className="font-normal text-text-muted">(optional)</span></label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />

            {photoPreview ? (
              <div className="relative w-full">
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="w-full max-h-48 object-cover rounded-btn border border-border"
                />
                <button
                  className="absolute top-2 right-2 min-w-11 min-h-11 flex items-center justify-center bg-black/60 text-white rounded-full hover:bg-black/80 transition-colors"
                  onClick={removePhoto}
                  aria-label="Remove image"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div
                className="border-[1.5px] border-dashed border-border rounded-btn flex items-center justify-center gap-2 py-3 cursor-pointer hover:border-primary transition-colors"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageIcon size={18} className="text-text-muted" />
                <span className="text-sm text-text-muted">Add an image</span>
                <span className="text-xs text-text-muted">· JPG, PNG or WebP, up to 2 MB</span>
              </div>
            )}

            {imageError && (
              <p className="text-xs text-status-red">{imageError}</p>
            )}
          </div>

{!isRecommendation && (<>
          {/* Related animes */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-text-main">{isRecommendation ? 'What are you recommending?' : 'Animes mentioned'}{!isRecommendation && <span className="font-normal text-text-muted"> (optional)</span>}</label>
              <span className="text-xs text-text-muted">{selectedAnimes.length}/{MAX_ANIMES}</span>
            </div>

            {/* Selected chips */}
            {selectedAnimes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedAnimes.map((anime, index) => (
                  <span
                    key={anime.malId}
                    className={`flex items-center gap-1.5 border text-text-main text-xs rounded-[4px] pl-2.5 ${
                      isRecommendation && index === 0 ? 'border-primary bg-primary/10' : 'border-border-light bg-app-bg'
                    }`}
                  >
                    {isRecommendation && index === 0 && <span className="font-medium text-primary-dark">Main</span>}
                    {anime.name}
                    <button
                      onClick={() => removeAnime(anime.malId)}
                      className="h-8 w-8 inline-flex items-center justify-center text-text-muted hover:text-status-red transition-colors"
                      aria-label={`Remove ${anime.name}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search results remain in the modal's scrollable flow. */}
            {selectedAnimes.length < MAX_ANIMES && (
              <div className="relative">
                <input
                  ref={animeInputRef}
                  type="text"
                  value={animeQuery}
                  onChange={handleAnimeQueryChange}
                  placeholder={isRecommendation && selectedAnimes.length > 0 ? 'Add other animes you mention' : 'Search an anime by name'}
                  className={`${field}`}
                />
              </div>
            )}
            {(animeResults.length > 0 || searchLoading) && (
              <div
                ref={resultsRef}
                className="bg-surface border border-border rounded-btn shadow-card max-h-48 overflow-y-auto"
              >
                {searchLoading && (
                  <div className="px-3 py-2 text-sm text-text-muted">Searching...</div>
                )}
                {!searchLoading && animeResults.map((anime) => (
                  <button
                    key={anime.malId}
                    className="w-full flex items-center gap-3 px-3 py-2 hover:bg-app-bg transition-colors text-left"
                     onClick={() => addAnime(anime)}
                  >
                    {anime.imgMedium && (
                      <img
                        src={anime.imgMedium}
                        alt={anime.name}
                        className="w-8 h-10 object-cover rounded-[4px] flex-shrink-0"
                      />
                    )}
                    <span className="text-sm text-text-main line-clamp-2">{anime.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

</>)}
        </div>

        {/* Footer */}
        <div className="flex flex-col gap-3 px-5 pb-4">
          {error && (
            <p className="text-xs text-status-red text-center">{error}</p>
          )}
          <div className="flex justify-end gap-3">
            <button
              ref={cancelButtonRef}
              className="min-h-11 px-3 text-sm text-text-muted hover:text-text-main transition-colors"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={loading || !title.trim() || (isRecommendation && selectedAnimes.length === 0)}
              className="bg-gradient-cta text-white font-gabarito font-medium text-sm rounded-btn px-5 h-10 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer border-none transition-opacity"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Publishing...
                </span>
              ) : (
                isRecommendation ? 'Recommend' : 'Publish'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
