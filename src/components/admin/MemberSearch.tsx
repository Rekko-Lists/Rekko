import { useEffect, useId, useRef, useState } from 'react';
import Avatar from '@/components/ui/common/Avatar';
import RoleTag from '@/components/ui/common/RoleTag';
import { searchMembers, type MemberMatch } from '@/lib/moderationService';

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Called when a suggestion is chosen (click or Enter on it). */
  onPick?: (username: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

const styles = {
  wrap: 'relative',
  input: 'rk-input h-[42px] w-full',
  panel: 'absolute left-0 right-0 top-full z-30 mt-1 max-h-[280px] overflow-y-auto rounded-card border border-border bg-surface p-1 shadow-card',
  option: 'flex w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 py-2 text-left text-[14px] text-text-main',
  optionOn: 'bg-primary/10',
  name: 'min-w-0 flex-1 truncate',
  none: 'px-2.5 py-2 text-[13px] text-text-secondary',
};

/** Username field that suggests members as you type. */
export default function MemberSearch({ value, onChange, onPick, placeholder = 'Search by username', autoFocus }: Props) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [matches, setMatches] = useState<MemberMatch[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [searched, setSearched] = useState('');
  // Picking a suggestion fills the field; that must not reopen the list.
  const skipNext = useRef(false);

  const term = value.trim().replace(/^@/, '');

  useEffect(() => {
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    if (!term) {
      setMatches([]);
      setOpen(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchMembers(term, controller.signal)
        .then((found) => {
          setMatches(found);
          setSearched(term);
          setActive(0);
          setOpen(true);
        })
        .catch(() => undefined);
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function pick(username: string) {
    skipNext.current = true;
    onChange(username);
    setOpen(false);
    onPick?.(username);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(matches[active].username);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <input
        className={styles.input}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => matches.length > 0 && term === searched && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
      />
      {open && (
        <div className={styles.panel} id={listId} role="listbox">
          {matches.length === 0 ? (
            <p className={styles.none}>No member matches “{searched}”.</p>
          ) : (
            matches.map((member, index) => (
              <button
                key={member.username}
                type="button"
                role="option"
                aria-selected={index === active}
                className={`${styles.option} ${index === active ? styles.optionOn : ''}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(member.username)}
              >
                <Avatar src={member.profileImage} username={member.username} size="sm" />
                <span className={styles.name}>{member.username}</span>
                <RoleTag role={member.role} />
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
