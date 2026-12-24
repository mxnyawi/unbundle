/** Line icons shared by every page. Decorative: the words beside them carry the meaning. */
import type { ReactNode } from "react";
import type { GroupId } from "./lib/groups";

export function Svg({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg className="line-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const GROUP_PATHS: Record<GroupId, ReactNode> = {
  tv: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2.5" />
      <path d="M8 21h8M12 17v4" />
    </>
  ),
  bank: (
    <>
      <path d="M3.5 9.5 12 4l8.5 5.5z" />
      <path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 20h16" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  own: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M10 8.5v7l5.5-3.5z" />
    </>
  ),
};

/** A kind of plan as a coloured disc: butter for TV, mint for banks, lilac for phones, sky for subscriptions. */
export function GroupIcon({ group, small = false }: { group: GroupId; small?: boolean }) {
  return (
    <span className="group-icon" data-group={group} data-small={small || undefined} aria-hidden="true">
      <Svg size={small ? 16 : 20}>{GROUP_PATHS[group]}</Svg>
    </span>
  );
}

export const Tick = () => (
  <svg className="line-icon tick" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const Arrow = () => (
  <svg className="line-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path d="M3 8h9M8.5 4l4 4-4 4" />
  </svg>
);

export const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.75" />
    <path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);
