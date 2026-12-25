// Renders the shorts: node shorts/render.mjs [id ...] [--sound]
// Drawn at 240 fps and averaged down to 60, so fast moves blur like film.
// --sound only rebuilds the soundtrack and re-muxes the picture already drawn.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith("--"));
const ids = only.length ? only : ["shake", "comes-with", "sausage-roll"];
const soundOnly = args.includes("--sound");
const browserExecutable = process.env.REMOTION_BROWSER || null;
const out = path.resolve("out", "shorts");
fs.mkdirSync(out, { recursive: true });

/** One gain to -14 LUFS, then a limiter that only catches the hardest hits, under -1.5 dBTP. */
function level(file) {
  const err = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const lufs = Number(/I:\s+(-?[\d.]+) LUFS/.exec(err.slice(err.lastIndexOf("Summary")))[1]);
  return `volume=${(-14 - lufs).toFixed(2)}dB,aresample=192000,alimiter=limit=0.79:attack=2:release=60:level=disabled,aresample=48000`;
}

const serveUrl = soundOnly ? null : await bundle({ entryPoint: path.resolve("src/shorts/index.ts") });
for (const id of ids) {
  const picture = path.join(out, `${id}-picture.mp4`);
  if (!soundOnly) {
    const raw = path.join(out, `${id}-240.mp4`);
    const composition = await selectComposition({ serveUrl, id, browserExecutable });
    let said = 0;
    await renderMedia({
      serveUrl, composition, browserExecutable, codec: "h264", crf: 10, x264Preset: "veryfast", pixelFormat: "yuv420p", imageFormat: "jpeg", jpegQuality: 96, concurrency: 4, muted: true, logLevel: "error", outputLocation: raw,
      onProgress: ({ progress }) => { if (progress - said >= 0.1) console.log(id, `${Math.round((said = progress) * 100)}%`); },
    });
    // Three exposures from the first half of each frame: a 180 degree shutter,
    // and never one from before a cut.
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", raw, "-an", "-vf", "tmix=frames=3:weights='1 1 1',select='eq(mod(n,4),2)',setpts=N/60/TB,scale=out_range=tv:out_color_matrix=bt709,format=yuv420p", "-r", "60", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "15", "-maxrate", "20M", "-bufsize", "40M", "-g", "120", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", picture]);
    fs.rmSync(raw);
  }
  execFileSync("npx", ["tsx", "sound/shorts.ts", id], { stdio: "inherit" });
  const wav = path.join(out, `${id}.wav`);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", picture, "-i", wav, "-af", level(wav), "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest", "-movflags", "+faststart", path.join(out, `unbundle-${id}.mp4`)]);
  console.log(id, "done");
}
