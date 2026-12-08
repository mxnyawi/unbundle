import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  open: boolean;
  label: string;
  onClose: () => void;
  onClosed: () => void;
  children: ReactNode;
}

/**
 * Bottom sheet on phones, side panel on desktop. Enters with a drawer curve,
 * closes on Escape, backdrop tap, or a downward drag (distance or flick).
 * Focus moves into the sheet and back to where it was on close.
 */
export function Sheet({ open, label, onClose, onClosed, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const [shown, setShown] = useState(false);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);
  const [dragY, setDragY] = useState(0);

  // Mount closed, then open on the next frame so the transition runs.
  useLayoutEffect(() => {
    if (open) {
      opener.current = document.activeElement;
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(id);
    }
    setShown(false);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (shown) ref.current?.focus({ preventScroll: true });
  }, [shown]);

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

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = Math.max(0, e.clientY - drag.current.y);
    drag.current.dy = dy;
    setDragY(dy);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { dy, t } = drag.current;
    const velocity = dy / Math.max(1, performance.now() - t);
    drag.current = null;
    setDragY(0);
    if (dy > 120 || velocity > 0.6) onClose();
  };

  return (
    <>
      <div className="sheet-backdrop" data-open={shown} onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-open={shown}
        data-dragging={dragY > 0}
        style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        onTransitionEnd={(e) => {
          if (e.target === ref.current && e.propertyName === "transform") finish();
        }}
      >
        <div
          className="sheet-handle"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span />
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </>
  );
}

function trapFocus(e: KeyboardEvent, root: HTMLElement) {
  const focusable = root.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  if (focusable.length === 0) return;
  const first = focusable[0]!;
  const last = focusable[focusable.length - 1]!;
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
