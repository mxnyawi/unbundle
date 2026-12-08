/**
 * Pre-render what the Worker needs to draw a share-link preview image cheaply:
 * the default card as a palette template with its left column blank, and the
 * brand fonts as small alpha bitmaps. The Worker then only blits glyphs and
 * compresses, which fits inside the Workers Free plan's CPU budget.
 *
 *   npx tsx scripts/build-og-assets.ts     # writes worker/og/assets.ts
 *
 * Run it again after changing public/og-default.png or the fonts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { chromium } from "playwright";

const root = new URL("../", import.meta.url);
const file = (p: string) => readFileSync(new URL(p, root));
const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");

/** The part of the default card the Worker redraws for each share. */
const TEXT_BOX = { x: 56, y: 136, w: 640, h: 400 };
const PALETTE_TEMPLATE = 192;
const LEVELS = 15;
const INK = [0x19, 0x1c, 0x33];
const MUTED = [0x5a, 0x5f, 0x78];
const OVERLAP = [0xc2, 0x41, 0x0c];
const LIT = [0x1a, 0x2f, 0xb8];

const HEADLINE = "0123456789£.,abcdefghijklmnopqrstuvwxyz ";
const BODY = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "£’‘“”–—…éèáàóíúñçüöä";
const FONTS = [
  { key: "h1", family: "Unbounded", file: "node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2", weight: 700, size: 76, chars: HEADLINE },
  { key: "h2", family: "Unbounded", file: "node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2", weight: 700, size: 60, chars: HEADLINE },
  { key: "h3", family: "Unbounded", file: "node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2", weight: 700, size: 46, chars: HEADLINE },
  { key: "body", family: "Manrope", file: "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2", weight: 500, size: 32, chars: BODY },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<canvas></canvas>");

// 1. Template: the default card, left column cleared, reduced to a palette.
const template = await page.evaluate(
  async ({ png, box }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${png}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const bg = g.getImageData(4, 4, 1, 1).data;
    g.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
    g.fillRect(box.x, box.y, box.w, box.h);
    return { w: c.width, h: c.height, rgba: Array.from(g.getImageData(0, 0, c.width, c.height).data) };
  },
  { png: b64(file("public/og-default.png")), box: TEXT_BOX },
);

// Popularity quantiser on 4-bit-per-channel buckets: good enough for flat UI art.
const { w, h, rgba } = template;
const bucket = (i: number) => ((rgba[i]! >> 4) << 8) | ((rgba[i + 1]! >> 4) << 4) | (rgba[i + 2]! >> 4);
const stats = new Map<number, { n: number; r: number; g: number; b: number }>();
for (let i = 0; i < rgba.length; i += 4) {
  const k = bucket(i);
  const s = stats.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
  s.n++;
  s.r += rgba[i]!;
  s.g += rgba[i + 1]!;
  s.b += rgba[i + 2]!;
  stats.set(k, s);
}
const top = [...stats.values()].sort((a, b) => b.n - a.n).slice(0, PALETTE_TEMPLATE);
const palette: number[][] = top.map((s) => [Math.round(s.r / s.n), Math.round(s.g / s.n), Math.round(s.b / s.n)]);
const bgColour = palette[0]!; // the ground colour covers most of the card
const nearest = new Map<number, number>();
const indices = new Uint8Array(w * h);
for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
  const k = bucket(i);
  let best = nearest.get(k);
  if (best === undefined) {
    let d = Infinity;
    best = 0;
    for (let j = 0; j < palette.length; j++) {
      const c = palette[j]!;
      const dd = (c[0]! - rgba[i]!) ** 2 + (c[1]! - rgba[i + 1]!) ** 2 + (c[2]! - rgba[i + 2]!) ** 2;
      if (dd < d) {
        d = dd;
        best = j;
      }
    }
    nearest.set(k, best);
  }
  indices[p] = best;
}
// Ramps from the ground colour to each text colour, for anti-aliased glyphs:
// entry q-1 of a ramp is coverage q/LEVELS.
const ramps: Record<string, number> = {};
for (const [name, colour] of Object.entries({ ink: INK, muted: MUTED, overlap: OVERLAP, lit: LIT })) {
  ramps[name] = palette.length;
  for (let l = 1; l <= LEVELS; l++) {
    const t = l / LEVELS;
    palette.push(bgColour.map((b, c) => Math.round(b + (colour[c]! - b) * t)));
  }
}
if (palette.length > 256) throw new Error(`palette too large: ${palette.length}`);
// PNG scanlines with filter byte 0, deflated with zlib: the Worker inflates and edits them.
const rows = new Uint8Array(h * (w + 1));
for (let y = 0; y < h; y++) rows.set(indices.subarray(y * w, (y + 1) * w), y * (w + 1) + 1);

// 2. Glyphs: alpha bitmaps quantised to 16 levels, two pixels a byte.
const fonts: Record<string, unknown> = {};
for (const f of FONTS) {
  const out = await page.evaluate(
    async ({ f, font }) => {
      const face = new FontFace(f.family, `url(data:font/woff2;base64,${font})`, { weight: "100 900" });
      await face.load();
      document.fonts.add(face);
      const c = document.createElement("canvas");
      c.width = f.size * 3;
      c.height = f.size * 2;
      const g = c.getContext("2d", { willReadFrequently: true })!;
      const css = `${f.weight} ${f.size}px "${f.family}"`;
      g.font = css;
      const m = g.measureText("Hg£");
      const ascent = Math.ceil(m.fontBoundingBoxAscent);
      const descent = Math.ceil(m.fontBoundingBoxDescent);
      const glyphs: Record<string, [number, number, number, number, number, number[]]> = {};
      for (const ch of f.chars) {
        g.clearRect(0, 0, c.width, c.height);
        g.font = css;
        g.fillStyle = "#000";
        const ox = f.size;
        const oy = f.size * 0.2 + ascent;
        g.fillText(ch, ox, oy);
        const advance = g.measureText(ch).width;
        const data = g.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++)
            if (data[(y * c.width + x) * 4 + 3]! > 8) {
              x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
            }
        if (x1 < 0) {
          glyphs[ch] = [advance, 0, 0, 0, 0, []];
          continue;
        }
        const gw = x1 - x0 + 1, gh = y1 - y0 + 1;
        const alpha: number[] = [];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) alpha.push(data[(y * c.width + x) * 4 + 3]!);
        glyphs[ch] = [advance, Math.round(x0 - ox), Math.round(y0 - (oy - ascent)), gw, gh, alpha];
      }
      return { ascent, descent, glyphs };
    },
    { f, font: b64(file(f.file)) },
  );
  const glyphs: Record<string, [number, number, number, number, number, string]> = {};
  for (const [ch, [advance, dx, dy, gw, gh, alpha]] of Object.entries(out.glyphs)) {
    const packed = new Uint8Array(Math.ceil(alpha.length / 2));
    alpha.forEach((a, i) => {
      const q = Math.round((a / 255) * LEVELS); // 0..15
      packed[i >> 1]! |= i % 2 ? q : q << 4;
    });
    glyphs[ch] = [Math.round(advance * 10) / 10, dx, dy, gw, gh, b64(packed)];
  }
  fonts[f.key] = { size: f.size, ascent: out.ascent, descent: out.descent, glyphs };
}
await browser.close();

const source = `// Generated by scripts/build-og-assets.ts. Do not edit by hand.
export const WIDTH = ${w};
export const HEIGHT = ${h};
export const TEXT_BOX = ${JSON.stringify(TEXT_BOX)};
export const LEVELS = ${LEVELS};
export const RAMPS = ${JSON.stringify(ramps)} as const;
export const PALETTE = "${b64(Uint8Array.from(palette.flat()))}";
export const TEMPLATE = "${b64(deflateSync(rows, { level: 9 }))}";
export type Glyph = [advance: number, dx: number, dy: number, w: number, h: number, alpha: string];
export type Font = { size: number; ascent: number; descent: number; glyphs: Record<string, Glyph> };
export const FONTS: Record<"h1" | "h2" | "h3" | "body", Font> = ${JSON.stringify(fonts)};
`;
writeFileSync(new URL("worker/og/assets.ts", root), source);
console.log(`palette ${palette.length} colours, template ${deflateSync(rows, { level: 9 }).length} bytes, module ${source.length} bytes`);
