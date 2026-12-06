import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { extractApiError } from '@/lib/apiErrors';
import {
  createLink,
  deleteLink,
  updateLink,
  type Community,
  type CommunityLink,
} from '@/lib/communityService';

const styles = {
  card: 'rk-card mb-4 p-4',
  title: 'rk-heading-sm mb-4',
  hint: 'mb-3 text-[12px] leading-snug text-text-secondary',
  note: 'mt-2 min-h-[18px] text-[13px] text-text-secondary',
  row: 'mb-2 flex flex-wrap items-center gap-2',
  label: 'rk-input w-full sm:w-[150px] sm:flex-none',
  url: 'rk-input min-w-0 flex-1',
  pin: 'flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] text-text-secondary',
  icon: 'rk-btn rk-btn-ghost !h-9 !w-9 !px-0',
};

interface Draft {
  label: string;
  url: string;
  pinned: boolean;
}

const EMPTY: Draft = { label: '', url: '', pinned: false };

/** Sin esquema escrito se asume https. */
function normalise(url: string): string {
  const value = url.trim();
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function Fields({ draft, onChange, name }: { draft: Draft; onChange: (draft: Draft) => void; name: string }) {
  return (
    <>
      <input
        className={styles.label}
        placeholder="Label"
        maxLength={32}
        required
        value={draft.label}
        onChange={(e) => onChange({ ...draft, label: e.target.value })}
        aria-label={`Label of ${name}`}
      />
      <input
        className={styles.url}
        placeholder="https://…"
        maxLength={300}
        required
        value={draft.url}
        onChange={(e) => onChange({ ...draft, url: e.target.value })}
        aria-label={`Address of ${name}`}
      />
      <label className={styles.pin}>
        <input type="checkbox" checked={draft.pinned} onChange={(e) => onChange({ ...draft, pinned: e.target.checked })} />
        Pin to header
      </label>
    </>
  );
}

function LinkEditor({
  slug,
  link,
  onChanged,
  onError,
}: {
  slug: string;
  link: CommunityLink;
  onChanged: () => void;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>({ label: link.label, url: link.url, pinned: link.pinned });
  const dirty = draft.label.trim() !== link.label || draft.url.trim() !== link.url || draft.pinned !== link.pinned;

  async function save(event: FormEvent) {
    event.preventDefault();
    onError('');
    try {
      await updateLink(slug, link.linkId, { ...draft, label: draft.label.trim(), url: normalise(draft.url) });
      onChanged();
    } catch (err) {
      onError(extractApiError(err, 'Could not save the link.'));
    }
  }

  async function remove() {
    if (!window.confirm(`Remove the link "${link.label}"?`)) return;
    onError('');
    try {
      await deleteLink(slug, link.linkId);
      onChanged();
    } catch (err) {
      onError(extractApiError(err, 'Could not remove the link.'));
    }
  }

  return (
    <form className={styles.row} onSubmit={save}>
      <Fields draft={draft} onChange={setDraft} name={link.label} />
      {dirty && <button type="submit" className="rk-btn rk-btn-ghost">Save</button>}
      <button type="button" className={styles.icon} onClick={remove} aria-label={`Remove the link ${link.label}`}>
        <Trash2 size={15} />
      </button>
    </form>
  );
}

export default function CommunityLinksPanel({ community, onChanged }: { community: Community; onChanged: () => void }) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [note, setNote] = useState('');

  async function add(event: FormEvent) {
    event.preventDefault();
    setNote('');
    try {
      await createLink(community.slug, { ...draft, label: draft.label.trim(), url: normalise(draft.url) });
      setDraft(EMPTY);
      onChanged();
    } catch (err) {
      setNote(extractApiError(err, 'Could not add the link.'));
    }
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>Links</h2>
      <p className={styles.hint}>
        Your website, socials, a Discord invite, anything worth a click. They all show in the Links tab; pin up to{' '}
        {community.limits.maxPinnedLinks} to the header. {community.links.length} of {community.limits.maxLinks} used.
      </p>
      {community.links.map((link) => (
        <LinkEditor
          key={`${link.linkId}-${link.label}-${link.url}-${link.pinned}`}
          slug={community.slug}
          link={link}
          onChanged={onChanged}
          onError={setNote}
        />
      ))}
      {community.links.length < community.limits.maxLinks && (
        <form className={`${styles.row} mt-3`} onSubmit={add}>
          <Fields draft={draft} onChange={setDraft} name="the new link" />
          <button type="submit" className="rk-btn rk-btn-ghost">Add link</button>
        </form>
      )}
      <p className={styles.note} role="status">{note}</p>
    </div>
  );
}
