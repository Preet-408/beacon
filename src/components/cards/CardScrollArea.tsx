import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface CardScrollAreaProps {
  children: ReactNode;
  className?: string;
}

export interface ScrollFadeState {
  fadeTop: boolean;
  fadeBottom: boolean;
}

/**
 * Computes whether top and bottom edge fades should appear on a scrollable
 * card body. Content that fits within the container never renders a fade.
 */
export function computeScrollFade(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  threshold = 2,
): ScrollFadeState {
  if (scrollHeight - clientHeight <= threshold) {
    return { fadeTop: false, fadeBottom: false };
  }
  return {
    fadeTop: scrollTop > threshold,
    fadeBottom: scrollTop + clientHeight < scrollHeight - threshold,
  };
}

/**
 * Scrollable body for right-rail dashboard cards. Sizes naturally to its
 * content when it fits and applies edge fades when content overflows inside
 * the card instead of clipping the card border.
 */
export function CardScrollArea({ children, className }: CardScrollAreaProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState<ScrollFadeState>({ fadeTop: false, fadeBottom: false });

  const updateFade = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = computeScrollFade(el.scrollTop, el.clientHeight, el.scrollHeight);
    setFade((prev) => (
      prev.fadeTop === next.fadeTop && prev.fadeBottom === next.fadeBottom ? prev : next
    ));
  }, []);

  useEffect(() => {
    updateFade();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateFade);
    if (scrollerRef.current) observer.observe(scrollerRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [updateFade, children]);

  const classes = [
    'dash-card-scroll',
    fade.fadeTop ? 'dash-card-scroll--fade-top' : '',
    fade.fadeBottom ? 'dash-card-scroll--fade-bottom' : '',
    className ?? '',
  ].filter(Boolean).join(' ');

  return (
    <div
      ref={scrollerRef}
      className={classes}
      onScroll={updateFade}
      data-fade-top={fade.fadeTop ? 'true' : undefined}
      data-fade-bottom={fade.fadeBottom ? 'true' : undefined}
    >
      <div ref={contentRef} className="dash-card-scroll-content">
        {children}
      </div>
    </div>
  );
}
