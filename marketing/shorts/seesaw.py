"""Seesaw. Which comes with more UK plans, Netflix or travel insurance? One disc is one plan, and the heavier side goes down.

One object: a plank with sixteen discs on one end and thirteen on the other. Then the sixteen roll off and sort themselves by whose
plan they are, so that people can look for their own bank.
Data: unbundle's data/catalogue.json, every link to netflix or travel-insurance, checked 8 December 2026. Three of the thirteen are
plans where Netflix is one of the things you can pick. The order the discs drop in is made up.
"""
import json

from act import *
from gu import *

BEAT = .5
GROUND, INK_, SOFT_, HOT, COLD = "#eaf1ff", "#141c3d", "#516077", BLUE, "#9fb0d6"
CAT = json.loads(Path(os.environ.get("CATALOGUE", "/home/user/unbundle/data/catalogue.json")).read_text())
PLAN, FIRM = {p["id"]: p for p in CAT["plans"]}, {p["id"]: p["name"] for p in CAT["providers"]}
own = {k: [PLAN[e["from"]] for e in CAT["edges"] if e["to"] == k and e["kind"] in ("included", "pickOne")] for k in ("netflix", "travel-insurance")}
LEFT, RIGHT = len(own["netflix"]), len(own["travel-insurance"])
assert (LEFT, RIGHT) == (13, 16) and len(own["netflix"]) == len({p["id"] for p in own["netflix"]})
assert all(e["checkedAt"] == "2026-12-08" for e in CAT["edges"] if e["to"] in own)
PLANS = len(CAT["plans"])
SHORT = {"HSBC UK": "HSBC", "Chase UK": "Chase"}
who = {}
for p in own["travel-insurance"]:
    who.setdefault(SHORT.get(FIRM[p["providerId"]], FIRM[p["providerId"]]), []).append(p)
ROWS = sorted(who, key=lambda k: (-len(who[k]), k))
assert len(ROWS) == 11
print(PLANS, "plans", {k: len(who[k]) for k in ROWS})
DROP, TELL, SORT, END = (k * BEAT for k in (5.5, 20, 24, 33))
LENGTH = END + 5.5 * BEAT
# n for Netflix, t for travel insurance: Netflix is ahead for most of it
ORDER = "ntnnntnntnnttnntttnttnttntttt"
ORDER = "".join(ORDER[:29])
assert ORDER.count("n") == LEFT and ORDER.count("t") == RIGHT, (ORDER.count("n"), ORDER.count("t"))
WHEN = DROP + (TELL - .8 - DROP) * np.linspace(0, 1, 29) ** .88
R, PIV, ARM = 37, (540, 1130), 292
FALL = .36
SEAT, seen = [], {"n": 0, "t": 0}
for ch in ORDER:
    n = seen[ch]
    seen[ch] += 1
    row, col = divmod(n, 4)
    SEAT.append(((-1 if ch == "n" else 1) * ARM + (col - 1.5) * 2 * R + (R if row % 2 and False else 0), -(row * 2 * R * .985 + R + 13)))
ts = np.arange(0, LENGTH + .1, 1 / 240)                       # the plank: pushed by the lead, held by a spring
ang, vel, TILT = 0.0, 0.0, []
for x in ts:
    lead = sum((1 if ch == "t" else -1) for ch, w in zip(ORDER, WHEN) if w <= x)
    goal = math.radians(3.1 * lead)
    vel += (60 * (goal - ang) - 7.5 * vel) / 240
    ang += vel / 240
    TILT.append(ang)
TILT = np.array(TILT)
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)
page = Page()
ROW_Y = lambda k: 452 + k * 86                                # noqa: E731


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    th = float(np.interp(t, ts, TILT))
    off = smooth(part(t, SORT - .1, SORT + .45))
    co, si = math.cos(th), math.sin(th)
    if a > 0:
        q = a * (1 - off)
        if q:
            c.save()
            c.translate(0, 260 * off)
            p = sk.Path()
            p.addPoly([sk.Point(PIV[0], PIV[1] + 4), sk.Point(PIV[0] - 92, PIV[1] + 168), sk.Point(PIV[0] + 92, PIV[1] + 168)], True)
            c.drawPath(p, sk.Paint(AntiAlias=True, Color=argb(INK_, q), StrokeWidth=26, Style=sk.Paint.kStrokeAndFill_Style, StrokeJoin=sk.Paint.kRound_Join))
            c.save()
            c.translate(*PIV)
            c.rotate(math.degrees(th))
            round_rect(c, -478, -13, 956, 26, 13, paint(INK_, q))
            c.restore()
            c.restore()
        big = smooth(part(t, DROP + .05, DROP + .5))
        n = {ch: sum(w <= t for o, w in zip(ORDER, WHEN) if o == ch) for ch in "nt"}
        told = smooth(part(t, TELL, TELL + .3))
        for ch, side, word in (("n", -1, ("Netflix",)), ("t", 1, ("Travel", "insurance"))):
            x = 540 + side * ARM
            y0 = lerp(870, 1400, big)
            for k, w_ in enumerate(word):
                write(c, X8, w_, lerp(78, 46, big), x, y0 + (k - lerp((len(word) - 1) / 2, .5, big)) * lerp(84, 50, big), INK_, q)
            if big:
                write(c, X8, str(n[ch]), 96, x, 1306, mix(INK_, HOT, told) if ch == "t" else mix(INK_, COLD, told), q * big)
        order_t = 0
        flat = [r for r in ROWS for _ in who[r]]
        for (sx, sy), ch, w in zip(SEAT, ORDER, WHEN):
            k = order_t if ch == "t" else 0
            order_t += ch == "t"
            if t < w - FALL:
                continue
            x, y = PIV[0] + sx * co - sy * si, PIV[1] + sx * si + sy * co
            if t < w:
                u = part(t, w - FALL, w)
                y = lerp(330, y, u * u)
            col = mix(INK_, HOT, told) if ch == "t" else mix(INK_, COLD, told)
            r, al = R - 2, a
            if ch == "n":
                al *= 1 - off
                y += 500 * smooth(part(t, SORT - .1, SORT + .5)) ** 2
            else:
                row = ROWS.index(flat[k])
                z = flat[:k].count(flat[k])
                u = smooth(part(t, SORT + .02 * k, SORT + .55 + .03 * k))
                x, y = lerp(x, 330 - z * 62, u), lerp(y, ROW_Y(row), u) - 60 * math.sin(math.pi * u)
                r = lerp(r, 25, u)
            c.drawCircle(x, y, r, paint(col, al))
        for k, r_ in enumerate(ROWS):
            say(c, X8, r_, 50, ROW_Y(k), t, SORT + .5 + .05 * k, END - .1, x=400, colour=INK_, align=0)
    say(c, X8, "Which comes with more UK plans?", 62, 232, t, -1, DROP - .1, colour=INK_)
    say(c, X7, "Pick one, then watch it tip.", 46, 310, t, .5, DROP - .1, colour=SOFT_)
    say(c, X8, "One disc is one plan", 54, 232, t, DROP + .1, TELL - .15, colour=INK_)
    say(c, X8, "Travel insurance.", 74, 236, t, TELL, SORT - .15, colour=HOT)
    say(c, X7, "Do you have it and not know?", 46, 316, t, TELL + .6, SORT - .15, colour=SOFT_)
    say(c, X8, "Is one of these your bank?", 60, 232, t, SORT + .1, END - .1, colour=INK_)
    say(c, X7, "One dot is one account or card that includes it.", 44, 310, t, SORT + .7, END - .1, colour=SOFT_)
    say(c, X7, f"Of the {PLANS} UK plans we list. Three let you pick Netflix as your extra.", 27, 1536, t, .5, END - .1, colour=SOFT_, wide=960)
    say(c, X7, "Checked 8 December 2026 on each company’s own site. Terms apply.", 27, 1576, t, .6, END - .1, colour=SOFT_, wide=960)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, 330, ROW_Y(5), 25, ADDRESS, 8, "#ffffff", mix(BLUE, "#ffffff", smooth(part(t, END + .3, END + .44))))
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 4 if DROP - .4 < t < TELL - .5 else 3 if SORT < t < SORT + 1.2 or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(float(w), "thud", .26) for w in WHEN] + [(TELL, "ping", .32, 4), (SORT, "air", .35)] + [(SORT + .55 + .05 * k, "tick", .22) for k in range(11)] + [(END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    main("seesaw", scene, LENGTH, samples, "" if looking else score("seesaw", "911.mp3", 28.0, LENGTH, ev), 0)
