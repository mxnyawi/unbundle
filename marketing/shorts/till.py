"""Till. Apple Music and Apple TV go through a checkout one by one, then Apple One goes through and has both inside.

One rule: the display only ever shows what has been scanned.
Prices: unbundle's catalogue, from apple.com/uk, checked 26 December 2026. All are for one person.
"""
import json
from gu import *

CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parent / "mix/cat.json")).read_text())
K = {k["id"]: k.get("directPriceMonthly") for k in CAT["perks"]}
MUSIC, TV = K["apple-music"], K["apple-tv-plus"]
ONE = next(p["priceMonthly"] for p in CAT["plans"] if p["id"] == "apple-one")
LESS = MUSIC + TV - ONE
print(MUSIC, TV, ONE, LESS, LESS * 12)
assert (MUSIC, TV, ONE, LESS * 12) == (1199, 999, 1895, 3636)
BEAT = 60 / 118
BAR = 4 * BEAT
LENGTH = 8.75 * BAR
B1, B2, NEXT, B3, OPEN, SUM, END = 1 * BAR, 2 * BAR, 3 * BAR, 4 * BAR, 4.75 * BAR, 6 * BAR, 7.4 * BAR
BELT, GROUND = 1240, OWN
RED = 300                                                    # where the light stands
page = Page()
STEEL, SCREEN, GLOW = "#ffffff", NAVY, "#a9ffd9"


def money(p):
    return f"£{p / 100:.2f}"


def box(c, x, w, h, name, price, col, lid=0.0, a=1.0):
    y = BELT - h
    shadow(c, x - w / 2, y, w, h, 34, .16 * a, 20, 12)
    round_rect(c, x - w / 2, y, w, h, 34, paint(col, a))
    write(c, X8, name, min(58, 58 * (w - 56) / width(X8, name, 58)), x, y + h / 2 - (22 if price else 0), NAVY, a)
    if price:
        write(c, X7, price, 42, x, y + h / 2 + 42, MUTED, a)


def rolled(t):
    """How far the belt has gone. It stops for each thing at the light."""
    return keys(t, (0, 0), (B1, 190), (B1 + .3, 190), (B2, 580), (B2 + .35, 580), (NEXT, 1150), (B3, 2200))


def scene(t, i):
    c = page.clear(GROUND)
    gone = smooth(part(t, END - .3, END + .05))
    c.save()
    c.translate(0, gone * 1500)
    # the display
    c.save()
    c.translate(540, 560)
    flash = max(math.exp(-(t - b) * 7) if t >= b else 0 for b in (B1, B2, B3))
    k = 1 + .025 * flash
    c.scale(k, k)
    shadow(c, -400, -150, 800, 300, 52, .22, 30, 20)
    round_rect(c, -400, -150, 800, 300, 52, paint(mix(SCREEN, "#27305c", flash)))
    total = 0 if t < B1 else MUSIC if t < B2 else MUSIC + TV if t < NEXT + .3 else 0 if t < B3 else ONE
    line = "Total a month" if total else "Ready"
    if t >= SUM:
        u = smooth(part(t, SUM + 1.5 * BEAT, SUM + 3.5 * BEAT))
        n = 1 + round(11 * u)
        total, line = LESS * n, "less a month" if n == 1 else "less a year" if n == 12 else f"less in {n} months"
    write(c, X7, line, 42, 0, -78, "#9aa3d0")
    write(c, X8, money(total), 150, 0, 42, GLOW if total else "#5b6596", tracking=-.03)
    c.restore()
    if NEXT + .3 < t < SUM:
        a = part(t, NEXT + .3, NEXT + .6)
        write(c, X7, f"Bought separately: {money(MUSIC + TV)}", 42, 540, 762, MUTED, a)
    # the belt
    roll = rolled(t)
    round_rect(c, -40, BELT, 1160, 86, 0, paint("#2b3052"))
    off = -roll % 90
    for q in range(-1, 14):
        c.drawLine(q * 90 + off, BELT + 12, q * 90 + off - 26, BELT + 74, sk.Paint(AntiAlias=True, Color=argb("#474e7c"), StrokeWidth=9, StrokeCap=sk.Paint.kRound_Cap))
    round_rect(c, -40, BELT + 86, 1160, 26, 0, paint("#191c33"))
    # the light that reads each thing
    for b in (B1, B2, B3):
        lit = math.exp(-abs(t - b) * 9) if t > b - .25 else 0
        if lit > .02:
            c.drawRect(sk.Rect.MakeXYWH(RED - 8, BELT - 420, 16, 420), paint(BLUE, .85 * lit))
            c.drawRect(sk.Rect.MakeXYWH(RED - 70, BELT - 420, 140, 420), paint(BLUE, .13 * lit))
    if t < NEXT:
        box(c, 490 - roll, 340, 250, "Apple Music", money(MUSIC), "#ffffff")
        box(c, 880 - roll, 340, 250, "Apple TV", money(TV), "#ffffff")
    if t > NEXT - .2:
        x = 2740 - roll
        rise = [spring(t - OPEN - k * BEAT / 2, 15, .7) for k in range(4)]
        for q, (name, sub) in enumerate((("Apple Music", ""), ("Apple TV", ""), ("Arcade", "games"), ("iCloud+", "50GB"))):
            v = rise[q]
            if v > 0:
                bob = 5 * math.sin(t * 2.3 + q)
                w, h, tx, ty = 196, 150, 540 + (q - 1.5) * 214, 905
                c.save()
                c.translate(lerp(540, tx, v), lerp(BELT - 160, ty, v) + bob)
                c.scale(lerp(.3, 1, min(1, v)), lerp(.3, 1, min(1, v)))
                shadow(c, -w / 2, -h / 2, w, h, 30, .16, 14, 10)
                round_rect(c, -w / 2, -h / 2, w, h, 30, paint("#ffffff" if q < 2 else PHONE))
                write(c, X8, name, min(38, 38 * (w - 22) / width(X8, name, 38)), 0, -16 if sub else 0, NAVY)
                if sub:
                    write(c, X7, sub, 32, 0, 28, MUTED)
                c.restore()
        box(c, x, 520, 220 if t > OPEN else 250, "Apple One", money(ONE), BANK)
    c.restore()
    say(c, X8, "Do you pay for these two?", 64, 300, t, -1, B2 + .6, colour=NAVY)
    say(c, X8, "Now scan the bundle", 64, 300, t, NEXT - .1, OPEN - .15, colour=NAVY)
    say(c, X8, "Same two inside. And two more.", 62, 300, t, OPEN, SUM - .1, colour=NAVY)
    say(c, X8, "More, for less", 64, 300, t, SUM + .05, END - .25, colour=BLUE)
    say(c, X7, "UK prices for one person, December 2026", 34, 1424, t, .3, END - .3, colour=MUTED)
    if t >= END:
        end_unbundle(c, t, END)
    return page.frame()


def samples(t):
    return 4 if t < B3 + .3 or OPEN < t < OPEN + 1.2 or END - .3 < t < END + .1 else 2


if __name__ == "__main__":
    ev = [(b, "beep", .32) for b in (B1, B2, B3)] + [(OPEN + k * BEAT / 2 + .04, "ping", .3, k + 2) for k in range(4)] + [(SUM + (1.5 + k / 5.5) * BEAT, "tick", .28) for k in range(11)] + [(END, "ping", .25, 7)]
    main("till", scene, LENGTH, samples, score("till", "115.mp3", .0298 + 26 * BAR, LENGTH, ev), 0)
