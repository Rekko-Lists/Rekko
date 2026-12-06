import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SLIDE_H, SLIDE_W } from './slides';

interface Props {
  children: ReactNode;
  className?: string;
}

/** Encaja una diapositiva de 360x640 en el ancho disponible, sin recortarla. */
export default function ScaledSlide({ children, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / SLIDE_W);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`relative w-full overflow-hidden rounded-[10px] ${className}`}
      style={{ aspectRatio: `${SLIDE_W} / ${SLIDE_H}` }}
    >
      <div
        style={{
          width: SLIDE_W,
          height: SLIDE_H,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  );
}
