"""Rescue. Your car won't start. Has your bank account already paid for the rescue?

One object: a road with your car on it, a white dot. The accounts that include breakdown cover light up beside it one by one,
cheapest first. Then help comes down the road and pulls you out. Accounts and prices are read from unbundle's catalogue.
"""
import json

from act import *
from gu import *

BEAT = 60 / 118
GROUND, ROAD, INK_, SOFT_, HELP = "#0f1226", "#232849", "#ffffff", "#a6abca", "#7df0c4"
CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parents[1] / "data/catalogue.json")).read_text())
plan = {p["id"]: p for p in CAT["plans"]}
IDS = [("barclays-breakdown-cover-pack", "Barclays", "Breakdown Pack"), ("chase-protect", "Chase", "Protect"), ("virgin-money-club-m", "Virgin Money", "Club M"),
       ("santander-edge-explorer", "Santander", "Edge Explorer"), ("barclays-travel-pack", "Barclays", "Travel Pack"), ("nationwide-flexplus", "Nationwide", "FlexPlus"),
       ("monzo-max", "Monzo", "Max"), ("natwest-reward-platinum", "NatWest", "Reward Platinum"), ("rbs-reward-platinum", "RBS", "Reward Platinum")]
covered = {e["from"] for e in CAT["edges"] if e["to"] == "breakdown-cover" and e["kind"] == "included"}
assert all(i in covered for i, *_ in IDS), [i for i, *_ in IDS if i not in covered]
COST = [plan[i]["priceMonthly"] for i, *_ in IDS]
assert COST == sorted(COST)
ASKS, LIST = 4.5 * BEAT, 8 * BEAT
LIT = [LIST + k * 1.25 * BEAT for k in range(9)]
YOURS = LIT[-1] + 2 * BEAT
HOOK, PULL, END = YOURS + 3 * BEAT, YOURS + 4 * BEAT, YOURS + 6 * BEAT
LENGTH = END + 5.5 * BEAT
X, CAR, TOP, PITCH, WIDE = 545, 1360, 440, 96, 150
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)


def car(t):
    """It tries twice, shudders and stops. Later it's pulled away up the road."""
    jerk = 0
    for s in (.35, 1.25):
        u = t - s
        if 0 < u < .6:
            jerk += 26 * math.sin(math.pi * u / .6) + 5 * math.sin(u * 95) * (1 - u / .6)
    return CAR - jerk - 1500 * part(t, PULL, END + .15) ** 2


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .2, END + .15))
    if a > 0:
        c.drawRect(sk.Rect.MakeLTRB(X - WIDE / 2, 0, X + WIDE / 2, H), sk.Paint(Shader=sk.GradientShader.MakeLinear([sk.Point(0, 380), sk.Point(0, 1500)], [argb(ROAD, 0), argb(ROAD, a), argb(ROAD, a), argb(ROAD, 0)], [0, .16, .95, 1])))
        for y in range(470, 1480, 92):
            c.drawRect(sk.Rect.MakeXYWH(X - 4, y, 8, 44), paint("#3c4374", a * min(1, max(0, (y - 430) / 120))))
        y0 = car(t)
        for k, (pid, bank, name) in enumerate(IDS):
            y = 1244 - k * PITCH
            left = k % 2 == 0
            u = spring(t - LIT[k], 20, .7) if t > LIT[k] else 0
            v = smooth(part(t, LIT[k], LIT[k] + .15))
            sx = X + (-1 if left else 1) * (WIDE / 2 + 24)
            idle = smooth(part(t, ASKS, ASKS + .5))
            c.drawCircle(sx, y, 8 + 7 * u, paint(mix("#3c4374", HELP, v), a * idle))
            if v:
                al = 1 if left else 0
                tx = sx + (-28 if left else 28)
                write(c, X8, f"{bank} {name}" if len(bank + name) < 17 else bank, 40, tx, y - 2, INK_, a * v, align=al)
                price = f"£{COST[k] / 100:.2f}"
                write(c, X7, (price if len(bank + name) < 17 else f"{name}, {price}"), 31, tx, y + 36, SOFT_, a * v, align=al)
        # hazard lights, on the beat, until help is there
        on = 1 if t < 1.7 else (1 + math.cos((t / BEAT) * math.pi)) / 2
        blink = (1 - on) if t > 1.9 else 0
        if t < HOOK:
            c.drawCircle(X, y0, 44 + 26 * blink, sk.Paint(AntiAlias=True, Color=argb(INK_, a * .5 * blink), Style=sk.Paint.kStroke_Style, StrokeWidth=5))
        beam = sk.Path()
        beam.addPoly([sk.Point(X - 14, y0 - 30), sk.Point(X + 14, y0 - 30), sk.Point(X + 62, y0 - 250), sk.Point(X - 62, y0 - 250)], True)
        lit = max(.0, 1 - part(t, 1.3, 2.0)) * (.75 + .25 * math.sin(t * 60) * (t > .3)) if t < HOOK else 1
        c.drawPath(beam, sk.Paint(AntiAlias=True, Shader=sk.GradientShader.MakeLinear([sk.Point(0, y0 - 30), sk.Point(0, y0 - 250)], [argb(INK_, .38 * lit * a), argb(INK_, 0)])))
        # help
        if t > YOURS:
            h = lerp(300, CAR - 190, out(part(t, YOURS, HOOK), 3)) if t < PULL else y0 - 190
            if t > HOOK - .1:
                rope = smooth(part(t, HOOK - .1, HOOK + .15))
                c.drawLine(X, h, X, lerp(h, y0, rope), sk.Paint(AntiAlias=True, Color=argb(HELP, a), StrokeWidth=9))
            c.drawCircle(X, h, 34, paint(HELP, a))
        c.drawCircle(X, y0, 34, paint(INK_, a))
    say(c, X8, "Your car won’t start.", 66, 250, t, -1, ASKS - .1, colour=INK_)
    say(c, X8, "Did your bank already", 62, 232, t, ASKS, YOURS - .1, colour=INK_)
    say(c, X8, "pay for the rescue?", 62, 312, t, ASKS + .15, YOURS - .1, colour=INK_)
    say(c, X8, "If one is yours, use it.", 66, 250, t, YOURS, END - .1, colour=INK_)
    say(c, X7, "Breakdown cover included. Price a month for the account or pack.", 31, 1506, t, LIST - .2, END - .1, colour=SOFT_)
    say(c, X7, "What’s covered varies. Checked December 2026.", 31, 1550, t, LIST - .1, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, X, -40, 34, ADDRESS, 8, INK_, INK_)
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if PULL < t < END + .6 or YOURS < t < HOOK else 2


if __name__ == "__main__":
    ev = [(.35, "thud", .3), (1.25, "thud", .24)] + [(LIT[k], "ping", .28, k) for k in range(9)] + [(YOURS, "air", .4), (HOOK, "thud", .45), (PULL, "air", .5), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print("length", round(LENGTH, 2), COST)
    main("rescue", scene, LENGTH, samples, "" if looking else score("rescue", "115.mp3", .0298 + 34 * 4 * BEAT, LENGTH, ev), 0)
