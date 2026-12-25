// Stills for checking by eye: node shorts/stills.mjs <id> <t1,t2,...> <out.png> [cols] [scale]
process.env.REMOTION_BROWSER ||= "";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition, openBrowser } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
const [id, times, out, cols = "6", scale = "0.3"] = process.argv.slice(2);
const browserExecutable = process.env.REMOTION_BROWSER || null;
const serveUrl = await bundle({ entryPoint: path.resolve("src/shorts/index.ts") });
const composition = await selectComposition({ serveUrl, id, browserExecutable });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stills-"));
const ts = times.includes(":") ? (() => { const [a, b, s] = times.split(":").map(Number); return Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s); })() : times.split(",").map(Number);
const puppeteerInstance = await openBrowser("chrome", { browserExecutable });
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < ts.length) {
    const i = next++;
    await renderStill({ serveUrl, composition, puppeteerInstance, logLevel: "error", frame: Math.min(composition.durationInFrames - 1, Math.round(ts[i] * composition.fps)), output: path.join(dir, `${String(i).padStart(3, "0")}.png`), scale: Number(scale) });
  }
}));
await puppeteerInstance.close({ silent: true });
execFileSync("ffmpeg", ["-y", "-v", "error", "-i", path.join(dir, "%03d.png"), "-vf", `tile=${cols}x${Math.ceil(ts.length / Number(cols))}:padding=6`, "-frames:v", "1", out]);
fs.rmSync(dir, { recursive: true });
