"""Half. The price of Amazon Prime as an age slides down from 32: the same, the same, then half from 24 to 18.

One rule: blue is the half price, wherever it shows.
Prices: unbundle's catalogue, from aboutamazon.co.uk, checked 26 December 2026. The Railcard: santander.co.uk, 16 December 2026.
"""
import json
from gu import *

CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parent / "mix/cat.json")).read_text())
P = {p["id"]: p for p in CAT["plans"]}
FULL, HALF = P["amazon-prime"]["priceMonthly"], P["amazon-prime-young-adult"]["priceMonthly"]
YEAR = (FULL - HALF) * 12
assert (FULL, HALF, YEAR) == (899, 449, 5400) and any(e["from"] == "santander-edge-student" and e["to"] == "railcard" for e in CAT["edges"])
BEAT = 60 / 109
BAR = 4 * BEAT
LENGTH = 8 * BAR
CUT, SLIDE, SUM, STUDY, RAIL, END = 2.25 * BAR, 3 * BAR, 3.75 * BAR, 5 * BAR, 5.9 * BAR, 7 * BAR - .1
STEP = 200
page = Page()
STOPS = [(0, 32), (.5 * BAR, 32), (.5 * BAR + .22, 31), (.75 * BAR, 31), (.75 * BAR + .22, 30), (BAR, 30), (BAR + .2, 29), (1.25 * BAR, 29), (1.25 * BAR + .2, 28), (1.5 * BAR, 28), (1.5 * BAR + .2, 27), (1.75 * BAR, 27), (1.75 * BAR + .2, 26),
         (2 * BAR, 26), (2 * BAR + .2, 25), (CUT - .05, 25), (CUT + .15, 24), (SLIDE, 24), (SUM - .1, 18), (SUM + .9 * BAR, 18), (STUDY, 21)]


def ticket(c, price, col, ink, a=1.0, side=None):
    """The price card. side cuts it: only its left or its right half."""
    c.save()
    if side is not None:
        zig = sk.Path()
        s = -1 if side == 0 else 1
        zig.moveTo(s * 700, -400)
        zig.lineTo(0, -400)
        for q in range(17):
            zig.lineTo(16 if q % 2 else -16, -400 + q * 50)
        zig.lineTo(s * 700, 400)
        zig.close()
        c.clipPath(zig, doAntiAlias=True)
    shadow(c, -390, -190, 780, 380, 60, .18 * a, 30, 22)
    round_rect(c, -390, -190, 780, 380, 60, paint(col, a))
    write(c, X7, "Amazon Prime", 50, 0, -104, mix(col, ink, .75), a)
    write(c, X8, f"£{price / 100:.2f}", 190, 0, 10, ink, a, tracking=-.04)
    write(c, X7, "a month", 46, 0, 128, mix(col, ink, .75), a)
    c.restore()


def scene(t, i):
    c = page.clear(OWN)
    gone = smooth(part(t, END - .3, END + .05))
    out_ = 1 - gone
    age = keys(t, *STOPS)
    if t >= SLIDE and t < SUM - .1:
        age = lerp(24, 18, part(t, SLIDE, SUM - .1))
        n = math.floor(age)
        age = n + smooth(age - n)
    # the ages, on a rail
    y = 600 - 700 * gone
    if gone < 1:
        x18, x24 = 540 + (18 - age) * -STEP, 540 + (24 - age) * -STEP
        round_rect(c, x24 - 88, y - 96, x18 - x24 + 176, 192, 60, paint(BLUE, .16))
        for n in range(16, 38):
            x = 540 - (n - age) * STEP
            if -150 < x < 1230:
                near = max(0, 1 - abs(x - 540) / STEP)
                young = 18 <= n <= 24
                write(c, X8, str(n), lerp(74, 156, smooth(near)), x, y, mix("#8b93b8" if not young else "#6f84ff", BLUE if young else NAVY, near), 1)
        tri = sk.Path()

        tri.moveTo(540, y + 112)
        tri.lineTo(514, y + 146)
        tri.lineTo(566, y + 146)
        tri.close()
        c.drawPath(tri, paint(BLUE if age < 24.5 else NAVY))
    # the price
    cy = 1000 + 900 * gone
    if t < CUT + .75:
        u = max(0, t - CUT)
        pop = max(math.exp(-(t - a - .1) * 12) if t > a + .1 else 0 for a in (0, .5 * BAR, .75 * BAR, BAR, 1.25 * BAR, 1.5 * BAR, 1.75 * BAR, 2 * BAR)) * (t > .3)
        for side in ((None,) if u <= 0 else (0, 1)):
            c.save()
            s = 1 + .02 * pop
            d = 0 if side is None else (-1 if side == 0 else 1)
            c.translate(540 + d * (40 * out(u / .12) + 520 * u ** 2 * 3), cy + 1500 * u ** 2.2)
            c.rotate(d * (5 * out(u / .12) + 40 * u))
            c.scale(s, s)
            ticket(c, FULL, "#ffffff", NAVY, 1, side)
            c.restore()
    if t > CUT + .05 and gone < 1:
        s = spring(t - CUT - .08, 15, .66)
        up = smooth(part(t, STUDY - .1, STUDY + .4))
        c.save()
        c.translate(540, cy)
        year = part(t, SUM + BEAT, SUM + 3 * BEAT)
        s *= 1 + .03 * math.sin(math.pi * year) + .012 * math.sin(t * 3)
        c.scale(max(.01, s), max(.01, s))
        if t < SUM + .5 * BEAT or t >= STUDY:
            ticket(c, HALF, BLUE, "#ffffff")
        else:
            n = 1 + round(11 * smooth(year))
            shadow(c, -390, -190, 780, 380, 60, .18, 30, 22)
            round_rect(c, -390, -190, 780, 380, 60, paint(BLUE))
            write(c, X7, "You keep", 50, 0, -104, "#c9d0ff")
            write(c, X8, f"£{(FULL - HALF) * n / 100:.2f}".replace("54.00", "54"), 190, 0, 10, "#ffffff", tracking=-.04)
            write(c, X7, "a month" if n == 1 else "a year" if n == 12 else f"in {n} months", 46, 0, 128, "#c9d0ff")
        c.restore()
    if t > RAIL and gone < 1:
        u = spring(t - RAIL, 15, .76)
        c.save()
        c.translate(540 + (1 - u) * 1000, 1310 + 900 * gone)
        c.rotate((1 - u) * 8)
        shadow(c, -390, -84, 780, 168, 44, .16, 22, 14)
        round_rect(c, -390, -84, 780, 168, 44, paint(BANK))
        write(c, X8, "16-25 Railcard", 58, 0, -26, NAVY)
        write(c, X7, "with Santander Edge Student", 40, 0, 38, MUTED)
        c.restore()
    say(c, X8, "How old are you?", 66, 290, t, -1, 2 * BAR + .1, colour=NAVY)
    say(c, X7, "What Amazon Prime costs you", 44, 372, t, -1, 2 * BAR + .1, colour=MUTED)
    say(c, X8, "18 to 24? It’s half price", 64, 290, t, CUT + .12, SUM - .1, colour=BLUE)
    say(c, X7, "On its Young Adults membership", 44, 372, t, CUT + .5, SUM - .1, colour=MUTED)
    say(c, X8, "£54 a year", 66, 290, t, SUM + .05, STUDY - .1, colour=BLUE)
    say(c, X7, "if you’re still paying full price", 44, 372, t, SUM + .3, STUDY - .1, colour=MUTED)
    say(c, X8, "Student? Any age counts", 64, 290, t, STUDY + .05, RAIL - .1, colour=NAVY)
    say(c, X7, "In higher education", 44, 372, t, STUDY + .3, RAIL - .1, colour=MUTED)
    say(c, X8, "And your Railcard can be free", 62, 290, t, RAIL + .1, END - .2, colour=NAVY)
    say(c, X7, "For four years, with one student account", 44, 372, t, RAIL + .4, END - .2, colour=MUTED)
    if t >= END:
        end_unbundle(c, t, END)
    return page.frame()


def samples(t):
    return 4 if CUT - .1 < t < CUT + .9 or RAIL < t < RAIL + .5 or END - .3 < t < END + .1 else 3


if __name__ == "__main__":
    ev = [(a + .1, "tick", .35) for a in (.5 * BAR, .75 * BAR, BAR, 1.25 * BAR, 1.5 * BAR, 1.75 * BAR, 2 * BAR)] + [(CUT, "crack", .45), (CUT + .1, "ping", .4, 5)] + [(SLIDE + k * (SUM - .1 - SLIDE) / 6, "tick", .25) for k in range(6)] + [(SUM + BEAT + k * BEAT * 2 / 11, "tick", .2) for k in range(11)] + [(RAIL + .1, "ping", .3, 6), (END, "ping", .25, 7)]
    main("half", scene, LENGTH, samples, score("half", "729.mp3", .0548 + 20 * BAR, LENGTH, ev), 0)
