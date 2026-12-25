// Film 1's physics: 13 things fall out of two plans, then three you pay for land on them.
// Solved once, at 480 Hz, and saved as poses (240 Hz) and knocks. The picture
// plays the poses; the sound plays the knocks. Same input, same film.
import Matter from "matter-js";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { MONZO_OUT, SHAKE, SKY_OUT, SUB } from "../src/shorts/beats.ts";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { Engine, Bodies, Body, Composite, Events } = Matter;
const here = path.dirname(new URL(import.meta.url).pathname);

export const SKY = ["Netflix", "HBO Max", "Disney+", "hayu", "discovery+"];
export const MONZO = ["Railcard", "Uber One", "Greggs treat", "Travel insurance", "Vue cinema ticket", "Phone insurance", "Breakdown cover", "YouTube Premium Lite"];
const PAID = [["Netflix", "£7.99"], ["Disney+", "£6.99"], ["Uber One", "£4.99"]];
const FONT = 44, HEIGHT = 100, PAD = 38, GAP = 14;

// Real text widths, from the font the film uses.
const font = fs.readFileSync(path.join(here, "../public/figtree.woff2")).toString("base64");
const browser = await chromium.launch();
const page = await browser.newPage();
const width = await page.evaluate(async ({ font, texts, FONT }) => {
  const f = new FontFace("F", `url(data:font/woff2;base64,${font})`, { weight: "300 900" });
  document.fonts.add(await f.load());
  const c = document.createElement("canvas").getContext("2d");
  return Object.fromEntries(texts.map((t) => { c.font = `750 ${FONT}px F`; return [t, c.measureText(t).width]; }));
}, { font, texts: [...SKY, ...MONZO, ...PAID.flat()], FONT });
await browser.close();

/** One run of the world. `lead`: how long before its beat each paid thing is dropped. */
function solve(lead) {
const engine = Engine.create({ positionIterations: 12, velocityIterations: 10 });
engine.gravity.y = 4.6; // px/ms² × 1000: quick, like small plastic things
const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.4, restitution: 0.1, label: "wall" });
const FLOOR = 1560;
Composite.add(engine.world, [wall(540, FLOOR + 100, 1400, 200), wall(-36, 700, 200, 3000), wall(1116, 700, 200, 3000)]);

const items = [
  ...SKY.map((label, i) => ({ label, from: "tv", at: SKY_OUT[i] })),
  ...MONZO.map((label, i) => ({ label, from: "bank", at: MONZO_OUT[i] })),
  // Dropped from above the frame so that they touch down on the beat.
  ...PAID.map(([label, price], i) => ({ label, price, from: "own", at: SHAKE.paid[i] - lead[i] })),
].map((x) => ({ ...x, w: Math.round(width[x.label] + (x.price ? GAP + width[x.price] : 0) + PAD * 2), h: HEIGHT, poses: [] }));

const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const knocks = [];
let now = 0;
Events.on(engine, "collisionStart", (e) => {
  for (const { bodyA: a, bodyB: b, collision } of e.pairs) {
    for (const it of [a.item, b.item]) if (it) it.touch ??= now;
    const n = collision.normal;
    const v = Math.abs((a.velocity.x - b.velocity.x) * n.x + (a.velocity.y - b.velocity.y) * n.y);
    if (v > 1.4) knocks.push({ t: +now.toFixed(4), v: +v.toFixed(1), x: Math.round(collision.supports[0]?.x ?? a.position.x), wall: a.label === "wall" || b.label === "wall", w: Math.max(a.item?.w ?? 0, b.item?.w ?? 0), paid: a.item?.from === "own" || b.item?.from === "own" });
  }
});

const STEP = 1 / 480;
const frames = Math.ceil((SHAKE.freeze + 0.02) * SUB);
for (let f = Math.round(-0.6 * SUB); f < frames; f++) {
  for (let s = 0; s < 2; s++) {
    now = f / SUB + s * STEP;
    items.forEach((it, i) => {
      if (it.body || now < it.at) return;
      const own = it.from === "own";
      const side = i % 2 ? 1 : -1;
      const x = own ? [330, 720, 480][i - 13] : 540 + side * (20 + rnd(i, 1) * 50);
      it.body = Bodies.rectangle(x, own ? -80 : 575, it.w, it.h, { chamfer: { radius: it.h / 2 - 1 }, restitution: 0.28, friction: 0.28, frictionStatic: 0.4, density: own ? 0.0022 : 0.001 });
      it.body.item = it;
      Body.setVelocity(it.body, { x: own ? 0 : side * (3 + rnd(i, 2) * 6), y: own ? 26 : 9 });
      Body.setAngularVelocity(it.body, own ? 0.01 * side : side * (0.03 + rnd(i, 3) * 0.05));
      Composite.add(engine.world, it.body);
    });
    Engine.update(engine, STEP * 1000);
  }
  for (const it of items) if (it.body) it.poses.push([+it.body.position.x.toFixed(1), +it.body.position.y.toFixed(1), +it.body.angle.toFixed(4)]);
}

// A pill looks the same turned half round, so labels can be flipped to end the right way up.
  for (const it of items) {
    const flip = Math.round(it.poses.at(-1)[2] / Math.PI) * Math.PI;
    it.poses = it.poses.map(([x, y, a]) => [x, y, +(a - flip).toFixed(4)]);
  }
  return { FLOOR, items, knocks, frames };
}

// Drop, see when each one really touches down, correct, and drop again.
let lead = [0.4, 0.4, 0.4];
let run;
for (let k = 0; k < 6; k++) {
  run = solve(lead);
  const landed = SHAKE.paid.map((beat, i) => run.items[13 + i].touch - beat);
  if (landed.every((d) => Math.abs(d) < 0.006)) break;
  lead = lead.map((l, i) => l + landed[i]);
}
const { FLOOR, items, knocks, frames } = run;

const out = path.join(here, "../src/shorts/generated/pile.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ floor: FLOOR, items: items.map(({ body, touch, ...x }) => ({ ...x, at: Math.ceil(x.at * SUB - 1e-6) / SUB })), knocks }));
const tops = items.map((i) => i.poses.at(-1));
console.log("knocks", knocks.length, "top of pile", Math.min(...tops.map((p) => p[1])), "out of bounds", tops.filter((p) => p[0] < 60 || p[0] > 1020 || p[1] > FLOOR).length);
console.log("paid touch down at", items.slice(13).map((i) => i.touch.toFixed(3)), "beats", SHAKE.paid.map((p) => p.toFixed(3)));
