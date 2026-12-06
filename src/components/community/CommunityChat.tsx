import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import Avatar from '@/components/ui/common/Avatar';
import Spinner from '@/components/ui/common/Spinner';
import TagChip from '@/components/community/TagChip';
import { extractApiError } from '@/lib/apiErrors';
import {
  CHAT_MESSAGE_MAX,
  deleteChatMessage,
  readChat,
  sendChatMessage,
  slowModeWait,
  type ChatMessage,
  type Community,
} from '@/lib/communityService';
import { useAuthStore } from '@/store/useAuthStore';

// How often an open chat asks for new messages. The server answers from
// memory when there is nothing new, so this stays cheap.
const POLL_MS = 3000;

const styles = {
  card: 'rk-card flex h-[min(68vh,640px)] flex-col overflow-hidden',
  list: 'flex-1 overflow-y-auto px-3.5 py-3',
  earlier: 'mb-2 block w-full text-center text-[13px]',
  row: 'group flex items-start gap-2.5 py-1.5',
  rowTight: 'group flex items-start gap-2.5 py-0.5',
  gutter: 'w-[34px] flex-shrink-0',
  head: 'flex flex-wrap items-center gap-x-2 gap-y-0.5',
  name: 'text-[14px] font-medium leading-tight text-text-main hover:text-primary',
  time: 'text-[12px] text-text-muted',
  body: 'whitespace-pre-wrap break-words text-[14px] leading-snug text-text-main',
  del: 'ml-auto flex-shrink-0 rounded-btn p-1 text-text-muted opacity-0 hover:text-status-red focus:opacity-100 group-hover:opacity-100',
  spoiler: 'cursor-pointer rounded-[3px] bg-text-main px-1 text-transparent transition-colors',
  spoilerOpen: 'rounded-[3px] bg-border-light/70 px-1 text-text-main',
  empty: 'flex h-full items-center justify-center text-center text-[14px] text-text-secondary',
  form: 'flex items-end gap-2 border-t border-border-light p-3',
  input: 'rk-input h-auto max-h-[120px] min-h-[42px] min-w-0 flex-1 resize-none py-2.5 text-[14px]',
  foot: 'flex items-center justify-between gap-3 border-t border-border-light px-3.5 py-2 text-[12px] text-text-secondary',
  gate: 'border-t border-border-light p-4 text-center text-[14px] text-text-secondary',
};

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return 'Today';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

/** `||text||` hides text until the reader clicks it, like in Discord. */
function Spoiler({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  if (open) return <span className={styles.spoilerOpen}>{text}</span>;
  return (
    <span
      role="button"
      tabIndex={0}
      className={styles.spoiler}
      aria-label="Spoiler, select to reveal"
      onClick={() => setOpen(true)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpen(true)}
    >
      {text}
    </span>
  );
}

function renderBody(body: string): ReactNode[] {
  return body.split(/(\|\|[^|]+?\|\|)/g).map((part, index) =>
    part.startsWith('||') && part.endsWith('||') && part.length > 4 ? (
      <Spoiler key={index} text={part.slice(2, -2)} />
    ) : (
      part
    ),
  );
}

interface Props {
  community: Community;
  onJoin: () => void;
}

export default function CommunityChat({ community, onJoin }: Props) {
  const me = useAuthStore((s) => s.user);
  const slug = community.slug;
  const isMember = Boolean(community.membership);
  const moderates = community.permissions.includes('CONTENT');
  const tagById = new Map(community.tags.map((tag) => [tag.tagId, tag]));

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(isMember);
  const [hasEarlier, setHasEarlier] = useState(false);
  const [slowmode, setSlowmode] = useState(community.chat.slowmode);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState('');
  const [waitUntil, setWaitUntil] = useState(0);
  const [, tick] = useState(0);

  const listRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);
  const stick = useRef(true);

  const merge = useCallback((incoming: ChatMessage[], removed: number[] = []) => {
    setMessages((prev) => {
      const gone = new Set(removed);
      const known = new Set(prev.map((message) => message.id));
      const next = [...prev.filter((message) => !gone.has(message.id)), ...incoming.filter((m) => !known.has(m.id) && !gone.has(m.id))];
      next.sort((a, b) => a.id - b.id);
      return next.length === prev.length && incoming.length === 0 && removed.every((id) => !known.has(id)) ? prev : next;
    });
    for (const message of incoming) lastId.current = Math.max(lastId.current, message.id);
  }, []);

  // First page, then ask for what is new while the tab is visible.
  useEffect(() => {
    if (!isMember) return;
    let alive = true;
    let timer = 0;

    const poll = async () => {
      if (!alive) return;
      if (!document.hidden) {
        try {
          const data = await readChat(slug, { after: lastId.current });
          if (!alive) return;
          setSlowmode(data.slowmode);
          merge(data.messages, data.removed);
        } catch {
          // A missed round is fine: the next one catches up.
        }
      }
      timer = window.setTimeout(poll, POLL_MS);
    };

    readChat(slug)
      .then((data) => {
        if (!alive) return;
        setSlowmode(data.slowmode);
        setHasEarlier(Boolean(data.hasEarlier));
        merge(data.messages);
      })
      .catch((err) => alive && setNote(extractApiError(err, 'Could not load the chat.')))
      .finally(() => {
        if (!alive) return;
        setLoading(false);
        timer = window.setTimeout(poll, POLL_MS);
      });

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [slug, isMember, merge]);

  // Stay at the bottom unless the reader scrolled up to read.
  useEffect(() => {
    const list = listRef.current;
    if (list && stick.current) list.scrollTop = list.scrollHeight;
  }, [messages]);

  // Slow mode countdown.
  const wait = Math.max(0, Math.ceil((waitUntil - Date.now()) / 1000));
  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => tick((value) => value + 1), 500);
    return () => window.clearTimeout(timer);
  });

  async function loadEarlier() {
    const first = messages[0];
    if (!first) return;
    const list = listRef.current;
    const height = list?.scrollHeight ?? 0;
    stick.current = false;
    try {
      const data = await readChat(slug, { before: first.id });
      setHasEarlier(Boolean(data.hasEarlier));
      merge(data.messages);
      requestAnimationFrame(() => {
        if (list) list.scrollTop = list.scrollHeight - height;
      });
    } catch (err) {
      setNote(extractApiError(err, 'Could not load earlier messages.'));
    }
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const body = text.trim();
    if (!body || sending || wait > 0) return;
    setSending(true);
    setNote('');
    try {
      const data = await sendChatMessage(slug, body);
      setText('');
      stick.current = true;
      merge([data.message]);
      if (data.slowmode > 0 && !moderates) setWaitUntil(Date.now() + data.slowmode * 1000);
    } catch (err) {
      const seconds = slowModeWait(err);
      if (seconds) setWaitUntil(Date.now() + seconds * 1000);
      else setNote(extractApiError(err, 'Could not send the message.'));
    } finally {
      setSending(false);
    }
  }

  async function remove(id: number) {
    try {
      await deleteChatMessage(slug, id);
      merge([], [id]);
    } catch (err) {
      setNote(extractApiError(err, 'Could not remove the message.'));
    }
  }

  if (!community.chat.enabled) {
    return <div className="rk-card p-6 text-[14px] text-text-secondary">Chat is turned off in this community.</div>;
  }

  if (!isMember) {
    return (
      <div className="rk-card p-6 text-[14px] text-text-secondary">
        <p className="mb-3">The chat is for members. Join {community.name} to read it and take part.</p>
        {me ? (
          <button type="button" className="rk-btn rk-btn-primary" onClick={onJoin}>Join</button>
        ) : (
          <Link to="/login" className="rk-btn rk-btn-primary">Log in to join</Link>
        )}
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div
        ref={listRef}
        className={styles.list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {loading ? (
          <div className="flex h-full items-center justify-center"><Spinner /></div>
        ) : messages.length === 0 ? (
          <p className={styles.empty}>Nobody has said anything yet. Say hi.</p>
        ) : (
          <>
            {hasEarlier && (
              <button type="button" className={`rk-link ${styles.earlier}`} onClick={loadEarlier}>
                Load earlier messages
              </button>
            )}
            {messages.map((message, index) => {
              const prev = messages[index - 1];
              const author = message.user?.username ?? null;
              const newDay = !prev || new Date(prev.createdAt).toDateString() !== new Date(message.createdAt).toDateString();
              // Same author within five minutes: no need to repeat the header.
              const grouped =
                !newDay &&
                prev?.user?.username === author &&
                author !== null &&
                new Date(message.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60 * 1000;
              const canRemove = moderates || (author !== null && author === me?.username);
              return (
                <div key={message.id}>
                  {newDay && (
                    <p className="my-2 text-center text-[12px] text-text-muted">{dayLabel(message.createdAt)}</p>
                  )}
                  <div className={grouped ? styles.rowTight : styles.row}>
                    {grouped ? (
                      <span className={styles.gutter} />
                    ) : (
                      <Avatar src={message.user?.profileImage} username={author ?? 'Deleted user'} size="sm" />
                    )}
                    <div className="min-w-0 flex-1">
                      {!grouped && (
                        <div className={styles.head}>
                          {author ? (
                            <Link to={`/profile/${author}`} className={styles.name}>
                              {message.member?.alias || author}
                            </Link>
                          ) : (
                            <span className={styles.name}>Deleted user</span>
                          )}
                          {message.member?.role === 'OWNER' && <span className={styles.time}>Owner</span>}
                          {message.member?.tagIds.map((id) => {
                            const tag = tagById.get(id);
                            return tag ? <TagChip key={id} tag={tag} /> : null;
                          })}
                          <span className={styles.time}>{clock(message.createdAt)}</span>
                        </div>
                      )}
                      <p className={styles.body}>{renderBody(message.body)}</p>
                    </div>
                    {canRemove && (
                      <button type="button" className={styles.del} aria-label="Remove message" onClick={() => remove(message.id)}>
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>

      <form className={styles.form} onSubmit={send}>
        <textarea
          className={styles.input}
          rows={1}
          value={text}
          maxLength={CHAT_MESSAGE_MAX}
          placeholder={`Message ${community.name}`}
          aria-label="Message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button type="submit" className="rk-btn rk-btn-primary !h-[42px]" disabled={sending || wait > 0 || !text.trim()}>
          {wait > 0 ? `Wait ${wait}s` : 'Send'}
        </button>
      </form>
      <div className={styles.foot}>
        <span role="status">
          {note ||
            (slowmode > 0 && !moderates
              ? `Slow mode: one message every ${slowmode >= 60 ? `${slowmode / 60} min` : `${slowmode} seconds`}.`
              : 'Wrap text in ||two bars|| to hide a spoiler.')}
        </span>
        <span>{text.length > CHAT_MESSAGE_MAX - 100 ? `${CHAT_MESSAGE_MAX - text.length} left` : ''}</span>
      </div>
    </div>
  );
}
