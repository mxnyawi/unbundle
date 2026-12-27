"""Extras. You are the white thread among everything UK plans include. Five plans: for each one you have, its extras come out
of the crowd, say their name and join you. At the end your bundle opens like a tree, and asks if you're paying twice.

Every extra is read from unbundle's catalogue and must be marked "included" there, so trials and pick-one offers can't get in.
Each was read again on its company's own page on 27 December 2026. No logos, no brand colours, no prices.
"""
import json
import os
from act import *
from gu import *

BEAT = 60 / 118
GROUND, FIELD, INK, SOFT, ACCENT = "#0d1433", "#35458c", "#ffffff", "#a9b3d9", "#7ea2ff"
CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parents[1] / "data/catalogue.json")).read_text())
PLANS = [("amazon-prime", "Got Amazon Prime?", "Deliveroo Plus is the Silver plan, for at least a year.", 5, 7, 12, {}),
         ("nationwide-flexplus", "Got Nationwide FlexPlus?", "Limits and excesses apply to the insurance.", 12.5, 14, 18, {}),
         ("barclays-blue-rewards", "Got Barclays Blue Rewards?", "You need £800 a month paid in. Turn it on in the app.", 18.5, 19.75, 22.5, {}),
         ("xbox-game-pass-ultimate", "Got Xbox Game Pass Ultimate?", "Two game libraries in one plan.", 23, 24.25, 27, {}),
         ("sky-ultimate-tv", "Got Sky Ultimate TV?", "Netflix, Disney+ and HBO Max are the plans with ads.", 27.5, 28.75, 33, {})]
SHORT = {"Amazon Music Prime": "Amazon Music"}
perk = {p["id"]: p["name"] for p in CAT["perks"]}
MINE = []                                                    # (plan, name)
for k, (plan, *_) in enumerate(PLANS):
    got = [perk[e["to"]] for e in CAT["edges"] if e["from"] == plan and e["to"] in perk]
    assert got and all(e["kind"] == "included" for e in CAT["edges"] if e["from"] == plan and e["to"] in perk)
    MINE += [(k, SHORT.get(n, n)) for n in got]
M = len(MINE)
assert M == 15, MINE
COUNT = np.cumsum([sum(1 for k, _ in MINE if k == j) for j in range(5)])
ON, SAY, OFF = ([p[j] * BEAT for p in PLANS] for j in (3, 4, 5))
TREE, TWICE, END, LENGTH = 33.5 * BEAT, 37 * BEAT, 41 * BEAT, 46.5 * BEAT
V, HEAD = 330, 600
CROWD = len(CAT["edges"]) - M
rng = np.random.default_rng(8)
side = np.where(np.arange(CROWD) % 2, 1, -1)
AT = side * (85 + 640 * ((np.arange(CROWD) // 2 + rng.uniform(.1, .9, CROWD)) / (CROWD / 2)))
AMP, PH, LOW = rng.uniform(6, 20, CROWD), rng.uniform(0, 6.3, CROWD), 40 + rng.uniform(0, 1, CROWD) ** 1.4 * 210
ROW, SIDE, SLOT, FROM = [], [], [], []
for j, (k, _) in enumerate(MINE):
    n = sum(1 for q, _ in MINE[:j] if q == k)
    SIDE.append(-1 if n % 2 == 0 else 1)
    ROW.append(95 + 118 * n)
    SLOT.append((-1 if j % 2 == 0 else 1) * (24 + 13 * (j // 2)))
    FROM.append(SIDE[-1] * rng.uniform(330, 520))
# where each one ends up when the bundle opens: the outermost thread on each side leaves lowest
LAST = {}
for s in (-1, 1):
    js = sorted([j for j in range(M) if np.sign(SLOT[j]) == s], key=lambda j: abs(SLOT[j]))
    for n, j in enumerate(js):
        LAST[j] = 84 + 88 * n + (44 if s > 0 else 0)
page = Page()


def dots(c, xy, d, colour, a=1.0):
    if a > 0:
        c.drawPoints(sk.Canvas.kPoints_PointMode, [sk.Point(float(x), float(y)) for x, y in xy], paint(colour, a, StrokeWidth=float(d), StrokeCap=sk.Paint.kRound_Cap))


def ease(u):
    u = np.clip(u, 0, 1)
    return u * u * u * (u * (6 * u - 15) + 10)


def curve(xs, ys):
    p = sk.Path()
    p.addPoly([sk.Point(a, b) for a, b in zip(np.asarray(xs).tolist(), np.asarray(ys).tolist())], False)
    return p


def stroke(colour, a, w):
    return sk.Paint(AntiAlias=True, Color=argb(colour, a), Style=sk.Paint.kStroke_Style, StrokeWidth=w, StrokeJoin=sk.Paint.kRound_Join, StrokeCap=sk.Paint.kRound_Cap)


def sway(tau):
    return 16 * np.sin(np.asarray(tau) * 1.5) * (1 - ease((np.asarray(tau) - TREE + .6) / .9))


def came(j):
    k = MINE[j][0]
    n = sum(1 for q, _ in MINE[:j] if q == k)
    return SAY[k] + .12 + n * BEAT / 2


def lane(j, tau):
    """x of one of your extras at the moments tau: in the crowd, then out beside you with its name, then in the bundle."""
    a, b = came(j), OFF[MINE[j][0]] - .25 + .04 * j % .2
    x = FROM[j] + 12 * np.sin(tau * 2 + j)
    x = x + (SIDE[j] * 150 + sway(tau) - x) * ease((tau - a) / .55)
    return x + (SLOT[j] + sway(tau) - x) * ease((tau - b) / .6)


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    grow = float(np.clip(1 - t * 1.4, 0, 1)) ** 2
    if a > 0:
        T = np.linspace(t - (H - HEAD) / V - .2, t, 90)
        clear = smooth(part(t, TREE - .2, TREE + .7))         # the crowd draws back for the tree
        p, heads = sk.Path(), []
        for n in range(CROWD):
            xs = 540 + AT[n] * (1 + .9 * clear) + AMP[n] * np.sin(T * 1.7 + PH[n])
            ys = HEAD + LOW[n] + (t - T) * V + grow * (200 + 3 * LOW[n])
            p.addPoly([sk.Point(x, y) for x, y in zip(xs.tolist(), ys.tolist())], False)
            heads.append((xs[-1], ys[-1]))
        c.drawPath(p, stroke(FIELD, a, 3))
        dots(c, heads, 9, mix(FIELD, INK, .2), a)
        shade = sk.Paint(Shader=sk.GradientShader.MakeLinear([sk.Point(0, 1360), sk.Point(0, 1470)], [argb(GROUND, 0), argb(GROUND, 1)]))
        open_ = smooth(part(t, TREE, TREE + .9))
        tags = []
        for j, (k, name) in enumerate(MINE):
            at, off = came(j), OFF[k] - .25 + .04 * j % .2
            here = ease((t - at) / .5) * (1 - ease((t - off) / .5))
            y0 = lerp(HEAD + 120 + 60 * (j % 3), HEAD + ROW[j], ease((t - at) / .5))
            y0 = lerp(y0, HEAD + 26 + 5 * (j % 4), ease((t - off) / .5))
            y0 = lerp(y0, HEAD + LAST[j], open_) + grow * 400
            xs = 540 + lane(j, T)
            ys = y0 + (t - T) * V
            sx = float(np.sign(SLOT[j]))
            xs = xs + (540 + sx * 150 - xs) * (1 - ease((ys - y0) / 130)) * open_
            mine = ease((t - at) / .3)
            c.drawPath(curve(xs, ys), stroke(GROUND, a * mine, 11))
            c.drawPath(curve(xs, ys), stroke(mix(FIELD, ACCENT, mine), a, 3 + 2 * mine))
            r = 9 + 6 * mine * max(here, open_)
            c.drawCircle(xs[-1], y0, r, paint(mix(FIELD, ACCENT, mine), a))
            show = max(smooth((here - .6) / .4) if t > at else 0, smooth(part(t, TREE + .35 + LAST[j] / 1500, TREE + .6 + LAST[j] / 1500)))
            tags.append((name, xs[-1], y0, SIDE[j] if open_ == 0 else sx, show, open_))
        xs = 540 + sway(T)
        c.drawPath(curve(xs, HEAD + (t - T) * V), stroke(GROUND, a, 19))
        c.drawPath(curve(xs, HEAD + (t - T) * V), stroke(INK, a, 8))
        c.drawCircle(xs[-1], HEAD, 25, paint(GROUND, a))
        c.drawCircle(xs[-1], HEAD, 19, paint(INK, a))
        for name, x, y, s, show, o in tags:                   # each name on a patch of clear ground beside its dot
            if show > .01:
                w = width(X7, name, 42)
                left = x + 34 if s > 0 else x - 34 - w
                round_rect(c, left - 14, y - 31, w + 28, 62, 31, paint(GROUND, a * show * (1 - .6 * o)))
                write(c, X7, name, 42, x + 34 * s, y, INK, a * show, align=0 if s > 0 else 1)
        c.drawRect(sk.Rect.MakeLTRB(0, 1360, W, H), shade)
        say(c, X8, "You", 48, HEAD - 74, t, .3, ON[0] - .1, colour=INK)
        for s in SAY:
            if s - .1 < t < s + 1.3:
                say(c, X8, "Yes", 56, HEAD - 76, t, s - .05, s + 1.0, x=xs[-1], colour=INK)
    say(c, X8, "What do your plans already include?", 58, 262, t, -1, ON[0] - .06, colour=INK)
    for k, (_, ask, fine, *_) in enumerate(PLANS):
        off = ON[k + 1] - .06 if k < 4 else TREE - .06
        say(c, X8, ask, 60, 250, t, ON[k], off, colour=INK)
        say(c, X7, fine, 34, 1524, t, SAY[k] + .1, off, colour=SOFT)
        n = int(COUNT[k])
        if SAY[k] + .4 < t < off:
            write(c, X8, f"{n} extras", 54, 540, 340, ACCENT, smooth(part(t, SAY[k] + .4, SAY[k] + .55)) * (1 - smooth(part(t, off - .12, off))))
    say(c, X8, "15 extras. How many are yours?", 60, 262, t, TREE + .05, TWICE - .06, colour=INK)
    say(c, X8, "Are you paying for any twice?", 60, 262, t, TWICE, END - .1, colour=INK)
    say(c, X7, "One thread is one extra that comes with a UK plan.", 34, 1524, t, .6, ON[0] + .6, colour=SOFT)
    say(c, X7, "Included in the five plans named. Checked 27 December 2026.", 34, 1524, t, TREE + .1, END - .1, colour=SOFT)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, 540, HEAD, 19, ADDRESS, 8, INK, INK)
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT)
    return page.frame()


ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)


def samples(t):
    return 3 if any(s < t < s + 1.6 for s in SAY) or TREE < t < TREE + 1 or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(s, "air", .3) for s in SAY] + [(came(j) + .3, "ping", .26, 2 + j % 8) for j in range(M)] + [(o, "thud", .35) for o in OFF[:4]]
    ev += [(TREE + .1, "air", .45), (TREE + .7, "thud", .5), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    main("extras", scene, LENGTH, samples, "" if looking else score("extras", "115.mp3", .0298 + 18 * 4 * BEAT, LENGTH, ev), 0)
