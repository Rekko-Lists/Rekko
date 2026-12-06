import { useState, type ReactNode } from 'react';
import { Calendar, Database, Flag, Gavel, Users, UsersRound } from 'lucide-react';
import RoleTag from '@/components/ui/common/RoleTag';
import SeedPanel from '@/components/admin/SeedPanel';
import ChallengesPanel from '@/components/admin/ChallengesPanel';
import ReportsPanel from '@/components/admin/ReportsPanel';
import CommunitiesPanel from '@/components/admin/CommunitiesPanel';
import SanctionsPanel from '@/components/admin/SanctionsPanel';
import StaffPanel from '@/components/admin/StaffPanel';
import { canEditChallenges, canModerate } from '@/lib/roles';
import { useAuthStore } from '@/store/useAuthStore';

type Tab = 'reports' | 'sanctions' | 'communities' | 'challenges' | 'staff' | 'seed';

const styles = {
  root:        'bg-app-bg font-gabarito',
  // Movil: la barra lateral pasa a ser una fila de pestanas arriba.
  inner:       'mx-auto flex min-h-[calc(100vh-var(--header-height,70px))] max-w-[1280px] flex-col md:flex-row',
  sidebar:     'flex w-full flex-shrink-0 flex-col border-b border-border bg-surface md:w-[220px] md:border-b-0 md:border-r',
  sidebarTop:  'flex items-center justify-between gap-2 border-b border-border-light px-4 py-3 md:py-4',
  sidebarTitle:'text-[15px] font-medium text-text-main',
  nav:         'flex flex-row gap-1 overflow-x-auto px-3 py-2 md:flex-1 md:flex-col md:py-4',
  tabActive:   'flex flex-shrink-0 items-center gap-2.5 whitespace-nowrap rounded-btn bg-primary/10 px-3 py-2.5 text-[14px] font-medium text-text-main',
  tabInactive: 'flex flex-shrink-0 items-center gap-2.5 whitespace-nowrap rounded-btn px-3 py-2.5 text-[14px] text-text-secondary hover:bg-app-bg hover:text-text-main',
  main:        'min-w-0 flex-1',
};

export default function AdminPanel() {
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'ADMIN';

  // Cada rol ve solo lo que puede usar; el backend lo vuelve a comprobar.
  const tabs: { id: Tab; label: string; icon: ReactNode }[] = [
    ...(canModerate(role) ? [{ id: 'reports' as Tab, label: 'Reports', icon: <Flag size={16} /> }] : []),
    ...(canModerate(role) ? [{ id: 'sanctions' as Tab, label: 'Warnings and bans', icon: <Gavel size={16} /> }] : []),
    ...(canModerate(role) ? [{ id: 'communities' as Tab, label: 'Communities', icon: <UsersRound size={16} /> }] : []),
    ...(canEditChallenges(role) ? [{ id: 'challenges' as Tab, label: 'Daily challenges', icon: <Calendar size={16} /> }] : []),
    ...(isAdmin ? [{ id: 'staff' as Tab, label: 'Team and roles', icon: <Users size={16} /> }] : []),
    ...(isAdmin ? [{ id: 'seed' as Tab, label: 'Anime seed', icon: <Database size={16} /> }] : []),
  ];

  const [activeTab, setActiveTab] = useState<Tab>(tabs[0]?.id ?? 'reports');
  // A report can hand its author (and the post) over to the sanctions tab.
  const [target, setTarget] = useState<{ username: string; postId?: number; reason?: string } | null>(null);

  return (
    <div className={styles.root}>
      <div className={styles.inner}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarTop}>
            <span className={styles.sidebarTitle}>Staff area</span>
            <RoleTag role={role} />
          </div>
          <nav className={styles.nav} aria-label="Admin sections">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={activeTab === tab.id ? styles.tabActive : styles.tabInactive}
                aria-current={activeTab === tab.id ? 'page' : undefined}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className={styles.main}>
          {activeTab === 'reports' && canModerate(role) && (
            <ReportsPanel
              onSanction={(next) => {
                setTarget(next);
                setActiveTab('sanctions');
              }}
            />
          )}
          {activeTab === 'sanctions' && canModerate(role) && (
            <SanctionsPanel key={target ? `${target.username}-${target.postId ?? ''}` : 'none'} isAdmin={isAdmin} target={target} />
          )}
          {activeTab === 'communities' && canModerate(role) && <CommunitiesPanel isAdmin={isAdmin} />}
          {activeTab === 'challenges' && canEditChallenges(role) && <ChallengesPanel canDelete={isAdmin} />}
          {activeTab === 'staff' && isAdmin && <StaffPanel />}
          {activeTab === 'seed' && isAdmin && <SeedPanel />}
        </main>
      </div>
    </div>
  );
}
