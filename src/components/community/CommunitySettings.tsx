import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import CommunityDiscordPanel from '@/components/community/CommunityDiscordPanel';
import CommunityLinksPanel from '@/components/community/CommunityLinksPanel';
import { extractApiError } from '@/lib/apiErrors';
import {
  createTag,
  deleteCommunity,
  deleteTag,
  updateCommunity,
  updateTag,
  removeCommunityImage,
  uploadCommunityImage,
  type Community,
  type CommunityImageKind,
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
  color: 'h-10 w-12 cursor-pointer rounded-[6px] border border-border bg-transparent p-1',
  icon: 'rk-btn rk-btn-ghost !h-10 !w-10 !px-0',
};

const DEFAULT_TAG_COLOR = '#FF9E00';
const kb = (bytes: number) => (bytes >= 1024 * 1024 ? `${bytes / (1024 * 1024)} MB` : `${Math.round(bytes / 1024)} KB`);

interface Props {
  community: Community;
  onChanged: () => void;
}

function TagEditor({ slug, tag, onChanged }: { slug: string; tag: CommunityTag; onChanged: () => void }) {
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  const dirty = name.trim() !== tag.name || color.toUpperCase() !== tag.color.toUpperCase();
  return (
    <div className={styles.tagRow}>
      <input type="color" className={styles.color} value={color} onChange={(e) => setColor(e.target.value)} aria-label={`Colour of ${tag.name}`} />
      <input className="rk-input min-w-0 flex-1" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} aria-label="Tag name" />
      {dirty && (
        <button
          type="button"
          className="rk-btn rk-btn-ghost"
          onClick={() => updateTag(slug, tag.tagId, name.trim(), color).then(onChanged).catch(() => undefined)}
        >
          Save
        </button>
      )}
      <button
        type="button"
        className={styles.icon}
        aria-label={`Delete tag ${tag.name}`}
        onClick={() => {
          if (window.confirm(`Delete the tag "${tag.name}"? Members wearing it lose it.`)) {
            deleteTag(slug, tag.tagId).then(onChanged).catch(() => undefined);
          }
        }}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export default function CommunitySettings({ community, onChanged }: Props) {
  const navigate = useNavigate();
  const isOwner = community.membership?.role === 'OWNER';
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [rules, setRules] = useState(community.rules ?? '');
  const [accent, setAccent] = useState(community.accentColor ?? '');
  const [detailsNote, setDetailsNote] = useState('');
  const [imageNote, setImageNote] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState(DEFAULT_TAG_COLOR);
  const [tagNote, setTagNote] = useState('');
  const [webhook, setWebhook] = useState('');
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
      await createTag(community.slug, tagName.trim(), tagColor);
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
      {isOwner && (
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

      {isOwner && (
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

      <div className={styles.card}>
        <h2 className={styles.title}>Tags</h2>
        <p className={`${styles.hint} mb-3 !mt-0`}>
          Tags are yours to invent and hand out to members from the Members tab. {community.tags.length} of {community.limits.maxTags} used.
        </p>
        {community.tags.map((tag) => (
          <TagEditor key={`${tag.tagId}-${tag.name}-${tag.color}`} slug={community.slug} tag={tag} onChanged={onChanged} />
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

      <CommunityLinksPanel community={community} onChanged={onChanged} />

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
