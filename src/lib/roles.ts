export type UserRole = 'USER' | 'MODERATOR' | 'ADMIN' | 'COLLABORATOR';

/** Puede borrar posts ajenos y ver la cola de reportes. */
export const canModerate = (role?: string | null) => role === 'ADMIN' || role === 'MODERATOR';

/** Puede crear y editar retos diarios de Animedle. */
export const canEditChallenges = (role?: string | null) => role === 'ADMIN' || role === 'COLLABORATOR';

/** Tiene algo que hacer en /admin. */
export const isStaff = (role?: string | null) =>
  role === 'ADMIN' || role === 'MODERATOR' || role === 'COLLABORATOR';

export const ROLE_LABEL: Record<UserRole, string> = {
  USER: 'Member',
  COLLABORATOR: 'Collaborator',
  MODERATOR: 'Moderator',
  ADMIN: 'Admin',
};
