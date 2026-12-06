import type { CommunityTag } from '@/lib/communityService';

/** Tag de comunidad: un punto del color del tag y su nombre. */
export default function TagChip({ tag }: { tag: CommunityTag }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-1.5 py-[2px] text-[12px] leading-none text-text-main">
      <span className="h-2 w-2 rounded-full" style={{ background: tag.color }} aria-hidden="true" />
      {tag.name}
    </span>
  );
}
