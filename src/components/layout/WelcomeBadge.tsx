import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { isNewUser, isWelcomeDismissed } from '@/lib/welcome';

interface Props {
  /** Compact variant for the mobile header. */
  compact?: boolean;
}

const styles = {
  base: 'inline-flex flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-btn border-[1.5px] border-primary bg-primary/10 font-gabarito text-text-main transition-colors hover:bg-primary/20',
  regular: 'h-9 px-3 text-sm',
  compact: 'h-8 px-2.5 text-xs',
};

/**
 * Entry point to the welcome setup, shown during a user's first week.
 * Renders nothing once the window has passed or the user dismissed it.
 */
export default function WelcomeBadge({ compact = false }: Props) {
  const user = useAuthStore((s) => s.user);

  if (!user || !isNewUser(user.createdAt) || isWelcomeDismissed()) return null;

  return (
    <Link to="/welcome" className={`${styles.base} ${compact ? styles.compact : styles.regular}`}>
      <Download size={compact ? 13 : 15} className="text-primary" />
      {compact ? 'Import list' : 'Import your list'}
    </Link>
  );
}
