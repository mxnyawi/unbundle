"""Coins. How tall is a year of streaming? Five services paid for in pound coins, stacked one on another.

One object: a stack. One coin is one pound, drawn to scale: 23.43 mm across, 2.8 mm thick (The Royal Mint).
Prices are each service's own cheapest monthly plan, from unbundle's catalogue, times twelve.
"""
import json

from act import *
from gu import *

BEAT = 60 / 109
GROUND, INK_, SOFT_, COIN, EDGE_ = "#e7f1fd", "#12183a", "#56608a", "#2e4bff", "#1a2fc4"
CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parents[1] / "data/catalogue.json")).read_text())
perk = {p["id"]: p["directPriceMonthly"] for p in CAT["perks"]}
plan = {p["id"]: p["priceMonthly"] for p in CAT["plans"]}
SERVICES = [("Netflix with adverts", perk["netflix"]), ("Disney+ with ads", perk["disney-plus"]), ("NOW Entertainment", perk["now-entertainment"]),
            ("Amazon Prime", plan["amazon-prime"]), ("Apple TV", perk["apple-tv-plus"])]
YEAR = [m * 12 / 100 for _, m in SERVICES]
TOTAL = sum(YEAR)
assert abs(TOTAL - 503.40) < .001 and [m for _, m in SERVICES] == [799, 699, 799, 899, 999]
EDGES = np.concatenate([[0], np.cumsum(YEAR)])
N = int(TOTAL)
THICK, ACROSS = 2.8, 23.43                                   # millimetres
TALL = TOTAL * THICK
assert 1405 < TALL < 1412
BIG = 9.2                                                    # pixels a millimetre while it grows
COUNT = 3.5 * BEAT
STEPS = [COUNT + k * 3 * BEAT for k in range(6)]
WIDE, END = STEPS[5] + .5 * BEAT, STEPS[5] + 7 * BEAT
LENGTH = END + 5.5 * BEAT
FLOOR = 1400
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)
TINTS = [COIN, "#5b74ff", COIN, "#5b74ff", COIN]


def high(t):
    """How many pounds are in the stack."""
    if t < COUNT:
        return 12 * smooth(part(t, -.6, .4)) * 0 + 9 + 3 * part(t, 0, COUNT)
    v = float(np.interp(t, STEPS, [12] + list(EDGES[1:])))
    k = min(4, int(np.searchsorted(STEPS, t, side="right")) - 1) if t < STEPS[5] else 4
    a, b = (12 if k == 0 else EDGES[k]), EDGES[k + 1]
    return a + (b - a) * smooth(part(t, STEPS[k], STEPS[k + 1])) if t < STEPS[5] else TOTAL


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    n = high(t)
    if a > 0:
        out_ = smooth(part(t, WIDE, WIDE + 1.3))
        z = BIG * (0.62 / BIG) ** out_                      # a steady pull back, from close to the whole height
        top = n * THICK
        # while it grows the top stays at 780; then the floor comes up to its line
        yt = lerp(max(800, FLOOR - top * BIG), FLOOR - TALL * .62, out_)
        base = yt + top * z
        r = ACROSS / 2 * z
        cx = 540 if out_ == 0 else lerp(540, 420, out_)
        flat = r * .2
        lo = max(0, int((base - H - 60) / (THICK * z)))
        c.drawOval(sk.Rect.MakeLTRB(cx - r * 1.25, base - flat * .7, cx + r * 1.25, base + flat * 1.5), paint(mix(GROUND, INK_, .1), a))
        for k in range(5):
            s0, s1 = EDGES[k], min(EDGES[k + 1], n)
            if s1 <= s0:
                continue
            y0, y1 = base - s0 * THICK * z, base - s1 * THICK * z
            if y1 > H + 80 or y0 < -80:
                continue
            body = sk.Path()
            body.addRect(sk.Rect.MakeLTRB(cx - r, y1, cx + r, y0))
            body.addOval(sk.Rect.MakeLTRB(cx - r, y0 - flat, cx + r, y0 + flat))
            c.drawPath(body, paint(TINTS[k], a))
            c.drawOval(sk.Rect.MakeLTRB(cx - r, y1 - flat, cx + r, y1 + flat), paint(TINTS[k], a))
        line_a = a * (1 - smooth(part(out_, .15, .6)))
        if line_a > 0:                                      # the edge of every coin, near enough to count
            p = sk.Path()
            for q in range(max(0, lo), int(n) + 1):
                y = base - q * THICK * z
                if -40 < y < H + 40:
                    p.addArc(sk.Rect.MakeLTRB(cx - r, y - flat, cx + r, y + flat), 0, 180)
            c.drawPath(p, sk.Paint(AntiAlias=True, Color=argb(EDGE_, line_a), Style=sk.Paint.kStroke_Style, StrokeWidth=3.4))
        c.drawOval(sk.Rect.MakeLTRB(cx - r, yt - flat, cx + r, yt + flat), paint("#a9b8ff", a))
        c.drawOval(sk.Rect.MakeLTRB(cx - r * .8, yt - flat * .8, cx + r * .8, yt + flat * .8), sk.Paint(AntiAlias=True, Color=argb(COIN, a * (1 - out_)), Style=sk.Paint.kStroke_Style, StrokeWidth=3))
        if t < STEPS[5] - .1:                               # the next few are always on their way down
            for q in range(4):
                u = ((t * 5.2 + q / 4) % 1)
                y = yt - (1 - u * u) * 560
                c.save()
                c.translate(cx, y)
                c.rotate(18 * math.sin(q * 2.1 + int(t * 5.2 + q / 4)) * (1 - u))
                c.drawRect(sk.Rect.MakeLTRB(-r, -13, r, 13), paint(COIN, a * min(1, u * 5)))
                c.drawOval(sk.Rect.MakeLTRB(-r, -13 - flat, r, -13 + flat), paint("#a9b8ff", a * min(1, u * 5)))
                c.drawOval(sk.Rect.MakeLTRB(-r, 13 - flat, r, 13 + flat), paint(COIN, 0))
                c.restore()
        # the height, and each service beside its own part, once all of it is in view
        v = smooth(part(t, WIDE + .9, WIDE + 1.3)) * a
        if v > 0:
            for k, (name, m) in enumerate(SERVICES):
                ym = base - (EDGES[k] + EDGES[k + 1]) / 2 * THICK * z
                w = a * smooth(part(t, WIDE + .9 + k * .1, WIDE + 1.2 + k * .1))
                c.drawLine(cx + r + 14, base - EDGES[k] * THICK * z - 5, cx + r + 14, base - EDGES[k + 1] * THICK * z + 5, sk.Paint(AntiAlias=True, Color=argb(TINTS[k], w), StrokeWidth=5))
                write(c, X8, name, 38, cx + r + 40, ym - 2, INK_, w, align=0)
                write(c, X7, f"£{YEAR[k]:.2f} a year", 34, cx + r + 40, ym + 38, SOFT_, w, align=0)
            xl = cx - r - 60
            c.drawLine(xl, base, xl, yt, sk.Paint(AntiAlias=True, Color=argb(INK_, v), StrokeWidth=4))
            for y in (base, yt):
                c.drawLine(xl - 14, y, xl + 14, y, sk.Paint(AntiAlias=True, Color=argb(INK_, v), StrokeWidth=4))
            write(c, X8, "1.4 m", 58, xl - 34, (base + yt) / 2 + 18, INK_, v, align=1)
    if STEPS[0] - .2 < t < WIDE + 1:
        c.drawRect(sk.Rect.MakeWH(W, 520), sk.Paint(Shader=sk.GradientShader.MakeLinear([sk.Point(0, 0), sk.Point(0, 520)], [argb(GROUND), argb(GROUND), argb(GROUND, 0)], [0, .76, 1])))
    say(c, X8, "How tall is a year of streaming?", 62, 240, t, -1, STEPS[0] - .1, colour=INK_)
    say(c, X7, "One coin is £1.", 46, 322, t, -1, STEPS[0] - .1, colour=SOFT_)
    say(c, X7, "Cheapest monthly plan of each, times 12. Checked December 2026.", 31, 1540, t, -1, STEPS[0] - .1, colour=SOFT_)
    for k, (name, m) in enumerate(SERVICES):
        say(c, X8, name, 62, 232, t, STEPS[k], STEPS[k + 1] - .12 if k < 4 else WIDE - .1, colour=INK_)
    if STEPS[0] < t < WIDE:
        write(c, X8, f"£{int(n)}", 92, 540, 350, INK_, smooth(part(t, STEPS[0], STEPS[0] + .15)) * (1 - smooth(part(t, WIDE - .12, WIDE))))
    say(c, X8, "£503.40 a year.", 68, 240, t, WIDE + .1, END - .1, colour=INK_)
    say(c, X7, "Your phone or bank plan may include one.", 44, 322, t, WIDE + 1.6, END - .1, colour=SOFT_)
    say(c, X7, "Cheapest monthly plan of each, times 12. Checked December 2026.", 31, 1540, t, WIDE + 1.1, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, 420, FLOOR - TALL * .62, 9, ADDRESS, 8, "#ffffff", "#ffffff")
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if WIDE < t < WIDE + 1.3 or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(COUNT + .1 * k, "tick", .16) for k in range(int((STEPS[5] - COUNT) / .1))] + [(s, "ping", .28, k) for k, s in enumerate(STEPS[:5])] + [(STEPS[5], "thud", .5), (WIDE, "air", .45), (WIDE + 1.2, "thud", .3), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print("length", round(LENGTH, 2))
    main("coins", scene, LENGTH, samples, "" if looking else score("coins", "729.mp3", .0548 + 25 * 4 * BEAT, LENGTH, ev), 0)
