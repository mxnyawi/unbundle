"""Shift. It's Monday, nine o'clock, and you work for Netflix until 9:38. When do you start working for yourself?

One object: a clock face. A slice is the time it takes to earn one month of a service, before tax, on the National Living
Wage for people of 21 and over: £12.71 an hour from April 2026 (gov.uk). Prices are each service's own cheapest monthly
plan, from unbundle's catalogue, checked in December 2026.
"""
from act import *
from gu import *

BEAT = 60 / 118
GROUND, INK_, SOFT_, FACE, TINTS = "#12204a", "#ffffff", "#a9b6de", "#1c2f66", ["#6f8bff", "#8fa6ff"]

import json                                                 # noqa: E402
CAT = json.loads(Path(os.environ.get("CATALOGUE", Path(__file__).resolve().parents[2] / "data/catalogue.json")).read_text())
perk = {p["id"]: p["directPriceMonthly"] for p in CAT["perks"]}
plan = {p["id"]: p["priceMonthly"] for p in CAT["plans"]}
WAGE = 1271
JOBS = [("Netflix", perk["netflix"]), ("Disney+", perk["disney-plus"]), ("NOW", perk["now-entertainment"]), ("Amazon Prime", plan["amazon-prime"]), ("Apple TV", perk["apple-tv-plus"]), ("Apple Music", perk["apple-music"])]
assert [m for _, m in JOBS] == [799, 699, 799, 899, 999, 1199]
MINS = [m / WAGE * 60 for _, m in JOBS]
EDGE_ = np.concatenate([[0], np.cumsum(MINS)])
TOTAL = EDGE_[-1]
assert 254 < TOTAL < 255                                     # about 4 hours 15 minutes: until 1:15 in the afternoon
GO = 4 * BEAT
STEP = 3.5 * BEAT
ON = [GO + k * STEP for k in range(7)]
FREE, OFFER, END = ON[6] + .5 * BEAT, ON[6] + 6 * BEAT, ON[6] + 11 * BEAT
LENGTH = END + 5.5 * BEAT
CX, CY, R = 540, 900, 372
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)


def minute(t):
    """Minutes after nine."""
    if t < GO:
        return 0
    k = min(5, int((t - GO) / STEP))
    return EDGE_[k] + MINS[k] * smooth(part(t, ON[k], ON[k] + STEP * .62)) if t < ON[6] else TOTAL


def clock(m):
    h, q = divmod(int(m + .5) + 9 * 60, 60)
    return f"{(h - 1) % 12 + 1}:{q:02d}"


def wedge(c, m0, m1, colour, a, r=R - 14):
    """A slice of the hour hand's way round, where 12 hours is the whole face."""
    d0, d1 = (270 + m0 / 2) - 90, (270 + m1 / 2) - 90
    p = sk.Path()
    p.moveTo(CX, CY)
    p.arcTo(sk.Rect.MakeLTRB(CX - r, CY - r, CX + r, CY + r), d0, d1 - d0, False)
    p.close()
    c.drawPath(p, paint(colour, a))


def hand(c, deg, long, w, a, back=0):
    q = math.radians(deg - 90)
    c.drawLine(CX - back * math.cos(q), CY - back * math.sin(q), CX + long * math.cos(q), CY + long * math.sin(q),
               sk.Paint(AntiAlias=True, Color=argb(INK_, a), StrokeWidth=w, StrokeCap=sk.Paint.kRound_Cap))


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    m = minute(t)
    if a > 0:
        c.drawCircle(CX, CY, R, paint(FACE, a))
        for k in range(6):
            if m > EDGE_[k]:
                wedge(c, EDGE_[k], min(m, EDGE_[k + 1]), TINTS[k % 2], a)
        for k in range(6):
            if m >= EDGE_[k + 1] - .01 and k < 5:
                q = math.radians(180 + EDGE_[k + 1] / 2)
                c.drawLine(CX, CY, CX + (R - 12) * math.cos(q), CY + (R - 12) * math.sin(q), sk.Paint(AntiAlias=True, Color=argb(GROUND, a), StrokeWidth=5))
        for h in range(12):
            q = math.radians(h * 30 - 90)
            c.drawLine(CX + (R - 34) * math.cos(q), CY + (R - 34) * math.sin(q), CX + (R - 14) * math.cos(q), CY + (R - 14) * math.sin(q), sk.Paint(AntiAlias=True, Color=argb(INK_, a * .5), StrokeWidth=5, StrokeCap=sk.Paint.kRound_Cap))
        for h in (12, 3, 6, 9):
            q = math.radians(h * 30 - 90)
            write(c, X8, str(h), 52, CX + (R - 78) * math.cos(q), CY + (R - 78) * math.sin(q), INK_, a)
        idle = .9 * math.sin(t * 5) * math.exp(-max(0, t - GO)) if t < GO else 0
        hand(c, 270 + m / 2, R * .52, 17, a, 34)
        hand(c, m * 6 + idle, R * .8, 10, a, 44)
        c.drawCircle(CX, CY, 17, paint(INK_, a))
        write(c, X8, clock(m), 112, CX, 1390, INK_, a)
    say(c, X8, "Monday, 9 o’clock. You start work.", 58, 232, t, -1, GO - .1, colour=INK_)
    say(c, X7, "When do you stop working for your apps?", 46, 310, t, .35, GO - .1, colour=SOFT_)
    for k, (name, p) in enumerate(JOBS):
        off = ON[k + 1] - .12 if k < 5 else FREE - .1
        say(c, X8, name, 66, 228, t, ON[k], off, colour=INK_)
        if ON[k] < t < off + .14:
            write(c, X7, f"£{p / 100:.2f} is {round(MINS[k])} minutes", 46, 540, 310, SOFT_, smooth(part(t, ON[k] + .1, ON[k] + .3)) * (1 - part(t, off, off + .12)))
    say(c, X8, "Now you work for you.", 64, 232, t, FREE, OFFER - .1, colour=INK_)
    say(c, X7, "Every month, the first 4 hours 15 minutes.", 44, 310, t, FREE + .5, OFFER - .1, colour=SOFT_)
    say(c, X8, "Is one already in a plan you have?", 56, 232, t, OFFER, END - .1, colour=INK_)
    say(c, X7, "Some phone, TV and bank plans include one.", 44, 310, t, OFFER + .4, END - .1, colour=SOFT_)
    say(c, X7, "Before tax, at £12.71 an hour, the National Living Wage for ages 21 and over.", 27, 1536, t, .5, END - .1, colour=SOFT_)
    say(c, X7, "Cheapest monthly plan of each, some with adverts. Checked December 2026.", 27, 1576, t, .6, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, CX, CY, 17, ADDRESS, 8, "#ffffff", "#ffffff")
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if GO < t < ON[6] or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(k * BEAT, "tick", .3) for k in range(4)] + [(s, "air", .22) for s in ON[:6]] + [(s + STEP * .62, "ping", .3, k) for k, s in enumerate(ON[:6])] + [(FREE, "thud", .45), (OFFER, "ping", .3, 5), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print("length", round(LENGTH, 2), [round(x) for x in MINS], clock(TOTAL), [clock(e) for e in EDGE_])
    main("shift", scene, LENGTH, samples, "" if looking else score("shift", "115.mp3", .0298 + 50 * 4 * BEAT, LENGTH, ev), 0)
