import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  open: boolean;
  label: string;
  /**
   * Full height whatever the content, for sheets whose content changes size as
   * you type (search): a sheet that shrinks under the keyboard makes iOS
   * scroll the page to find the field.
   */
  tall?: boolean;
  onClose: () => void;
  onClosed: () => void;
  children: ReactNode;
}

/**
 * Bottom sheet on phones, side panel on desktop. Enters with a drawer curve,
 * closes on Escape, backdrop tap, or a downward drag (distance or flick).
 * Focus moves into the sheet and back to where it was on close.
 */
interface Drag {
  id: number;
  y0: number;
  dy: number;
  /** Measured once per drag, not on every move. */
  height: number;
  samples: { dy: number; t: number }[];
}

const DISMISS_DISTANCE = 120;
/** px per ms over the last moments before release, as in Vaul: a quick flick is enough. */
const DISMISS_VELOCITY = 0.4;
const VELOCITY_WINDOW_MS = 100;
const MAX_OVERPULL = 24;

export function Sheet({ open, label, tall = false, onClose, onClosed, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const drag = useRef<Drag | null>(null);

  // Mount closed, then open on the next frame so the transition runs. Focus
  // moves in at mount, in the same tick as the tap or key that opened it, so
  // no keystroke can land between: to the search field if the sheet has one,
  // else the sheet itself.
  useLayoutEffect(() => {
    if (open) {
      opener.current = document.activeElement;
      const root = ref.current;
      if (root && !root.contains(document.activeElement)) {
        (root.querySelector<HTMLElement>('input[type="search"]') ?? root).focus({ preventScroll: true });
      }
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    setShown(false);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && ref.current) trapFocus(e, ref.current);
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  // Stay above the on-screen keyboard. iOS Safari doesn't shrink the layout
  // viewport for the keyboard, so a fixed sheet would sit behind it. Read the
  // visual viewport and write the keyboard's height and the room left straight
  // onto the sheet: no React render, and no transition, so it moves with the
  // keyboard rather than chasing it.
  useEffect(() => {
    const vv = window.visualViewport;
    const sheet = ref.current;
    if (!open || !vv || !sheet) return;
    const fit = () => {
      const keyboard = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      sheet.style.setProperty("--keyboard", `${Math.round(keyboard)}px`);
      sheet.style.setProperty("--room", `${Math.round(vv.height)}px`);
    };
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
      sheet.style.removeProperty("--keyboard");
      sheet.style.removeProperty("--room");
    };
  }, [open]);

  const finish = () => {
    if (!open) {
      onClosed();
      (opener.current as HTMLElement | null)?.focus?.({ preventScroll: true });
    }
  };

  // If motion is reduced the transition may not fire; close anyway.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(finish, 480);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // The sheet follows the finger 1:1 through direct style writes: no React
  // render per move. The backdrop fades with the drag. On release a flick or
  // a long pull dismisses; anything else springs back on the drawer curve.
  const setDragStyle = (dy: number | null) => {
    const sheet = ref.current;
    const shade = backdrop.current;
    if (!sheet || !shade) return;
    if (dy === null) {
      delete sheet.dataset.dragging;
      delete shade.dataset.dragging;
      sheet.style.transform = "";
      shade.style.opacity = "";
      return;
    }
    sheet.dataset.dragging = "true";
    shade.dataset.dragging = "true";
    sheet.style.transform = `translateY(${dy}px)`;
    const height = drag.current?.height ?? sheet.offsetHeight;
    shade.style.opacity = String(Math.max(0, 1 - Math.max(0, dy) / height));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    // Mouse users have the close button; a second finger must not hijack the
    // drag; a closing sheet is not caught.
    const sheet = ref.current;
    if (e.pointerType === "mouse" || drag.current || !shown || !sheet) return;
    // Caught mid-motion, the sheet stays where it is and follows from there.
    const at = currentOffset(sheet);
    drag.current = { id: e.pointerId, y0: e.clientY - at, dy: at, height: sheet.offsetHeight, samples: [{ dy: at, t: e.timeStamp }] };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (Math.abs(at) > 0.5) setDragStyle(at);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const raw = e.clientY - d.y0;
    // Pulling up past rest meets rising friction instead of a wall.
    d.dy = raw >= 0 ? raw : -Math.min(MAX_OVERPULL, Math.sqrt(-raw) * 2);
    d.samples.push({ dy: d.dy, t: e.timeStamp });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0]!.t > VELOCITY_WINDOW_MS) d.samples.shift();
    setDragStyle(d.dy);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    // Measure up to the release itself, so a finger that stopped before lifting reads as still.
    d.samples.push({ dy: d.dy, t: e.timeStamp });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0]!.t > VELOCITY_WINDOW_MS) d.samples.shift();
    const first = d.samples[0]!;
    const last = d.samples[d.samples.length - 1]!;
    const velocity = (last.dy - first.dy) / Math.max(1, last.t - first.t);
    const height = d.height;
    const dismiss = d.dy > Math.min(DISMISS_DISTANCE, height * 0.4) || (d.dy > 16 && velocity > DISMISS_VELOCITY);
    setDragStyle(null);
    if (dismiss) onClose();
  };

  return (
    <>
      <div ref={backdrop} className="sheet-backdrop" data-open={shown} onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-open={shown}
        data-tall={tall || undefined}
        onTransitionEnd={(e) => {
          if (e.target === ref.current && e.propertyName === "transform") finish();
        }}
      >
        <div
          className="sheet-handle"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null;
            setDragStyle(null);
          }}
        >
          <span />
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

/** Where the sheet is right now, mid-transition included. */
function currentOffset(el: HTMLElement): number {
  const t = getComputedStyle(el).transform;
  if (!t || t === "none") return 0;
  return new DOMMatrixReadOnly(t).m42;
}

function trapFocus(e: KeyboardEvent, root: HTMLElement) {
  const focusable = root.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  if (focusable.length === 0) return;
  const first = focusable[0]!;
  const last = focusable[focusable.length - 1]!;
  // Focus fell out of the sheet (the focused control was replaced): bring it back.
  if (!root.contains(document.activeElement)) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
    return;
  }
  if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="close-button" aria-label="Close" onClick={onClick}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
    </button>
  );
}
