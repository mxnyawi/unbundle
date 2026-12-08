// Renders the launch videos: node render.mjs [id ...] [--stills]
// Uses the browser already on this machine when REMOTION_BROWSER is set.
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";

const args = process.argv.slice(2);
const stills = args.includes("--stills");
const ids = args.filter((a) => !a.startsWith("--"));
const browserExecutable = process.env.REMOTION_BROWSER || null;
const out = path.resolve("out");
fs.mkdirSync(out, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const all = ["A-PriceTags", "B-Questions", "C-Receipt"];
for (const id of ids.length ? ids : all) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable }).catch(() => null);
  if (!composition) continue;
  if (stills) {
    // One frame every half second, for checking by eye.
    const dir = path.join(out, `${id}-stills`);
    fs.mkdirSync(dir, { recursive: true });
    for (let f = 0; f < composition.durationInFrames; f += Math.round(composition.fps / 2)) {
      await renderStill({ serveUrl, composition, frame: f, output: path.join(dir, `${String(f).padStart(4, "0")}.png`), browserExecutable, scale: 0.5 });
    }
    console.log(id, "stills done");
  } else {
    await renderMedia({
      serveUrl,
      composition,
      codec: "h264",
      crf: 18,
      pixelFormat: "yuv420p",
      outputLocation: path.join(out, `${id}.mp4`),
      browserExecutable,
      onProgress: ({ progress }) => process.stdout.write(`\r${id} ${Math.round(progress * 100)}%`),
    });
    console.log(`\n${id} done`);
  }
}
