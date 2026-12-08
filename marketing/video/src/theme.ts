import { loadFont } from "@remotion/fonts";
import { Easing, staticFile } from "remotion";

// The front page's look, so the video and the page it leads to match.
export const C = {
  bg: "#f3f1fb",
  soft: "#f8f7fd",
  line: "#e4e1ef",
  ink: "#191c33",
  muted: "#5a5f78",
  white: "#ffffff",
  tv: "#ffe9a8",
  bank: "#bfeedd",
  phone: "#d9d2ff",
  own: "#cfe6ff",
  twice: "#c2410c",
  twiceSoft: "#ffe4d6",
  win: "#0b7a4b",
  winSoft: "#d5f3e4",
} as const;

export type Group = "tv" | "bank" | "phone" | "own";

export const FONT = "Figtree";
export const fontReady = loadFont({ family: FONT, url: staticFile("figtree.woff2"), weight: "300 900" });

// The app's motion tokens, as Remotion easings.
export const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
export const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/** A snappy spring for things that land: no visible wobble, settles in about 12 frames at 30fps. */
export const SNAP = { damping: 20, stiffness: 260, mass: 0.6 } as const;
/**
 * For things that should feel weighty: damping ratio 0.74 (damping / 2√(stiffness × mass)),
 * inside the 0.7–0.85 band hyperframes calls premium. SNAP is 0.80. Nothing bounces.
 */
export const POP = { damping: 17, stiffness: 220, mass: 0.6 } as const;
