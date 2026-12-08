/**
 * Draw a share-link preview: the default card with its headline and subtitle
 * replaced. Glyphs and the template are pre-rendered (scripts/build-og-assets.ts),
 * so this only copies bytes and compresses: a few milliseconds of CPU.
 */
import { FONTS, HEIGHT, LEVELS, PALETTE, RAMPS, TEMPLATE, TEXT_BOX, WIDTH, type Font } from "./assets";

export type Colour = keyof typeof RAMPS;
export type Card = {
  headline: { text: string; colour: Colour }[];
  body: string;
};

const STRIDE = WIDTH + 1; // each PNG scanline starts with a filter byte

const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const body = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(body).arrayBuffer());
}

let template: Promise<Uint8Array> | null = null;
const loadTemplate = () => (template ??= pipe(fromB64(TEMPLATE), new DecompressionStream("deflate")));

const decoded = new Map<string, Uint8Array>();
function alpha(fontKey: string, ch: string, packed: string): Uint8Array {
  const key = `${fontKey}:${ch}`;
  let a = decoded.get(key);
  if (!a) {
    a = fromB64(packed);
    decoded.set(key, a);
  }
  return a;
}

const fallback = (font: Font, ch: string) =>
  font.glyphs[ch] ? ch : font.glyphs[ch.normalize("NFD")[0] ?? ""] ? ch.normalize("NFD")[0]! : font.glyphs[ch.toLowerCase()] ? ch.toLowerCase() : "?";

export function measure(font: Font, text: string): number {
  let x = 0;
  for (const ch of text) x += font.glyphs[fallback(font, ch)]?.[0] ?? 0;
  return x;
}

function draw(rows: Uint8Array, fontKey: keyof typeof FONTS, text: string, x: number, baseline: number, colour: Colour) {
  const font = FONTS[fontKey];
  const ramp = RAMPS[colour];
  let pen = x;
  for (const raw of text) {
    const ch = fallback(font, raw);
    const g = font.glyphs[ch];
    if (!g) continue;
    const [advance, dx, dy, w, h, packed] = g;
    if (w > 0) {
      const a = alpha(fontKey, ch, packed);
      const left = Math.round(pen + dx);
      const top = Math.round(baseline - font.ascent + dy);
      for (let j = 0; j < h; j++) {
        const y = top + j;
        if (y < 0 || y >= HEIGHT) continue;
        const row = y * STRIDE + 1;
        for (let i = 0; i < w; i++) {
          const px = left + i;
          if (px < 0 || px >= WIDTH) continue;
          const n = j * w + i;
          const q = n % 2 ? a[n >> 1]! & 15 : a[n >> 1]! >> 4;
          if (q === 0) continue;
          const cur = rows[row + px]! - ramp + 1;
          if (cur >= 1 && cur <= LEVELS && cur >= q) continue; // keep the darker of overlapping edges
          rows[row + px] = ramp + q - 1;
        }
      }
    }
    pen += advance;
  }
}

/** Break text into at most `max` lines that fit `width`, ending with "…" if cut. */
export function wrap(font: Font, text: string, width: number, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]!;
    if (measure(font, next) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = words[i]!;
    if (lines.length === max) {
      line = "";
      break;
    }
  }
  if (line) lines.push(line);
  if (lines.length > max || (lines.length === max && words.join(" ") !== lines.join(" "))) {
    const kept = lines.slice(0, max);
    let last = kept[max - 1]!;
    while (last && measure(font, `${last}…`) > width) last = last.replace(/\s*\S+$/, "");
    kept[max - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++) c = crcTable[(c ^ out[i]!) & 0xff]! ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}

export async function renderCard(card: Card): Promise<Uint8Array> {
  const rows = (await loadTemplate()).slice();
  const width = TEXT_BOX.w - 24;
  const x = TEXT_BOX.x + 16;

  const fits = (k: "h1" | "h2" | "h3") => card.headline.every((l) => measure(FONTS[k], l.text) <= width);
  const fontKey = fits("h1") ? "h1" : fits("h2") ? "h2" : "h3";
  const font = FONTS[fontKey];
  const lineHeight = Math.round(font.size * 1.18);
  let baseline = Math.round(TEXT_BOX.y + 24 + font.ascent - font.size * 0.2);
  for (const line of card.headline) {
    draw(rows, fontKey, line.text, x, baseline, line.colour);
    baseline += lineHeight;
  }
  baseline += Math.round(FONTS.body.size * 1.2);
  for (const line of wrap(FONTS.body, card.body, width, 3)) {
    draw(rows, "body", line, x, baseline, "muted");
    baseline += Math.round(FONTS.body.size * 1.45);
  }

  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, WIDTH);
  v.setUint32(4, HEIGHT);
  ihdr.set([8, 3, 0, 0, 0], 8); // 8-bit, palette
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", ihdr),
    chunk("PLTE", fromB64(PALETTE)),
    chunk("IDAT", await pipe(rows, new CompressionStream("deflate"))),
    chunk("IEND", new Uint8Array(0)),
  ];
  const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    png.set(p, o);
    o += p.length;
  }
  return png;
}
