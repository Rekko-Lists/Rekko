import { useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, ExternalLink, FileText, Upload, X } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostComposer } from '@/store/usePostComposer';
import { importAnilist, importMalXml, type ImportPlatform, type ImportResult } from '@/lib/importService';
import { extractApiError } from '@/lib/apiErrors';
import { dismissWelcome } from '@/lib/welcome';
import Seo from '@/components/seo/Seo';

const MAL_EXPORT_URL = 'https://myanimelist.net/panel.php?go=export';

const SOURCES: { id: ImportPlatform; name: string; how: string }[] = [
  { id: 'mal', name: 'MyAnimeList', how: 'Export file' },
  { id: 'anilist', name: 'AniList', how: 'Username' },
];

// my_status values in a MyAnimeList export, in the order we show them.
const MAL_STATUSES = ['Watching', 'Completed', 'On-Hold', 'Dropped', 'Plan to Watch'];

interface FilePreview {
  total: number;
  byStatus: { label: string; count: number }[];
}

const styles = {
  page: 'mx-auto w-full max-w-[860px] px-4 py-6 font-gabarito sm:py-10',
  title: 'text-[28px] font-medium leading-tight text-text-main sm:text-[34px]',
  lead: 'mt-2 max-w-[560px] text-[15px] leading-relaxed text-text-secondary',
  card: 'rk-card mt-6',
  tabs: 'grid grid-cols-2 border-b-[1.5px] border-border-light',
  tab: 'relative flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-app-bg sm:px-5',
  tabOn: 'after:absolute after:inset-x-0 after:bottom-[-1.5px] after:h-[2.5px] after:bg-primary',
  tabLogo: 'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[6px] border border-border-light bg-white',
  tabName: 'block text-[15px] font-medium leading-tight text-text-main',
  tabHow: 'block text-[12px] text-text-muted',
  body: 'p-4 sm:p-6',
  steps: 'flex flex-col gap-5',
  step: 'grid grid-cols-[28px_minmax(0,1fr)] gap-3',
  stepNum: 'flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-border text-[13px] font-medium text-text-secondary',
  stepNumDone: 'border-primary bg-primary text-white',
  stepTitle: 'text-[15px] font-medium leading-7 text-text-main',
  stepText: 'text-[13px] leading-relaxed text-text-secondary',
  drop: 'mt-2 flex w-full flex-col items-center justify-center gap-1.5 rounded-card border-[1.5px] border-dashed border-border px-4 py-8 text-center transition-colors hover:border-primary',
  dropOver: '!border-primary bg-primary/10',
  dropMain: 'text-[14px] text-text-main',
  dropHint: 'text-[12px] text-text-muted',
  file: 'mt-2 rounded-card border-[1.5px] border-border bg-app-bg p-3',
  fileHead: 'flex items-center gap-2 text-[14px] text-text-main',
  counts: 'mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-5',
  countNum: 'block text-[18px] font-medium leading-tight text-text-main tabular-nums',
  countLabel: 'block text-[12px] text-text-muted',
  prefix: 'flex h-10 items-center rounded-l-btn border-[1.5px] border-r-0 border-border bg-app-bg px-3 text-[13px] text-text-muted',
  input: 'h-10 min-w-0 flex-1 rounded-r-btn border-[1.5px] border-border bg-surface px-3 text-sm text-text-main placeholder:text-text-muted focus:border-primary focus:outline-none',
  actions: 'mt-6 flex flex-wrap items-center gap-3 border-t border-border-light pt-4',
  error: 'mt-4 flex items-start gap-2 text-[13px] text-status-red',
  bar: 'mt-4 h-1 overflow-hidden rounded-full bg-border-light',
  barFill: 'h-full w-1/3 rounded-full bg-primary animate-[rk-slide_1.2s_ease-in-out_infinite] rk-motion',
  doneTitle: 'flex items-center gap-2 text-[20px] font-medium text-text-main',
  doneStats: 'mt-4 grid grid-cols-3 gap-3',
  doneStat: 'rounded-card border border-border-light bg-app-bg px-3 py-2.5',
  failList: 'mt-4 max-h-32 overflow-y-auto rounded-card bg-app-bg p-3 text-[12px] leading-relaxed text-text-secondary',
  next: 'mt-8',
  nextList: 'mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3',
  nextItem: 'rk-card group block p-4 text-left transition-colors hover:border-text-secondary',
  nextTitle: 'flex items-center justify-between text-[15px] font-medium text-text-main group-hover:text-primary',
  nextText: 'mt-1 text-[13px] leading-relaxed text-text-secondary',
  skip: 'mt-6 text-[13px] text-text-secondary underline-offset-2 hover:text-text-main hover:underline',
};

function MalLogo() {
  return <span className="text-[12px] font-extrabold tracking-tight" style={{ color: '#2e51a2' }}>MAL</span>;
}

function AniListLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8.9 4H4.2v16h3.5v-5.1l4.6 5.1h4.5L11 13.3 16.9 4h-4.2l-3.2 5.4z" fill="#02a9ff" />
      <rect x="14.5" y="4" width="5.3" height="3.4" rx="1.1" fill="#02a9ff" />
    </svg>
  );
}

/** MyAnimeList hands out a gzipped export; unpack it here so nobody has to unzip by hand. */
async function readExport(file: File): Promise<File> {
  if (!/\.gz$/i.test(file.name)) return file;
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot open .gz files. Unzip the export and drop the .xml instead.');
  }
  const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
  const blob = await new Response(stream).blob();
  return new File([blob], file.name.replace(/\.gz$/i, ''), { type: 'text/xml' });
}

async function previewExport(file: File): Promise<FilePreview> {
  const doc = new DOMParser().parseFromString(await file.text(), 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('That file is not a valid MyAnimeList export.');
  const statuses = [...doc.querySelectorAll('anime > my_status')].map((node) => node.textContent?.trim() ?? '');
  if (statuses.length === 0) throw new Error('No anime found in that file. Make sure you exported the anime list.');
  return {
    total: statuses.length,
    byStatus: MAL_STATUSES.map((label) => ({ label, count: statuses.filter((s) => s === label).length })),
  };
}

export default function Welcome() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const openComposer = usePostComposer((s) => s.open);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [source, setSource] = useState<ImportPlatform>('mal');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<FilePreview | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  const canSubmit = source === 'mal' ? Boolean(file) : username.trim().length > 0;

  function selectSource(next: ImportPlatform) {
    if (loading) return;
    setSource(next);
    setError(null);
  }

  async function takeFile(picked: File | undefined) {
    if (!picked) return;
    setError(null);
    try {
      const xml = await readExport(picked);
      setPreview(await previewExport(xml));
      setFile(xml);
    } catch (err) {
      setFile(null);
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    }
  }

  function clearFile() {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragOver(false);
    void takeFile(event.dataTransfer.files?.[0]);
  }

  async function handleImport() {
    if (!canSubmit || loading) return;
    setLoading(true);
    setError(null);
    try {
      setResult(source === 'mal' ? await importMalXml(file as File) : await importAnilist(username.trim()));
    } catch (err: unknown) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }

  function finish(to: string) {
    dismissWelcome();
    navigate(to);
  }

  return (
    <div className={styles.page}>
      <Seo title="Welcome to Rekko" description="Get started on Rekko — import your anime list and explore the community." noindex />
      <style>{'@keyframes rk-slide{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}'}</style>

      <h1 className={styles.title}>{user?.username ? `Welcome, ${user.username}` : 'Welcome to Rekko'}</h1>
      <p className={styles.lead}>
        Already keep a list somewhere else? Bring it over and pick up where you left off. Scores, progress and
        statuses come with it.
      </p>

      <section className={styles.card} aria-label="Import your list">
        {result ? (
          <div className={styles.body}>
            <h2 className={styles.doneTitle}>
              <Check size={22} className="text-status-green" />
              Your list is on Rekko
            </h2>
            <div className={styles.doneStats}>
              <div className={styles.doneStat}>
                <span className={styles.countNum}>{result.imported}</span>
                <span className={styles.countLabel}>imported</span>
              </div>
              <div className={styles.doneStat}>
                <span className={styles.countNum}>{result.skipped}</span>
                <span className={styles.countLabel}>already there</span>
              </div>
              <div className={styles.doneStat}>
                <span className={styles.countNum}>{result.failed.length}</span>
                <span className={styles.countLabel}>not found</span>
              </div>
            </div>
            {result.failed.length > 0 && (
              <div className={styles.failList}>
                {result.failed.slice(0, 30).map((item) => (
                  <div key={item.malId}>MAL #{item.malId}: {item.reason}</div>
                ))}
                {result.failed.length > 30 && <div>and {result.failed.length - 30} more</div>}
              </div>
            )}
            <div className={styles.actions}>
              <button type="button" className="rk-btn-primary" onClick={() => finish('/list')}>
                See my list <ArrowRight size={15} />
              </button>
              <button type="button" className="rk-btn" onClick={() => finish('/feed')}>
                Go to the feed
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className={styles.tabs} role="tablist" aria-label="Where is your list">
              {SOURCES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={source === item.id}
                  className={`${styles.tab} ${source === item.id ? styles.tabOn : ''}`}
                  onClick={() => selectSource(item.id)}
                >
                  <span className={styles.tabLogo}>{item.id === 'mal' ? <MalLogo /> : <AniListLogo />}</span>
                  <span>
                    <span className={styles.tabName}>{item.name}</span>
                    <span className={styles.tabHow}>{item.how}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className={styles.body}>
              {source === 'mal' ? (
                <div className={styles.steps}>
                  <div className={styles.step}>
                    <span className={styles.stepNum}>1</span>
                    <div>
                      <h2 className={styles.stepTitle}>Download your list from MyAnimeList</h2>
                      <p className={styles.stepText}>
                        On the export page choose "Anime List" and press Export. You get a small .xml.gz file.
                      </p>
                      <a href={MAL_EXPORT_URL} target="_blank" rel="noreferrer" className="rk-btn mt-2">
                        Open the export page <ExternalLink size={14} />
                      </a>
                    </div>
                  </div>

                  <div className={styles.step}>
                    <span className={`${styles.stepNum} ${file ? styles.stepNumDone : ''}`}>
                      {file ? <Check size={14} strokeWidth={3} /> : 2}
                    </span>
                    <div>
                      <h2 className={styles.stepTitle}>Drop the file here</h2>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".xml,.gz,text/xml,application/xml,application/gzip"
                        className="hidden"
                        onChange={(e) => void takeFile(e.target.files?.[0])}
                      />
                      {file && preview ? (
                        <div className={styles.file}>
                          <div className={styles.fileHead}>
                            <FileText size={16} className="flex-shrink-0 text-primary" />
                            <span className="min-w-0 flex-1 truncate">{file.name}</span>
                            <span className="text-text-muted">{preview.total} anime</span>
                            <button
                              type="button"
                              onClick={clearFile}
                              disabled={loading}
                              aria-label="Remove file"
                              className="flex h-8 w-8 items-center justify-center text-text-muted hover:text-status-red"
                            >
                              <X size={15} />
                            </button>
                          </div>
                          <div className={styles.counts}>
                            {preview.byStatus.map((item) => (
                              <div key={item.label}>
                                <span className={styles.countNum}>{item.count}</span>
                                <span className={styles.countLabel}>{item.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={`${styles.drop} ${dragOver ? styles.dropOver : ''}`}
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={handleDrop}
                        >
                          <Upload size={20} className="text-text-muted" />
                          <span className={styles.dropMain}>Drag the export here, or click to choose it</span>
                          <span className={styles.dropHint}>.xml.gz straight from MyAnimeList works, no need to unzip</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className={styles.steps}>
                  <div className={styles.step}>
                    <span className={`${styles.stepNum} ${username.trim() ? styles.stepNumDone : ''}`}>
                      {username.trim() ? <Check size={14} strokeWidth={3} /> : 1}
                    </span>
                    <div>
                      <label htmlFor="anilist-username" className={`${styles.stepTitle} block`}>
                        Your AniList username
                      </label>
                      <div className="mt-2 flex max-w-[420px]">
                        <span className={styles.prefix}>anilist.co/user/</span>
                        <input
                          id="anilist-username"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') void handleImport(); }}
                          autoComplete="off"
                          spellCheck={false}
                          className={styles.input}
                        />
                      </div>
                      <p className={`${styles.stepText} mt-2`}>
                        The profile has to be public. Nothing to download and no password needed.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <p className={styles.error} role="alert">
                  <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
                  {error}
                </p>
              )}

              {loading && (
                <div className={styles.bar} role="progressbar" aria-label="Importing">
                  <div className={styles.barFill} />
                </div>
              )}

              <div className={styles.actions}>
                <button type="button" className="rk-btn-primary !h-10 !px-5" disabled={!canSubmit || loading} onClick={handleImport}>
                  {loading
                    ? 'Importing, this can take a minute'
                    : source === 'mal' && preview
                      ? `Import ${preview.total} anime`
                      : 'Import my list'}
                </button>
                {!loading && (
                  <span className="text-[13px] text-text-muted">Anime already on your Rekko list are left as they are.</span>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      <section className={styles.next}>
        <h2 className="rk-heading-sm">Or start from here</h2>
        <div className={styles.nextList}>
          <Link to="/animes" className={styles.nextItem} onClick={dismissWelcome}>
            <span className={styles.nextTitle}>Browse the catalogue <ArrowRight size={15} /></span>
            <p className={styles.nextText}>Add what you are watching and score what you have finished.</p>
          </Link>
          <button type="button" className={styles.nextItem} onClick={() => openComposer('RECOMMENDATION')}>
            <span className={styles.nextTitle}>Recommend an anime <ArrowRight size={15} /></span>
            <p className={styles.nextText}>Good recommendations earn reputation on the leaderboard.</p>
          </button>
          <Link to="/animedle" className={styles.nextItem} onClick={dismissWelcome}>
            <span className={styles.nextTitle}>Play today's Animedle <ArrowRight size={15} /></span>
            <p className={styles.nextText}>A new set of guessing challenges every day.</p>
          </Link>
        </div>
        <button type="button" className={styles.skip} onClick={() => finish('/feed')}>
          Skip for now
        </button>
      </section>
    </div>
  );
}
