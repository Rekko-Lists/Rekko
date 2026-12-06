import { Images, User, Headphones, Smile, Check, X, Minus } from 'lucide-react';

type ChallengeType = 'anime' | 'character' | 'opening' | 'emoji';
type TabState = 'neutral' | 'active' | 'solved' | 'failed' | 'skipped';

interface Tab {
  type: ChallengeType;
  state: TabState;
  index: number;
}

interface Props {
  tabs: Tab[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

const ICONS: Record<ChallengeType, React.ElementType> = {
  anime: Images,
  character: User,
  opening: Headphones,
  emoji: Smile,
};

const LABELS: Record<ChallengeType, string> = {
  anime: 'Anime',
  character: 'Character',
  opening: 'Opening',
  emoji: 'Emoji',
};

const STATE_BADGE: Partial<Record<TabState, React.ElementType>> = {
  solved: Check,
  failed: X,
  skipped: Minus,
};

// The PNG is 612x408 with a lot of empty margin around the cloud. These crop
// it to the cloud itself (roughly x 150-460, y 105-278) so the art fills the
// tap target, and place the icon over the hole, all in percentages so the
// tab scales with its width.
const CLOUD_CROP = { width: '197.4%', height: '235.8%', left: '-48.4%', top: '-60.7%' } as const;
const HOLE_CENTRE = { left: '54.8%', top: '52%' } as const;

const styles = {
  // Scrolls sideways if the tabs ever outgrow the screen; centred otherwise.
  scroller: 'w-full overflow-x-auto',
  row:      'mx-auto flex w-max items-stretch gap-1 sm:gap-3',

  tab:        'group flex w-[78px] flex-none cursor-pointer select-none flex-col items-center gap-1 rounded-card px-1 pb-1.5 pt-1 sm:w-[112px]',
  cloudBox:   'relative aspect-[310/173] w-full overflow-hidden',
  cloudImg:   'absolute max-w-none transition-opacity duration-200',
  cloudImgActive:  'opacity-100',
  cloudImgSolved:  'opacity-90',
  cloudImgFailed:  'opacity-80',
  cloudImgSkipped: 'opacity-40',
  cloudImgNeutral: 'opacity-55 group-hover:opacity-75',

  iconWrapper: 'absolute -translate-x-1/2 -translate-y-1/2',

  // All icons are dark gray — active gets darkest, neutral lighter
  iconActive:  'text-gray-800',
  iconSolved:  'text-gray-700',
  iconFailed:  'text-gray-500',
  iconSkipped: 'text-gray-400',
  iconNeutral: 'text-gray-400 group-hover:text-gray-600',

  label:       'border-b-2 border-transparent pb-0.5 text-[13px] leading-tight text-text-secondary group-hover:text-text-main',
  labelActive: 'border-b-2 border-primary pb-0.5 text-[13px] font-medium leading-tight text-text-main',

  badge: 'absolute right-0 top-0 flex h-[18px] w-[18px] items-center justify-center rounded-full',
  badgeSolved:  'bg-status-green text-white',
  badgeFailed:  'bg-status-red text-white',
  badgeSkipped: 'bg-border text-text-main',
};

const STATE_TEXT: Partial<Record<TabState, string>> = {
  solved: 'solved',
  failed: 'failed',
  skipped: 'skipped',
};

const CLOUD_IMG_CLASS: Record<TabState, string> = {
  active:  styles.cloudImgActive,
  solved:  styles.cloudImgSolved,
  failed:  styles.cloudImgFailed,
  skipped: styles.cloudImgSkipped,
  neutral: styles.cloudImgNeutral,
};

const ICON_CLASS: Record<TabState, string> = {
  active:  styles.iconActive,
  solved:  styles.iconSolved,
  failed:  styles.iconFailed,
  skipped: styles.iconSkipped,
  neutral: styles.iconNeutral,
};

const BADGE_CLASS: Partial<Record<TabState, string>> = {
  solved:  styles.badgeSolved,
  failed:  styles.badgeFailed,
  skipped: styles.badgeSkipped,
};

export default function ChallengeTabBar({ tabs, activeIndex, onSelect }: Props) {
  return (
    <div className={styles.scroller}>
      <div className={styles.row} role="tablist" aria-label="Challenges">
        {tabs.map((tab) => {
          const Icon = ICONS[tab.type];
          const isActive = tab.index === activeIndex;
          const currentState: TabState = isActive ? 'active' : tab.state;
          const BadgeIcon = STATE_BADGE[currentState];
          const badgeClass = BADGE_CLASS[currentState];
          const stateText = STATE_TEXT[currentState];

          return (
            <button
              key={tab.index}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={stateText ? `${LABELS[tab.type]}, ${stateText}` : LABELS[tab.type]}
              onClick={() => onSelect(tab.index)}
              className={styles.tab}
            >
              <span className={styles.cloudBox}>
                <img
                  src="/rekko_slot_cloud.png"
                  alt=""
                  draggable={false}
                  className={`${styles.cloudImg} ${CLOUD_IMG_CLASS[currentState]}`}
                  style={CLOUD_CROP}
                />

                {/* Icon centred in the cloud hole */}
                <span className={styles.iconWrapper} style={HOLE_CENTRE}>
                  <Icon size={16} strokeWidth={2} className={ICON_CLASS[currentState]} />
                </span>

                {/* State badge (solved / failed / skipped) */}
                {BadgeIcon && badgeClass && (
                  <span className={`${styles.badge} ${badgeClass}`}>
                    <BadgeIcon size={11} strokeWidth={3} />
                  </span>
                )}
              </span>

              <span className={isActive ? styles.labelActive : styles.label}>{LABELS[tab.type]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
