// Builds the five marketing images from HTML. Run capture.cjs first if the
// front page changed; then `node marketing/render.cjs`. Output: marketing/out.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const here = __dirname;
const font = path.join(here, "..", "node_modules", "@fontsource-variable", "figtree", "files", "figtree-latin-wght-normal.woff2");
const shot = (name) => `file://${path.join(here, "shots", name)}`;
const CHECKED = "Prices checked 8 December 2026.";

// The front page's answer panel, in the same white frame the page puts it in.
const answer = (name) => `<div class="tool"><img src="${shot(name)}" alt=""></div>`;

// The plans each image is about, drawn as the front page's pressed chips.
const ICONS = {
  tv: '<rect x="3" y="5" width="18" height="12" rx="2.5"/><path d="M8 21h8M12 17v4"/>',
  bank: '<path d="M3.5 9.5 12 4l8.5 5.5z"/><path d="M6 10v7M10 10v7M14 10v7M18 10v7M4 20h16"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
  own: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/>',
};
const svg = (body, size, width = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const tick = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 22, 2.6);
const paid = (chips) => `
  <div class="paid">
    <p>I pay for</p>
    <div class="chips">${chips.map(([group, name]) => `<span class="chip" data-group="${group}">${tick}${name}</span>`).join("")}</div>
  </div>`;

const css = `
@font-face { font-family: "Figtree"; src: url("file://${font}") format("woff2"); font-weight: 300 900; }
:root {
  --ink: #191c33; --muted: #5a5f78; --home-bg: #f3f1fb;
  --tv: #ffe9a8; --bank: #bfeedd; --phone: #d9d2ff; --own: #cfe6ff;
  --overlap-text: #c2410c;
  --lift: 0 1px 0 rgb(25 28 51 / 5%), 0 18px 40px -22px rgb(25 28 51 / 40%);
}
* { box-sizing: border-box; margin: 0; }
html, body { width: 1080px; height: 1350px; overflow: hidden; }
body { font-family: "Figtree", sans-serif; color: var(--ink); -webkit-font-smoothing: antialiased; }
.frame { position: relative; width: 1080px; height: 1350px; padding: 92px 88px 72px; display: flex; flex-direction: column; background: var(--home-bg); }
h1 { font-weight: 850; font-size: 84px; line-height: 1; letter-spacing: -0.035em; text-wrap: balance; }
.lede { margin-top: 26px; font-size: 32px; line-height: 1.32; font-weight: 500; color: var(--muted); max-width: 860px; text-wrap: pretty; }
.lede b { font-weight: 850; color: var(--overlap-text); }
.paid { margin-top: 44px; }
.paid p { font-size: 21px; font-weight: 700; color: var(--muted); }
.chips { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 14px; }
.chip { display: inline-flex; align-items: center; gap: 10px; height: 62px; padding: 0 26px 0 22px; border: 2px solid var(--ink); border-radius: 999px; font-size: 25px; font-weight: 700; box-shadow: var(--lift); }
.chip[data-group="tv"] { background: var(--tv); }
.chip[data-group="bank"] { background: var(--bank); }
.chip[data-group="phone"] { background: var(--phone); }
.chip[data-group="own"] { background: var(--own); }
.tool { align-self: flex-start; margin-top: 36px; padding: 14px; border-radius: 44px; background: #fff; box-shadow: var(--lift); }
.tool img { display: block; width: 100%; border-radius: 32px; }
.foot { margin-top: auto; padding-top: 32px; display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; }
.sig { font-weight: 850; font-size: 30px; letter-spacing: -0.03em; white-space: nowrap; }
.note { text-wrap: balance; font-size: 19px; line-height: 1.4; color: var(--muted); text-align: right; max-width: 600px; }
/* Each plan's own pastel as the ground; text a shade darker to keep contrast. */
.tv { background: var(--tv); }
.phone { background: var(--phone); }
.bank { background: var(--bank); }
.tv, .phone, .bank { --muted: #3f4359; }
.ink { background: var(--ink); color: #fff; --muted: #b9bdd0; }
.ink .price { color: #ff9a6b; }
`;

const page = (cls, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="frame ${cls}">${body}</div></body></html>`;
const foot = (note) => `<div class="foot"><span class="sig">unbundle.uk</span><span class="note">${note}</span></div>`;

const slides = [
  {
    file: "1-netflix-three-times.png",
    alt: "Netflix paid for three times: through EE All Rounder, Sky Ultimate TV and on its own. The unbundle front page shows £7.99 a month you can save.",
    html: page("", `
      <h1>Netflix, paid for three times.</h1>
      <p class="lede">Through your phone, your TV and on its own. That’s <b>£7.99</b> a month you can stop paying.</p>
      ${paid([["phone", "EE All Rounder"], ["tv", "Sky Ultimate TV"], ["own", "Netflix"]])}
      ${answer("1-netflix-three-times.png")}
      ${foot(`If Netflix is your EE extra. Every perk is quoted from the provider’s own page. ${CHECKED}`)}`),
  },
  {
    file: "2-sky-two-streamers.png",
    alt: "Sky Ultimate TV includes Netflix and Disney+. Paying for them as well costs £179.76 a year. The unbundle front page shows £14.98 a month you can save.",
    html: page("tv", `
      <h1>Already on Sky? You may pay twice.</h1>
      <p class="lede"><b>£179.76</b> a year for two things Sky Ultimate TV already includes.</p>
      ${paid([["tv", "Sky Ultimate TV"], ["own", "Netflix"], ["own", "Disney+"]])}
      ${answer("2-sky-two-streamers.png")}
      ${foot(`Both come with adverts on Sky. ${CHECKED}`)}`),
  },
  {
    file: "3-apple-one-through-ee.png",
    alt: "EE Full Works lets you pick Apple One as your extra. If you pay for Apple One as well, that is £18.95 a month twice.",
    html: page("phone", `
      <h1>Your phone plan can pay for Apple One.</h1>
      <p class="lede">Pick it as your EE Full Works extra. Pay for it too, and that’s <b>£18.95</b> a month twice.</p>
      ${paid([["phone", "EE Full Works"], ["own", "Apple One"]])}
      ${answer("3-apple-one-through-ee.png")}
      ${foot(`EE Full Works lets you pick one of five extras. ${CHECKED}`)}`),
  },
  {
    file: "4-bank-account-membership.png",
    alt: "Monzo Max includes eight extras, among them Uber One, Railcard and travel insurance. Paying for Uber One as well is £4.99 a month twice.",
    html: page("bank", `
      <h1>Your bank account is a membership.</h1>
      <p class="lede">Monzo Max comes with eight extras. Paying for Uber One as well? That’s <b>£4.99</b> a month twice.</p>
      ${paid([["bank", "Monzo Max"], ["own", "Uber One"]])}
      ${answer("4-bank-account-membership.png")}
      ${foot(CHECKED)}`),
  },
  {
    file: "5-paid-twice-wall.png",
    alt: "Common doubles: Apple One £18.95, Xbox Game Pass Ultimate £16.99, Amazon Prime £8.99, Netflix £7.99, Disney+ £6.99, Uber One £4.99 a month. Check yours free at unbundle.uk.",
    html: page("ink", `
      <h1>Paid twice, found in seconds.</h1>
      <ul style="list-style:none;padding:0;margin-top:48px">
        ${[
          ["phone", "Apple One", "with EE Full Works", "£18.95"],
          ["phone", "Xbox Game Pass Ultimate", "with EE Full Works", "£16.99"],
          ["phone", "Amazon Prime", "with O2 Ultimate or Vodafone Entertainment", "£8.99"],
          ["tv", "Netflix", "with Sky, BT, Virgin Media or EE TV", "£7.99"],
          ["tv", "Disney+", "with Sky Ultimate TV or O2 Ultimate", "£6.99"],
          ["bank", "Uber One", "with Monzo Max or Monzo Perks", "£4.99"],
        ]
          .map(
            ([group, name, via, price]) => `
          <li style="display:flex;align-items:center;gap:22px;padding:20px 0;border-top:1.5px solid rgb(255 255 255 / 14%)">
            <span style="display:grid;place-items:center;width:56px;height:56px;border-radius:999px;flex:none;color:var(--ink);background:var(--${group})">${svg(ICONS[group], 26)}</span>
            <div style="flex:1">
              <div style="font-size:33px;font-weight:750;letter-spacing:-0.01em">${name}</div>
              <div style="font-size:21px;color:var(--muted);margin-top:2px">${via}</div>
            </div>
            <div class="price" style="font-size:44px;font-weight:850;letter-spacing:-0.03em">${price}</div>
          </li>`,
          )
          .join("")}
      </ul>
      <div class="foot">
        <span style="display:inline-flex;align-items:center;height:78px;padding:0 36px;border-radius:999px;background:#fff;color:var(--ink);font-size:28px;font-weight:800;white-space:nowrap">Check yours free at unbundle.uk</span>
        <span class="note" style="max-width:330px">A month, if you pay for both. Some plans let you pick one extra. ${CHECKED}</span>
      </div>`),
  },
];

(async () => {
  const out = path.join(here, "out");
  const build = path.join(here, "build");
  fs.mkdirSync(out, { recursive: true });
  fs.mkdirSync(build, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const alts = [];
  for (const s of slides) {
    const html = path.join(build, s.file.replace(".png", ".html"));
    fs.writeFileSync(html, s.html);
    await p.goto(`file://${html}`);
    await p.evaluate(() => document.fonts.ready);
    // Answers differ in height: size the panel to the room left above the footer.
    await p.evaluate(async () => {
      const img = document.querySelector(".tool img");
      if (!img) return;
      await img.decode();
      const foot = document.querySelector(".foot");
      const top = img.getBoundingClientRect().top;
      const room = 1350 - 72 - foot.offsetHeight - 14 - top;
      const ratio = img.naturalWidth / img.naturalHeight;
      img.style.width = `${Math.min(1080 - 2 * 88 - 28, room * ratio)}px`;
    });
    // Nothing may spill past the frame's margins.
    const spill = await p.evaluate(() =>
      [...document.querySelectorAll(".frame *")].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.right > 1080 - 40 || r.bottom > 1350 - 40;
      }).map((e) => e.className || e.tagName),
    );
    if (spill.length) console.warn(s.file, "spills:", spill.join(", "));
    await p.screenshot({ path: path.join(out, s.file) });
    alts.push(`- ${s.file}: ${s.alt}`);
  }
  fs.writeFileSync(path.join(out, "ALT.md"), `# Alt text\n\n${alts.join("\n")}\n`);
  await browser.close();
})();
