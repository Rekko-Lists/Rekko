import { Sword } from 'lucide-react';

interface Props {
  role?: string | null;
  className?: string;
}

const styles = {
  // w-fit: dentro de una columna flex no se estira a todo el ancho.
  base: 'inline-flex h-[18px] w-fit flex-shrink-0 items-center gap-1 rounded-[4px] px-1.5 text-[11px] font-semibold leading-none',
  admin: 'bg-primary text-white',
  moderator: 'bg-[#B8E62E] text-[#2C3A00]',
  collaborator: 'border border-border text-text-secondary',
};

/** Etiqueta de rol junto al nombre. Los miembros normales no llevan nada. */
export default function RoleTag({ role, className = '' }: Props) {
  if (role === 'ADMIN') {
    return (
      <span className={`${styles.base} ${styles.admin} ${className}`}>
        <Sword size={11} strokeWidth={2.4} aria-hidden="true" />
        Admin
      </span>
    );
  }
  if (role === 'MODERATOR') {
    return <span className={`${styles.base} ${styles.moderator} ${className}`}>Moderator</span>;
  }
  if (role === 'COLLABORATOR') {
    return <span className={`${styles.base} ${styles.collaborator} ${className}`}>Collaborator</span>;
  }
  return null;
}
