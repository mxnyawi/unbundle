"""Leftover. 51 UK plans. Ask for one more thing each time: how many are left?

One object: 51 discs, one for each plan on unbundle.uk. Each thing you ask for drops the plans that don't include it, until one is left.
data/catalogue.json, "included" perks only: travel insurance 16, and phone insurance 12, and breakdown cover 9, and a weekly Greggs treat 1 (Monzo Max).
Checked 8 December 2026; Monzo Max read again on monzo.com on 30 December 2026.
"""
import json

from act import *
from gu import X7, X8, score

BEAT = 60 / 118
GROUND, INK, SOFT, HOT, GONE = "#dff3ec", "#16243f", "#54708a", "#2e4bff", "#b4d3cb"
CAT = json.loads(Path(os.environ.get("CATALOGUE", "../../data/catalogue.json")).read_text())
HAS = {}
for e in CAT["edges"]:
    if e["kind"] == "included": HAS.setdefault(e["from"], set()).add(e["to"])
WANT = [("travel insurance", "travel-insurance"), ("phone insurance", "phone-insurance"), ("breakdown cover", "breakdown-cover"), ("a treat from Greggs every week", "greggs-treat")]
LEFT = [[p["id"] for p in CAT["plans"]]]
for _, k in WANT: LEFT.append([p for p in LEFT[-1] if k in HAS.get(p, ())])
N = [len(x) for x in LEFT]; assert N == [51, 16, 12, 9, 1] and LEFT[-1] == ["monzo-max"], N
ASK = [k * BEAT for k in (5, 13, 20, 27)]
DROP = [x + 3 * BEAT for x in ASK]
NAME, END = DROP[3] + 2.2 * BEAT, 38 * BEAT
LENGTH = END + 5 * BEAT
CX, CY = 540, 900
rng = np.random.default_rng(3)
order = {p: k for k, p in enumerate(sorted(LEFT[0], key=lambda p: (-sum(p in L for L in LEFT), rng.random())))}


def seats(n):
    """n discs packed in rows, as large as the space lets them be."""
    if n == 1: return np.array([[CX, CY]]), 215.
    best = None
    for cols in range(2, 9):
        rows = math.ceil(n / cols); d = min(900 / cols, 800 / rows)
        if best is None or d > best[0]: best = (d, cols, rows)
    d, cols, rows = best; k = np.arange(n); r = k // cols; inrow = np.where(r < rows - 1, cols, n - cols * (rows - 1))
    return np.stack([CX + (k % cols - (inrow - 1) / 2) * d, CY + (r - (rows - 1) / 2) * d], 1), d * .42


def at(stage):
    xy, r = seats(N[stage]); own = sorted(LEFT[stage], key=lambda p: order[p]); return {p: xy[k] for k, p in enumerate(own)}, r


POS = [at(k) for k in range(5)]
page = Page()


def scene(t, i):
    c = page.clear(GROUND); a = 1 - smooth(part(t, END - .1, END + .3)); g_ = sum(t >= x for x in DROP)
    if a > 0:
        now, r1 = POS[g_]; was, r0 = POS[g_ - 1] if g_ else POS[0]; s = t - DROP[g_ - 1] if g_ else 9
        for p, (x0, y0) in was.items():
            j = order[p]
            if p in now:
                u = smooth(part(s, .55, 1.2)); x, y = lerp(x0, now[p][0], u), lerp(y0, now[p][1], u); r = lerp(r0, r1, u)
                pop = spring(t + .9 - j * .012, 17, .7) if t < 1.5 else 1
                y += 4 * math.sin(t * 4.4 + j)
                last = g_ == 4
                c.drawCircle(x, y, r * pop, paint(mix(INK, HOT, u if last else 0), a))
            elif g_:
                v = max(0, s - (j * 37 % 51) / 51 * .28); y = y0 + 2600 * v * v; x = x0 + ((j * 61 % 51) / 51 - .5) * 160 * v
                if y < 1500 + r0: c.drawCircle(x, y, r0 * (1 - .4 * part(v, .2, .8)), paint(GONE, a * (1 - smooth(part(y, 1300, 1480)))))
        n = N[g_] if s > .9 or not g_ else int(round(lerp(N[g_ - 1], N[g_], part(s, 0, .9))))
        if t < NAME:
            c.save(); c.translate(CX, 1424); write(c, X8, f"{n} left" if g_ else f"{n} UK plans", 92, 0, 0, HOT if g_ else INK, a); c.restore()
        else:
            q = smooth(part(t, NAME, NAME + .25)) * a
            write(c, X8, "Monzo", 92, CX, CY - 46, "#ffffff", q); write(c, X8, "Max", 92, CX, CY + 52, "#ffffff", q)
            write(c, X8, "£19 a month", 78, CX, 1230, INK, q); write(c, X7, "for ages 18 to 69", 44, CX, 1306, SOFT, q)
    say(c, X8, "Which UK plan has it all?", 74, 236, t, -1, ASK[0] - .12, colour=INK, wide=960)
    say(c, X7, "Keep asking for more. Guess how many are left.", 43, 316, t, -.6, ASK[0] - .12, colour=SOFT, wide=960)
    for k, (w, _) in enumerate(WANT):
        off = (ASK[k + 1] if k < 3 else NAME + .1) - .12
        say(c, X8, ("You want " if k == 0 else "And ") + w + ".", 74 if k < 3 else 62, 236, t, ASK[k], off, colour=INK, wide=970)
        say(c, X7, "How many are left?", 46, 316, t, ASK[k] + .5, DROP[k] - .1, colour=SOFT)
    say(c, X8, "One. And it’s a bank account.", 68, 236, t, NAME + .1, END - .1, colour=INK, wide=960)
    say(c, X7, "Which of the four do you pay for now?", 46, 316, t, NAME + .8, END - .1, colour=SOFT, wide=960)
    say(c, X7, "The 51 plans on unbundle.uk that include extras, 8 December 2026. Extras you pick", 27, 1532, t, .6, END - .1, colour=SOFT, wide=970)
    say(c, X7, "or only try for free aren’t counted. Not affiliated with any of these companies.", 27, 1570, t, .7, END - .1, colour=SOFT, wide=970)
    if t >= END:
        u = smooth(part(t, END, END + .45)); w_ = width(X8, "unbundle.uk", 96) + 140
        x0, y0 = POS[4][0]["monzo-max"]
        round_rect(c, x0 - lerp(215, w_ / 2, u), lerp(CY, 900, u) - lerp(215, 88, u), 2 * lerp(215, w_ / 2, u), 2 * lerp(215, 88, u), lerp(215, 88, u), paint(HOT))
        write(c, X8, "unbundle.uk", 96, 540, 900, "#ffffff", smooth(part(t, END + .3, END + .55)))
        say(c, X8, "See what your plans include", 60, 1072, t, END + .7, colour=INK, wide=960); say(c, X7, "Free. No sign-up. No bank linking.", 42, 1150, t, END + .92, colour=SOFT)
    return page.frame()


def samples(t):
    return 4 if any(x < t < x + 1.2 for x in DROP) or END < t < END + .5 else 2


if __name__ == "__main__":
    ev = [(x, "ping", .2, 1 + k) for k, x in enumerate(ASK)] + [(x, "air", .5) for x in DROP] + [(x + .45, "thud", .45) for x in DROP] + [(x + 1.0, "ping", .3, 4 + k) for k, x in enumerate(DROP)] + [(NAME, "ping", .3, 9), (END + .4, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    main("leftover", scene, LENGTH, samples, "" if looking else score("leftover", "115.mp3", .0298 + 42 * 4 * BEAT, LENGTH, ev), 0)
