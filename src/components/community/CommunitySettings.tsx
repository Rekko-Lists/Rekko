import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import CommunityDiscordPanel from '@/components/community/CommunityDiscordPanel';
import CommunityLinksPanel from '@/components/community/CommunityLinksPanel';
import { extractApiError } from '@/lib/apiErrors';
import {
  CHAT_SLOWMODE_CHOICES,
  COMMUNITY_PERMISSIONS,
  createTag,
  myRank,
  reorderTags,
  deleteCommunity,
  deleteTag,
  updateCommunity,
  updateTag,
  removeCommunityImage,
  uploadCommunityImage,
  type Community,
  type CommunityImageKind,
  type CommunityPermission,
  type CommunityTag,
} from '@/lib/communityService';

const IMAGE_KINDS: CommunityImageKind[] = ['icon', 'banner', 'background'];
const IMAGE_LABEL: Record<CommunityImageKind, string> = { icon: 'Icon', banner: 'Banner', background: 'Background' };
const IMAGE_HINT: Record<CommunityImageKind, string> = {
  icon: 'Square',
  banner: 'Wide',
  background: 'Shown behind the whole community page. Landscape',
};

const styles = {
  card: 'rk-card mb-4 p-4',
  title: 'rk-heading-sm mb-4',
  row: 'mb-3',
  hint: 'mt-1 text-[12px] leading-snug text-text-secondary',
  note: 'mt-2 min-h-[18px] text-[13px] text-text-secondary',
  tagRow: 'mb-2 flex flex-wrap items-center gap-2',
  tagBox: 'mb-2 rounded-btn border border-border-light p-2.5',
  tagHead: 'flex flex-wrap items-center gap-2',
  tagMeta: 'mt-2 text-[12px] leading-snug text-text-secondary',
  perms: 'mt-3 grid gap-x-4 gap-y-2 border-t border-border-light pt-3 sm:grid-cols-2',
  perm: 'flex cursor-pointer items-start gap-2 text-[13px] leading-snug text-text-main',
  permHint: 'block text-[12px] text-text-secondary',
  locked: 'mb-2 flex flex-wrap items-center gap-2 rounded-btn border border-border-light px-2.5 py-2 text-[13px] text-text-secondary',
  color: 'h-10 w-12 cursor-pointer rounded-[6px] border border-border bg-transparent p-1',
  icon: 'rk-btn rk-btn-ghost !h-10 !w-10 !px-0',
};

const DEFAULT_TAG_COLOR = '#FF9E00';
const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${bytes / (1024 * 1024)} MB` : `${Math.round(bytes / 1024)} KB`);

interface Props {
  community: Community;
  onChanged: () => void;
}

const permissionLabel = (value: CommunityPermission) =>
  COMMUNITY_PERMISSIONS.find((item) => item.value === value)?.label ?? value;

function describe(tag: CommunityTag): string {
  if (tag.isDefault) return 'Given to everyone who joins.';
  if (tag.permissions.length === 0) return 'Decorative: no permissions.';
  return tag.permissions.map(permissionLabel).join(' · ');
}

interface TagEditorProps {
  community: Community;
  tag: CommunityTag;
  index: number;
  onChanged: () => void;
  onError: (message: string) => void;
}

function TagEditor({ community, tag, index, onChanged, onError }: TagEditorProps) {
  const slug = community.slug;
  const isOwner = community.membership?.role === 'OWNER' || myRank(community) === -1;
  // Las tags a su altura o por encima se ven, pero no se tocan.
  const editable = tag.position > myRank(community);
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  const [permissions, setPermissions] = useState<CommunityPermission[]>(tag.permissions);
  const [isDefault, setIsDefault] = useState(tag.isDefault);
  const [open, setOpen] = useState(false);

  const dirty =
    name.trim() !== tag.name ||
    color.toUpperCase() !== tag.color.toUpperCase() ||
    isDefault !== tag.isDefault ||
    [...permissions].sort().join() !== [...tag.permissions].sort().join();

  if (!editable) {
    return (
      <div className={styles.locked}>
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: tag.color }} aria-hidden="true" />
        <span className="font-medium text-text-main">{tag.name}</span>
        <span>· {describe(tag)}</span>
        <span className="ml-auto">Above your own tag</span>
      </div>
    );
  }

  function toggle(value: CommunityPermission) {
    setPermissions((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));
    setIsDefault(false);
  }

  function move(step: -1 | 1) {
    const order = community.tags.map((item) => item.tagId);
    const target = index + step;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    reorderTags(slug, order).then(onChanged).catch((err) => onError(extractApiError(err, 'Could not reorder the tags.')));
  }

  return (
    <div className={styles.tagBox}>
      <div className={styles.tagHead}>
        <input type="color" className={styles.color} value={color} onChange={(e) => setColor(e.target.value)} aria-label={`Colour of ${tag.name}`} />
        <input className="rk-input min-w-0 flex-1" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="Tag name" />
        {isOwner && (
          <>
            <button type="button" className={styles.icon} aria-label={`Move ${tag.name} up`} disabled={index === 0} onClick={() => move(-1)}>
              <ArrowUp size={15} />
            </button>
            <button
              type="button"
              className={styles.icon}
              aria-label={`Move ${tag.name} down`}
              disabled={index === community.tags.length - 1}
              onClick={() => move(1)}
            >
              <ArrowDown size={15} />
            </button>
          </>
        )}
        <button
          type="button"
          className={styles.icon}
          aria-label={`Delete tag ${tag.name}`}
          onClick={() => {
            if (window.confirm(`Delete the tag "${tag.name}"? Members wearing it lose it.`)) {
              deleteTag(slug, tag.tagId).then(onChanged).catch((err) => onError(extractApiError(err, 'Could not delete the tag.')));
            }
          }}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <p className={styles.tagMeta}>
        {describe({ ...tag, permissions, isDefault })}{' '}
        <button type="button" className="rk-link" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {open ? 'Hide options' : 'Permissions and options'}
        </button>
      </p>

      {open && (
        <div className={styles.perms}>
          {COMMUNITY_PERMISSIONS.map((item) => {
            // Nadie reparte un permiso que no tiene.
            const allowed = community.permissions.includes(item.value);
            return (
              <label key={item.value} className={`${styles.perm} ${allowed ? '' : 'cursor-not-allowed opacity-50'}`}>
                <input
                  type="checkbox"
                  className="mt-0.5 accent-primary"
                  checked={permissions.includes(item.value)}
                  disabled={!allowed}
                  onChange={() => toggle(item.value)}
                />
                <span>
                  {item.label}
                  <span className={styles.permHint}>{item.hint}</span>
                </span>
              </label>
            );
          })}
          <label className={`${styles.perm} sm:col-span-2`}>
            <input
              type="checkbox"
              className="mt-0.5 accent-primary"
              checked={isDefault}
              onChange={(e) => {
                setIsDefault(e.target.checked);
                if (e.target.checked) setPermissions([]);
              }}
            />
            <span>
              Give it to everyone who joins
              <span className={styles.permHint}>A welcome tag cannot carry permissions.</span>
            </span>
          </label>
        </div>
      )}

      {dirty && (
        <button
          type="button"
          className="rk-btn rk-btn-primary mt-3 !h-9 !text-[14px]"
          onClick={() =>
            updateTag(slug, tag.tagId, { name: name.trim(), color, permissions, isDefault })
              .then(onChanged)
              .catch((err) => onError(extractApiError(err, 'Could not save the tag.')))
          }
        >
          Save tag
        </button>
      )}
    </div>
  );
}

export default function CommunitySettings({ community, onChanged }: Props) {
  const navigate = useNavigate();
  // El dueño (o un admin de Rekko) lo ve todo; los demas, lo que permitan sus tags.
  const isOwner = community.rank === -1;
  const customises = community.permissions.includes('CUSTOMIZE');
  const managesTags = community.permissions.includes('TAGS');
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [rules, setRules] = useState(community.rules ?? '');
  const [accent, setAccent] = useState(community.accentColor ?? '');
  const [detailsNote, setDetailsNote] = useState('');
  const [imageNote, setImageNote] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState(DEFAULT_TAG_COLOR);
  const [tagNote, setTagNote] = useState('');
  const [chatNote, setChatNote] = useState('');
  const [webhook, setWebhook] = useState('');

  async function saveChat(changes: { chatEnabled?: boolean; chatSlowmode?: number }) {
    setChatNote('');
    try {
      await updateCommunity(community.slug, changes);
      onChanged();
      setChatNote('Saved.');
    } catch (err) {
      setChatNote(extractApiError(err, 'Could not save the chat settings.'));
    }
  }
  const [discordNote, setDiscordNote] = useState('');

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    setDetailsNote('');
    try {
      await updateCommunity(community.slug, {
        name: name.trim(),
        description: description.trim() || null,
        rules: rules.trim() || null,
        accentColor: accent || null,
      });
      onChanged();
      setDetailsNote('Saved.');
    } catch (err) {
      setDetailsNote(extractApiError(err, 'Could not save the changes.'));
    }
  }

  async function upload(kind: CommunityImageKind, file: File | undefined) {
    if (!file) return;
    const limit = community.limits[`${kind}MaxBytes`];
    if (file.size > limit) {
      setImageNote(`That image is too heavy. The limit for the ${kind} is ${kb(limit)}.`);
      return;
    }
    setImageNote('Uploading…');
    try {
      await uploadCommunityImage(community.slug, kind, file);
      onChanged();
      setImageNote(`${IMAGE_LABEL[kind]} updated.`);
    } catch (err) {
      setImageNote(extractApiError(err, 'Could not upload the image.'));
    }
  }

  async function removeImage(kind: CommunityImageKind) {
    try {
      await removeCommunityImage(community.slug, kind);
      onChanged();
      setImageNote(`${IMAGE_LABEL[kind]} removed.`);
    } catch (err) {
      setImageNote(extractApiError(err, 'Could not remove the image.'));
    }
  }

  async function addTag(event: FormEvent) {
    event.preventDefault();
    setTagNote('');
    try {
      await createTag(community.slug, { name: tagName.trim(), color: tagColor });
      setTagName('');
      onChanged();
    } catch (err) {
      setTagNote(extractApiError(err, 'Could not create the tag.'));
    }
  }

  async function saveWebhook(url: string | null) {
    setDiscordNote('');
    try {
      await updateCommunity(community.slug, { discordWebhookUrl: url });
      setWebhook('');
      onChanged();
      setDiscordNote(url ? 'Connected. New posts will show up in that channel.' : 'Disconnected.');
    } catch (err) {
      setDiscordNote(extractApiError(err, 'That does not look like a Discord webhook URL.'));
    }
  }

  return (
    <div className="max-w-[640px]">
      {customises && (
        <form className={styles.card} onSubmit={saveDetails}>
          <h2 className={styles.title}>Details</h2>
          <div className={styles.row}>
            <label className="rk-label" htmlFor="cs-name">Name</label>
            <input id="cs-name" className="rk-input w-full" value={name} minLength={3} maxLength={60} required onChange={(e) => setName(e.target.value)} />
          </div>
          <div className={styles.row}>
            <label className="rk-label" htmlFor="cs-description">Description</label>
            <textarea id="cs-description" className="rk-input h-auto w-full py-2" rows={3} maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className={styles.row}>
            <label className="rk-label" htmlFor="cs-rules">Rules</label>
            <textarea id="cs-rules" className="rk-input h-auto w-full py-2" rows={5} maxLength={2000} value={rules} onChange={(e) => setRules(e.target.value)} />
          </div>
          <div className={styles.row}>
            <label className="rk-label" htmlFor="cs-accent">Accent colour</label>
            <div className="flex items-center gap-2">
              <input id="cs-accent" type="color" className={styles.color} value={accent || '#212834'} onChange={(e) => setAccent(e.target.value)} />
              {accent && (
                <button type="button" className="rk-link text-[13px]" onClick={() => setAccent('')}>
                  Use the default
                </button>
              )}
            </div>
            <p className={styles.hint}>Used on the header and the icon when there is no image.</p>
          </div>
          <button type="submit" className="rk-btn rk-btn-primary">Save details</button>
          <p className={styles.note} role="status">{detailsNote}</p>
        </form>
      )}

      {customises && (
        <div className={styles.card}>
          <h2 className={styles.title}>Images</h2>
          {IMAGE_KINDS.map((kind) => (
            <div key={kind} className={styles.row}>
              <label className="rk-label" htmlFor={`cs-${kind}`}>{IMAGE_LABEL[kind]}</label>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <input
                  id={`cs-${kind}`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="text-[13px]"
                  onChange={(e) => upload(kind, e.target.files?.[0])}
                />
                {community[kind] && (
                  <button type="button" className="rk-link" onClick={() => removeImage(kind)}>
                    Remove {kind}
                  </button>
                )}
              </div>
              <p className={styles.hint}>{IMAGE_HINT[kind]}, up to {kb(community.limits[`${kind}MaxBytes`])}.</p>
            </div>
          ))}
          <p className={styles.note} role="status">{imageNote}</p>
        </div>
      )}

      {managesTags && (
      <div className={styles.card}>
        <h2 className={styles.title}>Tags</h2>
        <p className={`${styles.hint} mb-3 !mt-0`}>
          Tags work like roles: each one can carry permissions, and the order is the hierarchy. Whoever wears a tag can
          only manage the tags and members below it. Hand them out from the Members tab. {community.tags.length} of{' '}
          {community.limits.maxTags} used.
        </p>
        {community.tags.map((tag, index) => (
          <TagEditor
            key={`${tag.tagId}-${tag.name}-${tag.color}-${tag.position}-${tag.permissions.join()}-${tag.isDefault}`}
            community={community}
            tag={tag}
            index={index}
            onChanged={onChanged}
            onError={setTagNote}
          />
        ))}
        {community.tags.length < community.limits.maxTags && (
          <form className={`${styles.tagRow} mt-3`} onSubmit={addTag}>
            <input type="color" className={styles.color} value={tagColor} onChange={(e) => setTagColor(e.target.value)} aria-label="Colour of the new tag" />
            <input className="rk-input min-w-0 flex-1" placeholder="New tag" maxLength={24} required value={tagName} onChange={(e) => setTagName(e.target.value)} aria-label="Name of the new tag" />
            <button type="submit" className="rk-btn rk-btn-ghost">Add tag</button>
          </form>
        )}
        <p className={styles.note} role="status">{tagNote}</p>
      </div>
      )}

      {customises && (
        <div className={styles.card}>
          <h2 className={styles.title}>Chat</h2>
          <label className="mb-3 flex cursor-pointer items-center gap-2 text-[14px] text-text-main">
            <input
              type="checkbox"
              className="accent-primary"
              checked={community.chat.enabled}
              onChange={(e) => saveChat({ chatEnabled: e.target.checked })}
            />
            Members can use the general chat
          </label>
          <label className="rk-label" htmlFor="cs-slowmode">Slow mode</label>
          <select
            id="cs-slowmode"
            className="rk-input h-[42px] w-full sm:w-[200px]"
            value={community.chat.slowmode}
            disabled={!community.chat.enabled}
            onChange={(e) => saveChat({ chatSlowmode: Number(e.target.value) })}
          >
            {CHAT_SLOWMODE_CHOICES.map((choice) => (
              <option key={choice.value} value={choice.value}>{choice.label}</option>
            ))}
          </select>
          <p className={styles.hint}>
            How long a member waits between two messages. Whoever can moderate content is not held back.
          </p>
          <p className={styles.note} role="status">{chatNote}</p>
        </div>
      )}

      {customises && <CommunityLinksPanel community={community} onChanged={onChanged} />}

      <CommunityDiscordPanel community={community} />

      {isOwner && (
        <div className={styles.card}>
          <h2 className={styles.title}>Discord webhook</h2>
          <p className={`${styles.hint} mb-3 !mt-0`}>
            {community.discordConnected
              ? 'Connected: every new post here is announced in your Discord channel. With the bot connected, posts go through the bot instead.'
              : 'The simple option, no bot needed: paste a webhook URL from your Discord channel (Edit channel, Integrations, Webhooks) and every new post here is announced there.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="rk-input min-w-0 flex-1"
              type="url"
              placeholder="https://discord.com/api/webhooks/…"
              aria-label="Discord webhook URL"
              value={webhook}
              onChange={(e) => setWebhook(e.target.value)}
            />
            <button type="button" className="rk-btn rk-btn-ghost" disabled={!webhook.trim()} onClick={() => saveWebhook(webhook.trim())}>
              {community.discordConnected ? 'Replace' : 'Connect'}
            </button>
            {community.discordConnected && (
              <button type="button" className="rk-btn rk-btn-ghost" onClick={() => saveWebhook(null)}>
                Disconnect
              </button>
            )}
          </div>
          <p className={styles.note} role="status">{discordNote}</p>
        </div>
      )}

      {isOwner && (
        <div className={styles.card}>
          <h2 className={styles.title}>Delete community</h2>
          <p className={`${styles.hint} mb-3 !mt-0`}>This removes the community, its posts, tags and members. It cannot be undone.</p>
          <button
            type="button"
            className="rk-btn rk-btn-ghost !border-status-red !text-status-red"
            onClick={() => {
              if (window.confirm(`Delete ${community.name} and everything in it? This cannot be undone.`)) {
                deleteCommunity(community.slug).then(() => navigate('/communities')).catch(() => undefined);
              }
            }}
          >
            Delete {community.name}
          </button>
        </div>
      )}
    </div>
  );
}
