// Renders the launch videos: node render.mjs [id ...] [--stills]
// Uses the browser already on this machine when REMOTION_BROWSER is set.
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";

/** The second-pass loudnorm filter for a file: measure it, then apply a linear gain to -14 LUFS, -1.5 dBTP. */
function loudnorm(file) {
  const target = "I=-14:TP=-1.5:LRA=11";
  const err = spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", `loudnorm=${target}:print_format=json`, "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const m = JSON.parse(err.slice(err.lastIndexOf("{"), err.lastIndexOf("}") + 1));
  return `loudnorm=${target}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=48000`;
}

const args = process.argv.slice(2);
const stills = args.includes("--stills");
const ids = args.filter((a) => !a.startsWith("--"));
const browserExecutable = process.env.REMOTION_BROWSER || null;
const out = path.resolve("out");
fs.mkdirSync(out, { recursive: true });

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const all = ["Launch", "A-PriceTags", "B-Questions", "C-Receipt"];
for (const id of ids.length ? ids : all) {
  const composition = await selectComposition({ serveUrl, id, browserExecutable }).catch(() => null);
  if (!composition) continue;
  if (stills) {
    // One frame every half second, for checking by eye.
    const dir = path.join(out, `${id}-stills`);
    fs.mkdirSync(dir, { recursive: true });
    // One frame every half second, plus the last, to check the loop against frame 0.
    const frames = [];
    for (let f = 0; f < composition.durationInFrames; f += Math.round(composition.fps / 2)) frames.push(f);
    frames.push(composition.durationInFrames - 1);
    for (const f of frames) {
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
      outputLocation: path.join(out, `${id}-raw.mp4`),
      browserExecutable,
      onProgress: ({ progress }) => process.stdout.write(`\r${id} ${Math.round(progress * 100)}%`),
    });
    // The soundtrack, where a video has one: built from the same timeline,
    // then set to -14 LUFS with true peaks at or below -1.5 dBTP (headroom for AAC) (two-pass, linear,
    // so the mix's own balance is kept). Otherwise a silent track.
    let audio = ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"];
    let level = [];
    if (id === "Launch") {
      execFileSync("npx", ["tsx", "sound/build.ts"], { stdio: "inherit" });
      const wav = path.join(out, `${id}.wav`);
      audio = ["-i", wav];
      level = ["-af", loudnorm(wav)];
    }
    // Finish to X's upload spec: TV-range yuv420p, H.264 High at 6 Mbps, AAC
    // audio, and the index at the front so it starts playing at once.
    execFileSync("ffmpeg", [
      "-y", "-v", "error",
      "-i", path.join(out, `${id}-raw.mp4`),
      ...audio,
      ...level,
      "-vf", "scale=in_range=full:out_range=tv,format=yuv420p",
      "-c:v", "libx264", "-profile:v", "high", "-preset", "slow",
      "-b:v", "6M", "-minrate", "6M", "-maxrate", "6M", "-bufsize", "12M", "-x264-params", "nal-hrd=cbr",
      "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      "-c:a", "aac", "-b:a", "192k", "-shortest",
      "-movflags", "+faststart",
      path.join(out, `${id}.mp4`),
    ]);
    fs.rmSync(path.join(out, `${id}-raw.mp4`));
    console.log(`\n${id} done`);
  }
}
