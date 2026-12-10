import { useCallback, useEffect, useRef, type RefObject } from "react";

export const DRAG_SCROLL_THRESHOLD_PX = 56;
export const DRAG_SCROLL_MAX_STEP_PX = 14;

/**
 * Compute per-frame vertical scroll delta when a dragged pointer nears the top
 * or bottom edge of a scroll container. Returns 0 when inside the neutral zone.
 */
export function computeEdgeScrollDelta(
  pointerY: number,
  rectTop: number,
  rectBottom: number,
  threshold: number = DRAG_SCROLL_THRESHOLD_PX,
  maxStep: number = DRAG_SCROLL_MAX_STEP_PX,
): number {
  if (threshold <= 0 || maxStep <= 0) return 0;

  const distFromTop = pointerY - rectTop;
  if (distFromTop >= 0 && distFromTop < threshold) {
    const ratio = (threshold - distFromTop) / threshold;
    return -Math.max(1, Math.round(ratio * maxStep));
  }

  const distFromBottom = rectBottom - pointerY;
  if (distFromBottom >= 0 && distFromBottom < threshold) {
    const ratio = (threshold - distFromBottom) / threshold;
    return Math.max(1, Math.round(ratio * maxStep));
  }

  return 0;
}

/**
 * Enables smooth requestAnimationFrame edge auto-scrolling on a scrollable
 * container during HTML5 drag-and-drop operations.
 */
export function useDragAutoScroll(
  containerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
) {
  const velocityRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const stopAutoScroll = useCallback(() => {
    velocityRef.current = 0;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    const el = containerRef.current;
    const delta = velocityRef.current;
    if (!el || delta === 0) {
      rafRef.current = null;
      return;
    }
    el.scrollTop += delta;
    rafRef.current = requestAnimationFrame(tick);
  }, [containerRef]);

  useEffect(() => {
    if (!enabled) {
      stopAutoScroll();
      return;
    }
    const handleGlobalEnd = () => stopAutoScroll();
    window.addEventListener("dragend", handleGlobalEnd);
    window.addEventListener("drop", handleGlobalEnd);
    return () => {
      window.removeEventListener("dragend", handleGlobalEnd);
      window.removeEventListener("drop", handleGlobalEnd);
      stopAutoScroll();
    };
  }, [enabled, stopAutoScroll]);

  const onDragOver = useCallback(
    (e: React.DragEvent) => {
      if (!enabled) return;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const delta = computeEdgeScrollDelta(e.clientY, rect.top, rect.bottom);
      velocityRef.current = delta;
      if (delta !== 0 && rafRef.current === null) {
        rafRef.current = requestAnimationFrame(tick);
      } else if (delta === 0) {
        stopAutoScroll();
      }
    },
    [containerRef, enabled, stopAutoScroll, tick],
  );

  const onDragLeave = useCallback(
    (e: React.DragEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (
        e.clientX <= rect.left ||
        e.clientX >= rect.right ||
        e.clientY <= rect.top ||
        e.clientY >= rect.bottom
      ) {
        stopAutoScroll();
      }
    },
    [containerRef, stopAutoScroll],
  );

  return {
    onDragOver,
    onDragLeave,
    onDrop: stopAutoScroll,
    stopAutoScroll,
  };
}

