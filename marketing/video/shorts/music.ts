// Fetches the shorts' recordings into out/music and checks each one is the file
// the films were cut to: tsx shorts/music.ts
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TRACKS } from "./tracks";

const dir = path.resolve("out", "music");
fs.mkdirSync(dir, { recursive: true });
const sha = (f: string) => createHash("sha256").update(fs.readFileSync(f)).digest("hex");
for (const t of Object.values(TRACKS)) {
  const to = path.join(dir, t.file);
  if (!fs.existsSync(to) || sha(to) !== t.sha256) {
    const got = `${to}.part`;
    execFileSync("curl", ["-fsSL", "--retry", "3", "-o", got, t.url]);
    if ("inZip" in t) fs.writeFileSync(to, execFileSync("unzip", ["-p", got, t.inZip], { maxBuffer: 1 << 28 }));
    else fs.copyFileSync(got, to);
    fs.rmSync(got);
  }
  if (sha(to) !== t.sha256) throw new Error(`${t.file} is not the recording the film was cut to`);
  console.log(`${t.title}, ${t.by} (CC0)`);
}
