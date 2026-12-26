"""What the data films share: the canvas, the type, the clock, the renderer and the sound.

Drawing, lettering and mixing are Leonxlnx/cinetic's Studio scripts (MIT). Clone that repo and point CINETIC at its
skills/cinetic-studio/scripts folder; nothing of it is copied here. Fonts and music are read from beside this file.
"""
import math
import os
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORK, OUT = HERE / "work", HERE / "out"
sys.path.insert(0, os.environ.get("CINETIC", str(Path.home() / "cinetic/skills/cinetic-studio/scripts")))

import cv2                     # noqa: E402
import numpy as np             # noqa: E402
import skia as sk              # noqa: E402

import lettering as lt         # noqa: E402
import stage as st             # noqa: E402

cv2.setNumThreads(1)
W, H, FPS = 1080, 1920, 60


def rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else c


def argb(c, a=1.0):
    r, g, b = rgb(c)
    return sk.Color(int(r), int(g), int(b), int(round(255 * max(0, min(1, a)))))


def mix(a, b, u):
    u = max(0, min(1, u))
    return tuple(p + (q - p) * u for p, q in zip(rgb(a), rgb(b)))


def paint(c, a=1.0, **k):
    return sk.Paint(AntiAlias=True, Color=argb(c, a), **k)


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def lerp(a, b, u):
    return a + (b - a) * u


def smooth(x):
    x = clamp(x)
    return x * x * x * (x * (6 * x - 15) + 10)


def out(x, p=4):
    return 1 - (1 - clamp(x)) ** p


def part(t, a, b):
    return clamp((t - a) / (b - a))


def spring(x, w=22, z=.72):
    """0 to 1 from x = 0, going a little past and back."""
    if x <= 0:
        return 0.0
    d = w * math.sqrt(1 - z * z)
    return 1 - math.exp(-z * w * x) * (math.cos(d * x) + z * w / d * math.sin(d * x))


def keys(t, *points):
    if t <= points[0][0]:
        return points[0][1]
    for (t0, v0, *_), (t1, v1, *e) in zip(points, points[1:]):
        if t < t1:
            return v0 + (v1 - v0) * (e[0] if e else smooth)(part(t, t0, t1))
    return points[-1][1]


@lru_cache(maxsize=8192)
def words(font, text, size, x=W / 2, y=H / 2, align=.5, tracking=-.025, ink=True):
    return lt.shape(str(HERE / "fonts" / font), text, tracking=tracking).place(size, x, y, align=align, center_ink=ink)


def width(font, text, size, tracking=-.025):
    return lt.shape(str(HERE / "fonts" / font), text, tracking=tracking).width(size)


def write(c, font, text, size, x, y, colour, a=1.0, align=.5, tracking=-.025, ink=True):
    if a > 0:
        c.drawPath(words(font, text, size, x, y, align, tracking, ink).path, paint(colour, a))


@lru_cache(maxsize=1024)
def split(font, text, size, x, y, align, tracking):
    groups, last = [], None
    run = words(font, text, size, x, y, align, tracking, False)
    for g in run.clusters:
        word = run.text[:g.start].count(" ")
        if word != last:
            groups.append(sk.Path())
            last = word
        groups[-1].addPath(g.path)
    return groups


def say(c, font, text, size, y, t, on, off=None, x=W / 2, colour="#15161c", align=.5, wide=940):
    """One line. Its words arrive one after another, nearly in place, and all leave together."""
    if t < on or (off is not None and t >= off + .14):
        return
    size *= min(1, wide / width(font, text, size))
    gone = 0 if off is None else part(t, off, off + .14)
    for i, w in enumerate(split(font, text, size, x, y + size * .35, align, -.025)):
        a = out((t - on - i * .05) / .22, 3)
        if a <= 0:
            continue
        p = paint(colour, a * (1 - gone))
        blur = 7 * (1 - a) + 6 * gone
        if blur > .2:
            p.setMaskFilter(sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, blur))
        c.save()
        c.translate(0, 16 * (1 - a) - 10 * gone ** 2)
        c.drawPath(w, p)
        c.restore()


def round_rect(c, x, y, w, h, r, p):
    c.drawRoundRect(sk.Rect.MakeXYWH(x, y, w, h), r, r, p)


def shadow(c, x, y, w, h, r, a=.16, blur=22, dy=14):
    p = paint("#191c33", a)
    p.setMaskFilter(sk.MaskFilter.MakeBlur(sk.kNormal_BlurStyle, blur))
    round_rect(c, x, y + dy, w, h, r, p)


class Page:
    def __init__(self):
        self.a = np.zeros((H, W, 4), np.uint8)
        self.s = sk.Surface(self.a, colorType=sk.kRGBA_8888_ColorType)
        self.c = self.s.getCanvas()

    def clear(self, colour):
        self.c.clear(argb(colour))
        return self.c

    def frame(self):
        self.s.flushAndSubmit()
        return self.a[..., :3].copy()


def render(name, scene, length, samples, jobs=4, crf=15):
    total = round(length * FPS)
    parts = [WORK / f"{name}-{k}.mp4" for k in range(jobs)]
    pids = []
    for k, file in enumerate(parts):
        file.unlink(missing_ok=True)
        pid = os.fork()
        if not pid:
            try:
                st.render(scene, file, length, W, H, FPS, samples=samples, shutter=.45, crf=crf, start=total * k // jobs, stop=total * (k + 1) // jobs, threads=1)
                os._exit(0)
            except BaseException as e:          # noqa: BLE001 - a child must never carry on as the parent
                print(name, "part", k, repr(e), flush=True)
                os._exit(1)
        pids.append(pid)
    assert all(os.waitpid(p, 0)[1] == 0 for p in pids), "a part of the film failed"
    listing = WORK / f"{name}.txt"
    listing.write_text("".join(f"file '{p}'\n" for p in parts))
    silent = WORK / f"{name}-silent.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listing, "-c", "copy", silent], check=True)
    for p in (*parts, listing):
        p.unlink()
    return silent


def finish(name, length, track, start, fade=1.0):
    """The music under the picture. Sound goes out at 256 kbps: Buffer re-encodes a film whose sound is over about 320."""
    loud, final = WORK / f"{name}-loud.mp4", OUT / f"{name}.mp4"
    loud.unlink(missing_ok=True)
    st.finish(WORK / f"{name}-silent.mp4", loud, length, FPS, st.music_cut(HERE / track, [(0, start)], length, FPS), fade=fade, lufs=-14.3)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", loud, "-c:v", "copy", "-af", "afade=t=in:d=0.02,aresample=192000,alimiter=limit=0.76:attack=2:release=60:level=false,aresample=48000", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-movflags", "+faststart", final], check=True)
    loud.unlink()
    print(final, round(final.stat().st_size / 1e6, 1), "MB")


def bed(folder, names, length, n):
    """The game's music for a film longer than one of its pieces, which each die away after 13 seconds: one runs into the
    next. Returns ffmpeg's inputs and the filters that make [bed] of them, where n is the number of the first input."""
    args, chain, last, t, k = [], [], None, 0, 0
    while k == 0 or t < length:
        start, stop = 0 if k == 0 else 3.2, 12.6
        args += ["-i", str(folder / f"{names[k % len(names)].replace('.', '-')}.opus")]
        chain.append(f"[{n + k}:a]aresample=48000,atrim={start}:{stop},asetpts=PTS-STARTPTS[b{k}]")
        if last:
            chain.append(f"[{last}][b{k}]acrossfade=d=1.2:c1=tri:c2=tri[x{k}]")
        last, t, k = f"x{k}" if last else f"b{k}", t + stop - start - (1.2 if k else 0), k + 1
    return args, chain + [f"[{last}]atrim=0:{length}[bed]"]


def contact(scene, times, file, scale=.3, columns=6):
    small = []
    for t in times:
        im = cv2.resize(scene(t, round(t * FPS)), None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        cv2.putText(im, f"{t:.2f}", (6, im.shape[0] - 8), cv2.FONT_HERSHEY_SIMPLEX, .5, (128, 128, 128), 1, cv2.LINE_AA)
        small.append(im)
    while len(small) % columns:
        small.append(np.full_like(small[0], 255))
    cv2.imwrite(str(file), cv2.cvtColor(np.vstack([np.hstack(small[i:i + columns]) for i in range(0, len(small), columns)]), cv2.COLOR_RGB2BGR))


def main(name, scene, length, samples, track, start, fade=1.0):
    if len(sys.argv) > 1 and sys.argv[1] == "sound":
        finish(name, length, track, start, fade)
    elif len(sys.argv) > 1 and sys.argv[1] == "look":
        contact(scene, [float(x) for x in sys.argv[3:]], sys.argv[2])
    else:
        render(name, scene, length, samples)
        finish(name, length, track, start, fade)
