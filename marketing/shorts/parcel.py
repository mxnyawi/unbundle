"""Parcel. Pay for Amazon Prime? One finger for each thing in the box that you use.

One object: a parcel. It opens and five things come up out of it, one at a time, each a thing the membership includes.
unbundle's catalogue: Amazon Prime at £8.99 a month, or £95 a year, checked 8 December 2026 on aboutamazon.co.uk, and
Deliveroo Plus Silver on deliveroo.co.uk/faq, "for a year at no cost". No logos and no brand colours.
"""
import json
from act import *
from gu import *

BEAT = 60 / 109
GROUND, INK_, SOFT_, LID, SIDE = "#dfe9ff", "#0f1c4f", "#556292", "#1f37cf", "#2E4BFF"
CAT = json.loads(Path(os.environ.get("CATALOGUE", Path(__file__).resolve().parents[2] / "data/catalogue.json")).read_text())
assert [(p["priceMonthly"], p["priceAnnual"]) for p in CAT["plans"] if p["id"] == "amazon-prime"] == [(899, 9500)]
assert {"prime-video", "amazon-music-prime", "prime-gaming", "deliveroo-plus"} == {e["to"] for e in CAT["edges"] if e["from"] == "amazon-prime"}
THINGS = [("Delivery", "The one you know", (205, 478)), ("Prime Video", "Films and series", (540, 478)), ("Amazon Music", "Songs on shuffle", (875, 478)),
          ("Prime Gaming", "Games to claim", (330, 822)), ("Deliveroo Plus", "Silver, for a year", (750, 822))]
OPEN = 5.5 * BEAT
UP = [OPEN + .6 * BEAT + k * 2.5 * BEAT for k in range(5)]
ASK, HOW, END = UP[4] + 3 * BEAT, UP[4] + 7.5 * BEAT, UP[4] + 13 * BEAT
LENGTH = END + 5.5 * BEAT
BX, BY, BW, BH = 540, 1120, 470, 330                          # the box: middle of its top edge
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)


def line(colour, a, w):
    return sk.Paint(AntiAlias=True, Color=argb(colour, a), Style=sk.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=sk.Paint.kRound_Cap, StrokeJoin=sk.Paint.kRound_Join)


def sign(c, k, t, a):
    """The five pictures, each about 110 wide round the middle."""
    f, w = paint(SIDE, a), paint("#ffffff", a)
    if k == 0:                                               # a van that rolls
        dx = 3 * math.sin(t * 9)
        round_rect(c, -58, -34, 70, 56, 7, f)
        p = sk.Path()
        p.addPoly([sk.Point(18, -18), sk.Point(40, -18), sk.Point(58, 2), sk.Point(58, 22), sk.Point(18, 22)], True)
        c.drawPath(p, f)
        for x in (-30, 34):
            c.drawCircle(x, 26, 14, w)
            c.drawCircle(x, 26, 9.5, f)
        for q in range(3):
            c.drawLine(-84 + dx * (q % 2) - q * 3, -22 + q * 18, -70 + dx, -22 + q * 18, line(SIDE, a, 5))
    elif k == 1:                                             # a screen with a play mark
        round_rect(c, -56, -42, 112, 74, 12, f)
        p = sk.Path()
        s = 1 + .08 * math.sin(t * 5)
        p.addPoly([sk.Point(-12 * s, -24 * s - 5), sk.Point(-12 * s, 24 * s - 5), sk.Point(26 * s, -5)], True)
        c.drawPath(p, w)
        c.drawLine(-26, 46, 26, 46, line(SIDE, a, 8))
    elif k == 2:                                             # two notes that nod
        c.save()
        c.rotate(6 * math.sin(t * 6))
        for x in (-32, 30):
            c.drawOval(sk.Rect.MakeLTRB(x - 21, 20, x + 13, 46), f)
            c.drawLine(x + 9, 32, x + 9, -42, line(SIDE, a, 8))
        p = sk.Path()
        p.addPoly([sk.Point(-27, -46), sk.Point(43, -46), sk.Point(43, -24), sk.Point(-27, -24)], True)
        c.drawPath(p, f)
        c.restore()
    elif k == 3:                                             # a gamepad
        round_rect(c, -62, -32, 124, 66, 33, f)
        c.drawLine(-44, 1, -18, 1, line("#ffffff", a, 9))
        c.drawLine(-31, -12, -31, 14, line("#ffffff", a, 9))
        for x, y, q in ((22, 11, 0), (42, -9, 1)):
            c.drawCircle(x, y, 7.5 + 2.5 * max(0, math.sin(t * 7 + q * 3)), w)
    else:                                                    # a fork and a knife
        for x in (-32, -20, -8):
            c.drawLine(x, -48, x, -22, line(SIDE, a, 6))
        c.drawPath((lambda p: (p.moveTo(-32, -22), p.quadTo(-32, -4, -20, -4), p.quadTo(-8, -4, -8, -22), p)[-1])(sk.Path()), line(SIDE, a, 6))
        c.drawLine(-20, -4, -20, 48, line(SIDE, a, 9))
        p = sk.Path()
        p.moveTo(20, -50)
        p.quadTo(42, -38, 38, 4)
        p.lineTo(20, 4)
        p.close()
        c.drawPath(p, f)
        c.drawLine(24, -40, 24, 48, line(SIDE, a, 9))


def box(c, t, a, back):
    """The parcel. back: only what stands behind the things that come up."""
    drop = 1 - out(part(t, -.6, .05), 3)
    lift = smooth(part(t, OPEN - .05, OPEN + .45))
    shake = 0 if lift else 5 * math.sin(t * 34) * smooth(part(t, 3.2 * BEAT, 3.5 * BEAT)) * (1 - part(t, OPEN - .2, OPEN))
    hop = sum(10 * math.exp(-max(0, t - u) * 9) for u in UP if t > u)
    c.save()
    c.translate(BX + shake, BY + 380 + hop * .4)
    c.scale(1 + hop * .002, 1 - hop * .004)
    c.translate(0, -380 - drop * 500)
    L, R_ = -BW / 2, BW / 2
    if back:
        round_rect(c, L + 6, -4, BW - 12, 60, 6, paint("#13247f", a * min(1, lift * 3)))
    else:
        round_rect(c, L, 0, BW, BH, 14, paint(SIDE, a))
        c.drawRect(sk.Rect.MakeLTRB(-34, 0, 34, BH), paint(LID, a * .55))
        round_rect(c, R_ - 172, BH - 104, 138, 72, 8, paint("#ffffff", a * .92))
        for q, w in ((0, 98), (1, 70), (2, 86)):
            c.drawLine(R_ - 154, BH - 84 + q * 16, R_ - 154 + w, BH - 84 + q * 16, line(INK_, a * .5, 5))
    for s in (-1, 1):                                        # the two flaps swing out and hang
        if back != (lift < .5):
            q = math.radians(lerp(0, 215, lift))
            x0 = s * BW / 2
            wide = BW / 2 * .96
            x1, y1 = x0 - s * wide * math.cos(q), -wide * math.sin(q) * .52
            p = sk.Path()
            p.addPoly([sk.Point(x0, 0), sk.Point(x1, y1), sk.Point(x1 + s * 6, y1 - 20), sk.Point(x0, -20)], True)
            c.drawPath(p, paint(LID, a))
            c.drawPath(p, line(LID, a, 8))
    c.restore()


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    if a > 0:
        box(c, t, a, True)
        for k, (name, what, (x, y)) in enumerate(THINGS):
            u = part(t, UP[k], UP[k] + .75)
            if u <= 0:
                continue
            e = out(u, 3)
            xx = lerp(BX, x, smooth(u))
            yy = lerp(BY + 90, y, e) - 120 * math.sin(math.pi * u) * .5
            s = lerp(.35, 1, min(1, u * 1.6)) * (1 + .1 * math.exp(-max(0, t - UP[k] - .6) * 8) * (u >= .8))
            c.save()
            c.translate(xx, yy + 5 * math.sin(t * 2 + k * 1.4) * (u >= 1))
            c.scale(s, s)
            c.rotate((1 - u) * (24 if k % 2 else -24))
            c.drawCircle(0, 0, 106, paint("#ffffff", a))
            sign(c, k, t, a)
            c.restore()
            b = a * smooth(part(t, UP[k] + .5, UP[k] + .7))
            write(c, X8, name, 42, x, y + 142, INK_, b)
            write(c, X7, what, 34, x, y + 186, SOFT_, b)
        box(c, t, a, False)
    say(c, X8, "Pay for Amazon Prime?", 64, 232, t, -1, 2.3 * BEAT, colour=INK_)
    say(c, X8, "Hold up a hand.", 64, 232, t, 2.5 * BEAT, OPEN - .05, colour=INK_)
    say(c, X8, "One finger for each you use.", 60, 232, t, OPEN + .1, ASK - .1, colour=INK_)
    say(c, X8, "How many fingers?", 66, 232, t, ASK, HOW - .1, colour=INK_)
    say(c, X8, "It’s £95 a year either way.", 60, 232, t, HOW, END - .1, colour=INK_)
    say(c, X7, "Or £8.99 a month.", 44, 310, t, HOW + .5, END - .1, colour=SOFT_)
    say(c, X7, "What Prime includes, checked 8 December 2026. Deliveroo’s offer has its own terms.", 27, 1536, t, .5, END - .1, colour=SOFT_)
    say(c, X7, "Sources: aboutamazon.co.uk and deliveroo.co.uk.", 27, 1576, t, .6, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, 540, BY + 60, 34, ADDRESS, 8, "#ffffff", "#ffffff")
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if OPEN < t < UP[4] + 1 or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(0, "thud", .4)] + [(3.2 * BEAT + .11 * k, "tick", .16) for k in range(9)] + [(OPEN, "air", .4), (OPEN + .4, "thud", .35)]
    ev += [(u, "air", .22) for u in UP] + [(u + .6, "ping", .32, 1 + k) for k, u in enumerate(UP)] + [(ASK, "tick", .3), (HOW, "thud", .4), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print(round(LENGTH, 2))
    main("parcel", scene, LENGTH, samples, "" if looking else score("parcel", "729.mp3", .0548 + 8 * 4 * BEAT, LENGTH, ev), 0)
