/**
 * Writes dist/preview/index.html: the whole app in one file, with its styles,
 * script and font inside it. See main.tsx.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const root = new URL("../../", import.meta.url).pathname;
const result = await build({
  root,
  configFile: false,
  logLevel: "warn",
  plugins: [react()],
  define: { "process.env.NODE_ENV": '"production"' },
  resolve: { alias: [{ find: /^\.\/metrics$/, replacement: `${root}scripts/preview/metrics.ts` }] },
  build: {
    write: false,
    target: "es2022",
    cssCodeSplit: false,
    assetsInlineLimit: 200_000,
    copyPublicDir: false,
    rollupOptions: { input: `${root}scripts/preview/main.tsx` },
  },
});
const output = (Array.isArray(result) ? result : [result]).flatMap((r) => ("output" in r ? r.output : []));
const [script, ...scripts] = output.filter((o) => o.type === "chunk");
const [sheet, ...others] = output.filter((o) => o.type === "asset");
if (!script || !sheet?.fileName.endsWith(".css") || scripts.length + others.length > 0) {
  throw new Error(`Expected one script and one stylesheet, got ${output.map((o) => o.fileName).join(", ")}`);
}
const js = script.code;
const css = String(sheet.source);

// The site's own headers, so the preview cannot drift from them.
const shell = readFileSync(`${root}index.html`, "utf8");
const page = shell.match(/<div class="page" id="page">[\s\S]*?<div id="root"><\/div>\s*<\/div>/)![0];

const html = `<!DOCTYPE html>
<html lang="en-GB" data-page="home">
<head>
<meta charset="UTF-8">
<title>unbundle</title>
<meta name="claude:search" content="A working preview of unbundle, a UK tool that shows which subscriptions your bank, phone and TV plans already include and what you pay for twice. It has the front page, the full checker, the cheapest-mix finder, and a page for every plan with what it includes and the provider's own words as proof.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${css.replace(/<\/style/gi, "<\\/style")}</style>
<style>[data-page="home"] #top, [data-page="app"] #home-top, [data-page="bare"] #top, [data-page="bare"] #home-top { display: none; }</style>
</head>
<body>
${page}
<script type="module">${js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--")}</script>
</body>
</html>
`;
mkdirSync(`${root}dist/preview`, { recursive: true });
writeFileSync(`${root}dist/preview/index.html`, html);
console.log(`dist/preview/index.html, ${Math.round(html.length / 1024)} KB`);
