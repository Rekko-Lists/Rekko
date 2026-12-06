import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/common/Avatar';
import Spinner from '@/components/ui/common/Spinner';
import TagChip from '@/components/community/TagChip';
import { extractApiError } from '@/lib/apiErrors';
import {
  getMembers,
  kickMember,
  ROLE_LABEL,
  setMemberRole,
  setMemberTags,
  setMyAlias,
  type Community,
  type CommunityMember,
} from '@/lib/communityService';
import { useAuthStore } from '@/store/useAuthStore';

const styles = {
  alias: 'rk-card mb-4 flex flex-wrap items-end gap-2 p-3.5',
  list: 'rk-card divide-y divide-border-light',
  row: 'flex flex-wrap items-center gap-3 px-3.5 py-3',
  name: 'truncate text-[15px] font-medium leading-tight text-text-main hover:text-primary',
  handle: 'text-[12px] text-text-secondary',
  tags: 'mt-1.5 flex flex-wrap gap-1.5',
  actions: 'flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]',
  action: 'text-text-secondary hover:text-text-main',
  danger: 'text-status-red hover:underline',
  picker: 'w-full border-t border-border-light pt-3',
  note: 'mt-2 text-[13px] text-text-secondary',
};

interface Props {
  community: Community;
  /** Tras cambiar algo que tambien sale en la cabecera. */
  onChanged: () => void;
}

export default function MembersPanel({ community, onChanged }: Props) {
  const me = useAuthStore((s) => s.user);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [alias, setAlias] = useState(community.membership?.alias ?? '');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);

  const myRole = community.membership?.role;
  const isOwner = myRole === 'OWNER';
  const manages = isOwner || myRole === 'MOD';
  const tagById = new Map(community.tags.map((tag) => [tag.tagId, tag]));

  const load = useCallback(() => {
    return getMembers(community.slug)
      .then((res) => setMembers(res.members))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [community.slug]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<unknown>, done = '') {
    setNote('');
    try {
      await action();
      await load();
      onChanged();
      setNote(done);
    } catch (err) {
      setNote(extractApiError(err, 'That did not work. Try again.'));
    }
  }

  function saveAlias(event: FormEvent) {
    event.preventDefault();
    run(() => setMyAlias(community.slug, alias.trim() || null), 'Alias saved.');
  }

  function toggle(tagId: number) {
    setPicked((prev) => (prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]));
  }

  if (loading) return <div className="flex justify-center py-10"><Spinner /></div>;

  return (
    <div>
      {community.membership && (
        <form className={styles.alias} onSubmit={saveAlias}>
          <div className="min-w-[200px] flex-1">
            <label className="rk-label" htmlFor="community-alias">Your name in this community</label>
            <input
              id="community-alias"
              className="rk-input w-full"
              placeholder={me?.username}
              maxLength={32}
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
            />
          </div>
          <button type="submit" className="rk-btn rk-btn-ghost">Save alias</button>
        </form>
      )}

      <div className={styles.list}>
        {members.map((member) => {
          const canTouch = manages && member.role !== 'OWNER' && !(member.role === 'MOD' && !isOwner);
          return (
            <div key={member.username} className={styles.row}>
              <Avatar src={member.profileImage} username={member.username} size="sm" />
              <div className="min-w-0 flex-1">
                <Link to={`/profile/${member.username}`} className={styles.name}>
                  {member.alias || member.username}
                </Link>
                <p className={styles.handle}>
                  @{member.username}
                  {member.role !== 'MEMBER' ? ` · ${ROLE_LABEL[member.role]}` : ''}
                </p>
                {member.tagIds.length > 0 && (
                  <div className={styles.tags}>
                    {member.tagIds.map((id) => {
                      const tag = tagById.get(id);
                      return tag ? <TagChip key={id} tag={tag} /> : null;
                    })}
                  </div>
                )}
              </div>
              {manages && (
                <div className={styles.actions}>
                  {community.tags.length > 0 && (
                    <button
                      type="button"
                      className={styles.action}
                      onClick={() => {
                        setEditing(editing === member.username ? null : member.username);
                        setPicked(member.tagIds);
                      }}
                    >
                      Tags
                    </button>
                  )}
                  {isOwner && member.role !== 'OWNER' && (
                    <button
                      type="button"
                      className={styles.action}
                      onClick={() =>
                        run(() => setMemberRole(community.slug, member.username, member.role === 'MOD' ? 'MEMBER' : 'MOD'))
                      }
                    >
                      {member.role === 'MOD' ? 'Remove mod' : 'Make mod'}
                    </button>
                  )}
                  {canTouch && (
                    <button
                      type="button"
                      className={styles.danger}
                      onClick={() => {
                        if (window.confirm(`Remove @${member.username} from ${community.name}?`)) {
                          run(() => kickMember(community.slug, member.username));
                        }
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              )}
              {editing === member.username && (
                <div className={styles.picker}>
                  <div className="flex flex-wrap gap-x-4 gap-y-2">
                    {community.tags.map((tag) => (
                      <label key={tag.tagId} className="flex cursor-pointer items-center gap-2 text-[13px]">
                        <input
                          type="checkbox"
                          className="accent-primary"
                          checked={picked.includes(tag.tagId)}
                          onChange={() => toggle(tag.tagId)}
                        />
                        <TagChip tag={tag} />
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      className="rk-btn rk-btn-primary !h-9 !text-[14px]"
                      disabled={picked.length > community.limits.maxTagsPerMember}
                      onClick={() =>
                        run(() => setMemberTags(community.slug, member.username, picked)).then(() => setEditing(null))
                      }
                    >
                      Save tags
                    </button>
                    <span className="text-[12px] text-text-secondary">
                      Up to {community.limits.maxTagsPerMember} per member
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className={styles.note} role="status">{note}</p>
    </div>
  );
}
