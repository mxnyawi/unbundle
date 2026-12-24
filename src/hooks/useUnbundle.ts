import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

const TRAVEL_MS = 280;
const SETTLE_MS = 220;
// The last to leave waits 150ms, however many there are.
const STAGGER_MS = 30;
const MAX_STAGGER = 5;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)"; // --ease-out in styles.css

interface Before {
  /** The middle of what was tapped, or null when there is nowhere to come from. */
  from: { x: number; y: number } | null;
  rects: Map<string, DOMRect>;
}

/**
 * The unbundling: tap a plan and what it includes comes out of it, into the
 * answer. What was already there slides to make room.
 *
 * Elements inside `root` opt in with data-move="<key>". Call the returned
 * function with the tap, before the state change; the layout effect then
 * compares before and after. Rects are read mid-flight, transforms included,
 * so a second tap carries on from wherever things are now.
 *
 * Nothing moves on load, for the keyboard, or under reduced motion, and
 * nothing that lands off screen: on a phone the answer is below the plans, so
 * pills would only pass over them on the way to somewhere you cannot see.
 */
export function useUnbundle(root: RefObject<HTMLElement | null>) {
  const before = useRef<Before | null>(null);
  const running = useRef(new Map<string, Animation>());

  useLayoutEffect(() => {
    const b = before.current;
    const el = root.current;
    if (!b || !el) return;
    before.current = null;
    for (const a of running.current.values()) a.cancel();
    running.current.clear();

    // Read every place first, then write: one layout, not one per element.
    const items = [...el.querySelectorAll<HTMLElement>("[data-move]")].map((item) => ({
      item,
      key: item.dataset.move!,
      to: item.getBoundingClientRect(),
    }));
    let arriving = 0;
    for (const { item, key, to } of items) {
      if (to.bottom < 0 || to.top > innerHeight) continue;
      const was = b.rects.get(key);
      let animation: Animation | undefined;
      if (was) {
        const dx = was.left - to.left;
        const dy = was.top - to.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        animation = item.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], {
          duration: SETTLE_MS,
          easing: EASE_OUT,
        });
      } else {
        const flies = b.from !== null && item.dataset.moveFrom !== "rise";
        const start = flies
          ? `translate(${b.from!.x - (to.left + to.width / 2)}px, ${b.from!.y - (to.top + to.height / 2)}px) scale(0.9)`
          : "translateY(6px)";
        animation = item.animate(
          [
            { transform: start, opacity: 0 },
            { opacity: 1, offset: 0.4 },
            { transform: "none", opacity: 1 },
          ],
          {
            duration: TRAVEL_MS,
            easing: EASE_OUT,
            delay: flies ? Math.min(arriving++, MAX_STAGGER) * STAGGER_MS : 0,
            fill: "backwards",
          },
        );
      }
      running.current.set(key, animation);
      animation.onfinish = () => running.current.delete(key);
    }
  });

  return useCallback(
    (event: { detail: number; currentTarget: Element } | null) => {
      const el = root.current;
      // A click from the keyboard has detail 0: it answers at once, unanimated.
      if (!el || event?.detail === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        before.current = null;
        for (const a of running.current.values()) a.cancel();
        running.current.clear();
        return;
      }
      const tapped = event?.currentTarget.getBoundingClientRect();
      const rects = new Map<string, DOMRect>();
      for (const item of el.querySelectorAll<HTMLElement>("[data-move]")) rects.set(item.dataset.move!, item.getBoundingClientRect());
      before.current = {
        from: tapped ? { x: tapped.left + tapped.width / 2, y: tapped.top + tapped.height / 2 } : null,
        rects,
      };
    },
    [root],
  );
}
