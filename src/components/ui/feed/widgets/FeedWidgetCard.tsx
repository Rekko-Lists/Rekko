import type { ReactNode } from "react";

interface Props {
  title: string;
  children: ReactNode;
  onViewMore?: () => void;
  viewMoreLabel?: string;
  /** Mobile in-feed mode: no card background/border, content floats on the page bg. */
  flat?: boolean;
}

const styles = {
  card: "rk-card px-4 pb-3 pt-3.5 font-gabarito",
  cardFlat: "px-1 py-2 font-gabarito",
  header: "mb-3 flex items-end justify-between gap-2",
  title: "rk-heading-sm",
};

export default function FeedWidgetCard({ title, children, onViewMore, viewMoreLabel = "See all", flat = false }: Props) {
  return (
    <section className={flat ? styles.cardFlat : styles.card} aria-label={title}>
      <div className={styles.header}>
        <h2 className={styles.title}>{title}</h2>
        {onViewMore && (
          <button type="button" className="rk-link" onClick={onViewMore}>
            {viewMoreLabel}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
