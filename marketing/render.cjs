// Builds the five marketing images from HTML. Run capture.cjs first if the
// app's cards changed; then `node marketing/render.cjs`. Output: marketing/out.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const here = __dirname;
const fonts = path.join(here, "..", "node_modules", "@fontsource-variable");
const shot = (name) => `file://${path.join(here, "shots", name)}`;
// A card from the app, shown at \`width\` px. The app draws it 350px wide with a
// 20px radius; the corners are clipped to match so no ground shows behind them.
const card = (name, width, style = "") =>
  `<img class="shot" src="${shot(name)}" style="width:${width}px;border-radius:${((20 * width) / 350).toFixed(1)}px;${style}">`;
const CHECKED = "Prices checked 8 December 2026.";

const css = `
@font-face { font-family: "Unbounded"; src: url("file://${fonts}/unbounded/files/unbounded-latin-wght-normal.woff2") format("woff2"); font-weight: 200 900; }
@font-face { font-family: "Manrope"; src: url("file://${fonts}/manrope/files/manrope-latin-wght-normal.woff2") format("woff2"); font-weight: 200 800; }
:root {
  --ground: #edeff4; --ink: #191c33; --muted: #5a5f78; --card: #fff;
  --lit: #2e4bff; --overlap: #e2531a; --overlap-text: #c2410c;
}
* { box-sizing: border-box; margin: 0; }
html, body { width: 1080px; height: 1350px; overflow: hidden; }
body { font-family: "Manrope", sans-serif; color: var(--ink); background: var(--ground); -webkit-font-smoothing: antialiased; }
.frame { position: relative; width: 1080px; height: 1350px; padding: 96px 88px 72px; display: flex; flex-direction: column; }
h1 { font-family: "Unbounded", sans-serif; font-weight: 600; font-size: 80px; line-height: 1.04; letter-spacing: -0.025em; }
.figure { font-family: "Unbounded", sans-serif; font-weight: 700; letter-spacing: -0.04em; line-height: 0.9; color: var(--overlap-text); }
.lede { text-wrap: balance; font-size: 30px; line-height: 1.35; font-weight: 500; color: var(--muted); max-width: 820px; }
.foot { margin-top: auto; display: flex; align-items: flex-end; justify-content: space-between; gap: 40px; }
.sig { font-family: "Unbounded", sans-serif; font-weight: 600; font-size: 28px; letter-spacing: -0.01em; }
.note { text-wrap: balance; font-size: 19px; line-height: 1.4; color: var(--muted); text-align: right; max-width: 620px; }
.shot { display: block; box-shadow: 0 2px 4px rgba(25,28,51,.06), 0 24px 60px -12px rgba(25,28,51,.22); }
.dark { background: var(--ink); color: #fff; }
.dark .lede, .dark .note { color: #b9bdd0; }
.dark .figure { color: #ff8a5b; }
.blue { background: var(--lit); color: #fff; }
.blue .lede, .blue .note { color: #e3e7ff; }
.blue .figure { color: #fff; }
`;

const page = (cls, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="frame ${cls}">${body}</div></body></html>`;

const slides = [
  {
    file: "1-netflix-three-times.png",
    alt: "Netflix paid for three times: through EE All Rounder, Sky Ultimate TV and yourself. £7.99 a month you can stop paying.",
    html: page("", `
      <h1>Netflix,<br>paid for<br>three times.</h1>
      <div style="display:flex;align-items:baseline;gap:24px;margin-top:44px">
        <span class="figure" style="font-size:150px">£7.99</span>
        <span class="lede" style="max-width:300px;line-height:1.25">a month you can stop paying</span>
      </div>
      ${card("1-netflix-twice.png", 904, "margin-top:56px")}
      <div class="foot">
        <span class="sig">unbundle.uk</span>
        <span class="note">If Netflix is your EE extra. Every perk is quoted from the provider’s own page. ${CHECKED}</span>
      </div>`),
  },
  {
    file: "2-sky-two-streamers.png",
    alt: "Sky Ultimate TV includes Netflix and Disney+, both with adverts. Paying for them as well costs £179.76 a year.",
    html: page("dark", `
      <h1 style="font-size:76px">Already on Sky?<br>You may pay twice.</h1>
      <div style="display:flex;align-items:baseline;gap:24px;margin-top:40px">
        <span class="figure" style="font-size:112px">£179.76</span>
        <span class="lede" style="max-width:340px;line-height:1.25">a year for two things Sky includes</span>
      </div>
      <div style="margin-top:48px;display:grid;gap:22px">
        ${card("2-netflix-twice.png", 720)}
        ${card("2-disney-twice.png", 720, "margin-left:184px")}
      </div>
      <div class="foot">
        <span class="sig">unbundle.uk</span>
        <span class="note">Both come with adverts on Sky. ${CHECKED}</span>
      </div>`),
  },
  {
    file: "3-apple-one-through-ee.png",
    alt: "EE Full Works lets you pick Apple One Individual. If you pay for Apple One as well, that is £18.95 a month twice.",
    html: page("", `
      <h1 style="font-size:74px">Your phone plan<br>can pay for<br>Apple One.</h1>
      <div style="display:flex;align-items:baseline;gap:24px;margin-top:40px">
        <span class="figure" style="font-size:128px">£18.95</span>
        <span class="lede" style="max-width:330px;line-height:1.25">a month, if you pay for it too</span>
      </div>
      <div style="margin-top:52px;height:560px;overflow:hidden;-webkit-mask-image:linear-gradient(#000 78%,transparent)">
        ${card("3-ee-card.png", 904)}
      </div>
      <div class="foot">
        <span class="sig">unbundle.uk</span>
        <span class="note">EE Full Works lets you pick one of five extras. ${CHECKED}</span>
      </div>`),
  },
  {
    file: "4-bank-account-membership.png",
    alt: "Monzo Max costs £19.00 a month and includes eight extras, among them Uber One, Railcard and travel insurance.",
    html: page("blue", `
      <h1 style="font-size:76px">Your bank account<br>is a membership.</h1>
      <div style="display:flex;gap:44px;margin-top:64px;align-items:flex-start">
        <div style="flex:1;padding-top:8px">
          <div class="figure" style="font-size:180px">8</div>
          <p class="lede" style="margin-top:16px">extras come with Monzo Max, at £19.00 a month.</p>
          <p class="lede" style="margin-top:32px">Paying for Uber One as well? That’s £4.99 a month twice.</p>
        </div>
        ${card("4-monzo-card.png", 540, "flex:none")}
      </div>
      <div class="foot">
        <span class="sig">unbundle.uk</span>
        <span class="note">${CHECKED}</span>
      </div>`),
  },
  {
    file: "5-paid-twice-wall.png",
    alt: "Common doubles: Apple One £18.95, Xbox Game Pass Ultimate £16.99, Amazon Prime £8.99, Netflix £7.99, Disney+ £6.99, Uber One £4.99 a month. Check yours free at unbundle.uk.",
    html: page("dark", `
      <h1 style="font-size:76px">Paid twice,<br>found in seconds.</h1>
      <ul style="list-style:none;padding:0;margin-top:52px;display:grid;gap:0">
        ${[
          ["Apple One", "with EE Full Works", "£18.95"],
          ["Xbox Game Pass Ultimate", "with EE Full Works", "£16.99"],
          ["Amazon Prime", "with O2 Ultimate or Vodafone Entertainment", "£8.99"],
          ["Netflix", "with Sky, BT, Virgin Media or EE TV", "£7.99"],
          ["Disney+", "with Sky Ultimate TV or O2 Ultimate", "£6.99"],
          ["Uber One", "with Monzo Max or Monzo Perks", "£4.99"],
        ]
          .map(
            ([name, via, price]) => `
          <li style="display:flex;align-items:center;gap:24px;padding:22px 0;border-top:1.5px solid rgba(255,255,255,.14)">
            <div style="flex:1">
              <div style="font-size:34px;font-weight:700;letter-spacing:-0.01em">${name}</div>
              <div style="font-size:22px;color:#b9bdd0;margin-top:4px">${via}</div>
            </div>
            <div class="figure" style="font-size:44px;letter-spacing:-0.02em">${price}</div>
          </li>`,
          )
          .join("")}
      </ul>
      <div class="foot">
        <span style="display:inline-flex;align-items:center;height:76px;padding:0 34px;border-radius:99px;background:#fff;color:var(--ink);font-size:28px;font-weight:700">Check yours free at unbundle.uk</span>
        <span class="note" style="max-width:340px">A month, if you pay for both. Some plans let you pick one extra. ${CHECKED}</span>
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
    // Nothing may spill past the frame.
    const spill = await p.evaluate(() =>
      [...document.querySelectorAll(".frame *")].filter((e) => {
        if (e.parentElement?.closest("[style*='overflow:hidden']")) return false;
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
