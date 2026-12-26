"""Network, for Cinetic 3.1. Two of the same payment meet and become one. That one button then picks what each network's plan includes.

One rule: the blue button is something your phone plan already includes. It is the only thing that moves through the whole film,
and it ends as the address. Free trials are left out.
Plans: unbundle's live catalogue, checked 26 December 2026. No network's or service's own colours or logos.
"""
import json
from act import *
from gu import *
from network import CAT, EDGE as LINKS, NETS                 # reading it checks every plan against the catalogue

BEAT = 60 / 118
LENGTH = 35 * BEAT
MEET, ONCE = 4 * BEAT, 5 * BEAT
AT = [8 * BEAT + k * 5.5 * BEAT for k in range(4)]
END = 30.5 * BEAT
PX, PW, TOP = 540, 800, 520                                  # the phone, which runs off the bottom of the picture
ROWS, TALL, FIRST = (930, 1108, 1286), 156, 990
CARD, LOW = 612, 336                                        # where the card's button waits, and how low the phone starts
SIZE = 84
SHORT = {"EE": "All Rounder plans", "O2": "Ultimate plans", "Three": "Complete plans", "Vodafone": "Entertainment plans"}
assert any(e["from"] in ("o2-ultimate-plan", "vodafone-entertainment-plan") and e["to"] == "disney-plus" for e in CAT["edges"])

TWICE, PAY = place(X8, "Paying for Disney+ twice?", 74, 540, 300), place(X8, "Pay for Disney+ once.", 74, 540, 300)
FIX = g.Rewrite(TWICE, PAY, keep=["Pay", "for Disney+"])
ONLY = g.Rewrite(place(X8, "Pick one. It’s included.", 74, 540, 300), place(X8, "It’s included.", 74, 540, 300), keep=["It’s included."])
EDGE = g.Wipe((PW, 1500), [0, 26, 40, 26, 0], reverse=True, bleed=60)
page = Page()


def wide(text):
    return width(X8, text, SIZE) + 116


def tier_of(k, q):
    return NETS[k][3][q][1]


def stops():
    """Where the button is, and how wide: (time, y, width). It hops down the list, one option on each beat."""
    res = [(ONCE, FIRST, wide("Disney+"))]
    for k, (_, _, _, things, _) in enumerate(NETS):
        for q, (name, *_ ) in enumerate(things):
            res.append((AT[k] + (.0 if q == 0 else .55 + q * 1.35 * BEAT), rows(k)[q], wide(name)))
    return res


def rows(k):
    n = len(NETS[k][3])
    return ROWS if n == 3 else (1000, 1192) if n == 2 else (1080,)


STOPS = stops()


def button(t):
    y, w = STOPS[0][1:]
    stretch = 0
    for (a, y1, w1) in STOPS[1:]:
        if t < a - .05:
            break
        u = spring(t - a + .05, 19, .74)
        y, w = lerp(y, y1, u), lerp(w, w1, min(1.04, u))
    return y, w


def option(c, name, tier, x, y, colour, a=1.0):
    write(c, X8, name, SIZE, x, y - (24 if tier else 0), colour, a)
    if tier:
        write(c, X7, tier, 36, x, y + 44, colour, a)


def capsule(cx, cy, w, h):
    p = sk.Path()
    p.addRoundRect(sk.Rect.MakeXYWH(cx - w / 2, cy - h / 2, w, h), h / 2, h / 2)
    return p


def mask(path, box, k=.5):
    a = np.zeros((round(box[3] * k), round(box[2] * k), 4), np.uint8)
    s = sk.Surface(a, colorType=sk.kRGBA_8888_ColorType)
    c = s.getCanvas()
    c.scale(k, k)
    c.translate(-box[0], -box[1])
    c.drawPath(path, paint("#ffffff"))
    s.flushAndSubmit()
    return a[..., 3].astype(np.float32) / 255


def screen(c, k, colour):
    """One network's screen: its tint, its plan and what the plan includes, with no button on it."""
    net, line, _, things, col = NETS[k]
    c.drawRect(sk.Rect.MakeWH(PW, 1500), paint(col))
    write(c, X8, net, 128, PW / 2, 676 - TOP, NAVY)
    write(c, X7, SHORT[net], 42, PW / 2, 772 - TOP, MUTED)
    for (name, tier, _), y in zip(things, rows(k)):
        option(c, name, tier, PW / 2, y - TOP, colour)


def phone(c, t, inside, dy):
    c.save()
    c.translate(PX - PW / 2, TOP + dy)
    shadow(c, -20, -20, PW + 40, 1500, 104, .26, 36, 26)
    round_rect(c, -20, -20, PW + 40, 1600, 104, paint(NAVY))
    c.clipRRect(sk.RRect.MakeRectXY(sk.Rect.MakeWH(PW, 1600), 86, 86), True)
    inside(c)
    round_rect(c, PW / 2 - 92, 26, 184, 46, 23, paint(NAVY))
    c.restore()


def scene(t, i):
    c = page.clear(LILAC)
    dy = LOW * (1 - smooth(part(t, MEET + .2, MEET + .8))) + 5 * math.sin(t * 1.9)
    fall = 1500 * part(t, END - .34, END + .06) ** 2
    y, w = button(t)
    k = max([j for j, a in enumerate(AT) if t >= a - .2] + [-1])
    cross = part(t, AT[k] - .2, AT[k] + .22) if k >= 0 else 1
    cross = cross * cross * (3 - 2 * cross)

    def inside(c, colour=NAVY):
        def first(c):
            c.drawRect(sk.Rect.MakeWH(PW, 1500), paint("#ffffff"))
            write(c, X8, "Your phone plan", 76, PW / 2, 676 - TOP, NAVY)
            write(c, X7, "Some plans include it", 42, PW / 2, 772 - TOP, MUTED, out(part(t, ONCE, ONCE + .3), 3))
        if k < 1:
            first(c) if k < 0 or cross < 1 else None
        if k >= 1 and cross < 1:
            screen(c, k - 1, colour)
        if k >= 0:
            c.save()
            if cross < 1:
                c.clipPath(EDGE.at(cross).path(), True)
            screen(c, k, colour)
            c.restore()

    away = smooth(part(t, MEET - .2, MEET + .35))
    if away < 1:                                             # the bank card, which has paid for it as well
        c.save()
        c.translate(540 - 1100 * away, 560 - 60 * away)
        c.rotate(-3 - 12 * away + .8 * math.sin(t * 1.9))
        shadow(c, -330, -176, 660, 352, 44, .18, 24, 18)
        round_rect(c, -330, -176, 660, 352, 44, paint(BANK))
        write(c, X7, "Your bank card", 46, 0, -112, NAVY)
        c.restore()
    phone(c, t, inside, dy + fall)
    # the button, over the screen
    if t < ONCE:
        lift = 1 - part(t, MEET - .42, MEET) ** 2.2          # the payment on your card falls onto the one in your plan
        yp = FIRST + dy
        ya = lerp(yp, CARD + 5 * math.sin(t * 1.9 + 1), lift)
        wd = wide("Disney+")
        squash = math.exp(-(t - MEET) * 9) * math.cos((t - MEET) * 30) if t >= MEET else 0
        if t < MEET - .12:
            for yy in (yp, ya):
                c.drawPath(capsule(540, yy, wd, TALL), paint(BLUE))
                write(c, X8, "Disney+", SIZE, 540, yy, "#ffffff")
        else:
            box = (140, 900, 800, 640)
            a, b = capsule(540, ya, wd * (1 + .12 * squash), TALL * (1 - .16 * squash)), capsule(540, yp + 10 * squash, wd * (1 + .12 * squash), TALL * (1 - .16 * squash))
            wet = g.bridge(mask(a, box), mask(b, box), 20 if t < MEET else 1)
            g.cover(c, wet, paint(BLUE), (box[0], box[1], box[0] + box[2], box[1] + box[3]))
            v = part(t, MEET - .12, MEET)
            write(c, X8, "Disney+", SIZE, 540, ya + 10 * squash, "#ffffff", 1)
            if v < 1:
                write(c, X8, "Disney+", SIZE, 540, yp, "#ffffff", 1 - v)
        q = part(t, MEET, MEET + .5)
        if 0 < q < 1:
            c.drawPath(capsule(540, yp, wd + 190 * out(q, 3), TALL + 190 * out(q, 3)), sk.Paint(AntiAlias=True, Color=argb(BLUE, .5 * (1 - q)), Style=sk.Paint.kStroke_Style, StrokeWidth=7 * (1 - q) + 1))
    elif t < END - .02:
        sway = math.exp(-min((abs(t - s[0] - .02) for s in STOPS[1:]), default=9) * 14)
        pill = capsule(540, y + dy, w * (1 + .02 * sway), TALL * (1 - .10 * sway))
        c.drawPath(pill, paint(BLUE))
        c.save()
        c.clipPath(pill, True)                               # the same words, in white, only where the button is
        if k < 0 or (k == 0 and cross < 1):
            c.save()
            if k == 0:
                c.translate(PX - PW / 2, TOP); e = EDGE.at(cross).path(); c.clipPath(e, sk.ClipOp.kDifference, True); c.translate(-(PX - PW / 2), -TOP)
            write(c, X8, "Disney+", SIZE, 540, FIRST + dy, "#ffffff")
            c.restore()
        for j, into in ((k - 1, False), (k, True)):
            if j < 0 or (not into and cross >= 1):
                continue
            c.save()
            if cross < 1:
                c.translate(PX - PW / 2, TOP + dy)
                e = EDGE.at(cross).path()
                c.clipPath(e, sk.ClipOp.kIntersect if into else sk.ClipOp.kDifference, True)
                c.translate(-(PX - PW / 2), -TOP - dy)
            for (name, tier, _), yy in zip(NETS[j][3], rows(j)):
                option(c, name, tier, 540, yy + dy, "#ffffff")
            c.restore()
        c.restore()
    # the one line over it
    if t < AT[0]:
        off = 1 - part(t, AT[0] - .2, AT[0] - .06)
        u = smooth(part(t, MEET + .12, MEET + .42))
        held, parts_ = FIX.at(u)
        c.drawPath(held, paint(NAVY, off))
        for n, p in enumerate(parts_):
            v = smooth(part(t, MEET + .06 + .06 * n, MEET + .40 + .06 * n))
            band = (p.baseline - 84, p.baseline + 28)
            p.draw(c, paint(NAVY, off), dy=-118 * v, mask=band)
            if v > 0:
                p.draw(c, paint(BLUE if n == len(parts_) - 1 else NAVY, off), incoming=True, dy=118 * (1 - v), mask=band)
    elif t < END:                                            # "Pick one." goes while there is only one, and comes back
        a = out(part(t, AT[0] + .04, AT[0] + .3), 3) * (1 - part(t, END - .3, END - .14))
        u = smooth(part(t, AT[2] - .16, AT[2] + .2)) * (1 - smooth(part(t, AT[3] - .16, AT[3] + .2)))
        held, parts_ = ONLY.at(u)
        c.drawPath(moved(held, 0, 16 * (1 - a)), paint(NAVY, a))
        for p in parts_:
            p.draw(c, paint(NAVY, a), dy=-118 * u, mask=(p.baseline - 84, p.baseline + 28))
    say(c, X7, "Some plans only. Checked 26 December 2026", 36, 400, t, AT[0], END - .2, colour=MUTED)
    if t >= END - .02:                                       # the button grows into the address
        u = out(part(t, END - .02, END + .42), 4)
        wa = width(X8, "unbundle.uk", 104) + 150
        yy, ww, hh = lerp(y, 960, u), lerp(w, wa, u), lerp(TALL, 190, u)
        pill = capsule(540, yy, ww, hh)
        c.drawPath(pill, paint(BLUE))
        c.save()
        c.clipPath(pill, True)
        v = smooth(part(t, END + .02, END + .32))
        option(c, *NETS[3][3][-1][:2], 540, yy - 170 * v, "#ffffff")
        write(c, X8, "unbundle.uk", 104, 540, yy + 170 * (1 - v), "#ffffff")
        c.restore()
        say(c, X8, "See what your plans include", 68, 760, t, END + .36, colour=NAVY)
        say(c, X7, "Free. No sign-up. No bank linking.", 44, 1130, t, END + .62, colour=MUTED)
    return page.frame()


def samples(t):
    if MEET - .3 < t < MEET + .4 or END - .36 < t < END + .1:  # the card thrown aside, and the phone let go
        return 10
    return 4 if t < ONCE or any(a - .3 < t < a + .3 for a in AT) or any(abs(t - s[0]) < .3 for s in STOPS) or END - .1 < t < END + .5 else 2


if __name__ == "__main__":
    ev = [(MEET - .4, "air", .22), (MEET, "thud", .5), (MEET, "ping", .3, 4)] + [(a - .2, "air", .24) for a in AT] + [(s[0], "ping", .2, 2 + n % 6) for n, s in enumerate(STOPS[1:])] + [(END + .1, "ping", .3, 7)]
    main("network2", scene, LENGTH, samples, score("network2", "115.mp3", .0298 + 34 * 4 * BEAT, LENGTH, ev) if len(sys.argv) < 2 or sys.argv[1] != "look" else "x", 0)
