import { useEffect, useRef, useState } from 'react';
import { cx } from '../ui';

// Full-height map with a bottom sheet on phones and a left side panel on desktop.
// The sheet height is measured so the map can keep its focus point visible above it.
export default function MapScreen({ renderMap, children, overlay, panelClassName }) {
  const panel = useRef(null);
  const [pad, setPad] = useState(0);

  useEffect(() => {
    const el = panel.current;
    if (!el) return undefined;
    const mq = window.matchMedia('(min-width: 768px)');
    const update = () => setPad(mq.matches ? 0 : Math.round(el.getBoundingClientRect().height));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    mq.addEventListener('change', update);
    return () => { ro.disconnect(); mq.removeEventListener('change', update); };
  }, []);

  return (
    <div className="relative h-full overflow-hidden">
      <div className="absolute inset-0 md:left-[420px]">{renderMap(pad)}</div>
      {overlay && <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] p-3 md:left-[420px]">{overlay}</div>}
      <div
        ref={panel}
        className={cx('anim-sheet absolute inset-x-0 bottom-0 z-[700] max-h-[78%] overflow-y-auto rounded-t-3xl bg-white shadow-sheet md:inset-y-0 md:right-auto md:max-h-none md:w-[420px] md:rounded-none md:border-r md:border-line md:shadow-none', panelClassName)}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line md:hidden" />
        {children}
      </div>
    </div>
  );
}
