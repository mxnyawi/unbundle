// Draw a page's film. node play.cjs look <page> out.png t1 t2 ... | node play.cjs <page> <out.mp4> <seconds> <fps> [workers]
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const seek = t => { const k = Object.keys(window.__timelines)[0]; window.__timelines[k].time(t); return window.__after ? window.__after() : 0; };
async function tab(page) {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), g = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  g.on('pageerror', e => console.log('PAGE ERROR', e.message)); g.on('requestfailed', r => console.log('MISSING', r.url()));
  await g.goto('file://' + path.resolve(page)); await g.evaluate(() => document.fonts.ready.then(() => 0)); await g.waitForTimeout(800); return [b, g];
}
const run = (cmd, args) => { const p = spawn(cmd, args, { stdio: ['pipe', 'inherit', 'inherit'] }); return [p, new Promise(r => p.on('close', r))]; };
(async () => {
  const a = process.argv.slice(2);
  if (a[0] == 'look') {
    const [b, g] = await tab(a[1]), dir = fs.mkdtempSync('/tmp/claude-0/s/680464811287/scratchpad/lab/l-');
    console.log(await g.evaluate(() => { try { return JSON.stringify([typeof WARN == 'undefined' ? '' : WARN, typeof DUR == 'undefined' ? '' : DUR]) } catch (e) { return String(e) } }));
    let k = 0; for (const t of a.slice(3)) { await g.evaluate(seek, +t); await g.screenshot({ path: `${dir}/${String(k++).padStart(2, '0')}.png` }); }
    await b.close(); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%02d.png`, '-vf', `scale=324:-1,tile=6x${Math.ceil(k / 6)}`, '-frames:v', '1', a[2]]); fs.rmSync(dir, { recursive: true });
  } else {
    const [page, out, secs, fps, w = 4] = [a[0], a[1], +a[2], +a[3], +(a[4] || 4)], n = Math.round(secs * fps), parts = [];
    await Promise.all([...Array(w)].map(async (_, k) => {
      const [b, g] = await tab(page), f = `${out}.${k}.mp4`; parts[k] = f;
      const [ff, done] = run('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '13', '-preset', 'medium', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f]);
      for (let i = Math.round(n * k / w); i < Math.round(n * (k + 1) / w); i++) { await g.evaluate(seek, i / fps + 1e-4); const s = await g.screenshot({ type: 'jpeg', quality: 98 }); if (!ff.stdin.write(s)) await new Promise(r => ff.stdin.once('drain', r)); }
      ff.stdin.end(); await done; await b.close();
    }));
    fs.writeFileSync(out + '.txt', parts.map(p => `file '${path.resolve(p)}'\n`).join('')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', out + '.txt', '-c', 'copy', out]);
    parts.concat(out + '.txt').forEach(p => fs.unlinkSync(p)); console.log('drawn', out, n);
  }
})();
