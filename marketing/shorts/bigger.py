"""Bigger. Which costs less: the small one or the big one?

One object: a small disc and a big disc that has the same thing inside it. The price tips a bar under them.
Prices a month, read on the companies' own pages on 30 December 2026: Apple TV 9.99, Barclays Blue Rewards 5 with Apple TV in it (pay in 800 a month);
Apple Music 11.99 + Apple TV 9.99 = 21.98, Apple One Individual 18.95; Netflix with adverts 7.99, Sky Essential TV from 15 with the same Netflix.
"""
from act import *
from gu import X7, X8, score

BEAT = .6
GROUND, INK, SOFT, HOT, IN_ = "#2a1f6b", "#ffffff", "#b9aff0", "#7ff0b6", "#5b4bd1"
# small: lines, price in pence. big: lines, price, the small print
Q = [(("Apple TV",), 999, ("Barclays", "Blue Rewards"), 500, "Pay in £800 a month to keep it."),
     (("Apple Music", "+ Apple TV"), 1199 + 999, ("Apple One",), 1895, "It has Arcade and iCloud+ in it too."),
     (("Netflix", "with adverts"), 799, ("Sky", "Essential TV"), 1500, "New customers, from £15.")]
IN = [0, 11 * BEAT, 20 * BEAT]
TELL = [5.5 * BEAT, 15 * BEAT, 24 * BEAT]
SAY, END = 28.6 * BEAT, 31.6 * BEAT
LENGTH = END + 4.2 * BEAT
page = Page()


def money(p):
    return f"£{p // 100}" if p % 100 == 0 else f"£{p / 100:.2f}"


def lines(c, font, ls, size, x, y, colour, a, most):
    s = min(size, *(size * most / width(font, l, size) for l in ls))
    for k, l in enumerate(ls): write(c, font, l, s, x, y + (k - (len(ls) - 1) / 2) * s * 1.14, colour, a)


def scene(t, i):
    c = page.clear(GROUND); a = 1 - smooth(part(t, END - .1, END + .3)); n = sum(t >= x for x in IN) - 1
    if a > 0 and t < END + .4:
        small, ps, big, pb, note = Q[n]; s = t - TELL[n]; off = IN[n + 1] if n < 2 else 99
        come = spring(t - IN[n] + (.6 if n == 0 else 0), 12, .8); leave = smooth(part(t, off - .28, off)); win = 1 if pb < ps else 0
        u = spring(s, 9, .55) if s > 0 else 0
        wait = part(t, IN[n] + 1, TELL[n]) if s < 0 else 0
        tilt = (1.2 * math.sin(t * 5.5) * wait + (7.5 if win else -7.5) * u) * (1 - leave)      # the cheaper side goes up
        c.save(); c.translate(540, 1130 + 900 * leave * leave); c.rotate(-tilt)
        rs, rb = 128, 262
        c.drawRect(sk.Rect.MakeXYWH(-450, 0, 900, 12), paint(INK, a))
        for side, x, r, ls in ((0, -285, rs, small), (1, 180, rb, big)):
            y = -r - 700 * (1 - come) * (1.4 if side else 1); best = side == win and s > 0
            col = mix(INK, HOT, smooth(part(s, .15, .45)) if best else 0)
            c.drawCircle(x, y, r, paint(col, a))
            if side:
                lines(c, X8, ls, 62, x, y - (142 if len(ls) > 1 else 120), GROUND, a, 380)
                c.drawCircle(x, y + 88, 118, paint(IN_, a)); write(c, X7, "with", 34, x, y - 48, "#6a5fae", a)
                lines(c, X8, small, 42, x, y + 88, INK, a, 196)
            else:
                lines(c, X8, ls, 50, x, y, GROUND, a, 218)
            q = smooth(part(s, .25, .5)) * a
            write(c, X8, money(pb if side else ps), 92, x, 104, HOT if best else INK, q); write(c, X7, "a month", 38, x, 174, SOFT, q)
        c.restore()
        c.save(); c.translate(540, 1142 + 900 * leave * leave); tri = sk.Path(); tri.addPoly([sk.Point(0, 0), sk.Point(-34, 58), sk.Point(34, 58)], True); c.drawPath(tri, paint(INK, a)); c.restore()
        say(c, X7, note, 40, 1430, t, TELL[n] + .7, (off if n < 2 else END) - .1, colour=SOFT, wide=960)
    say(c, X8, "Which costs less?", 84, 236, t, -1, TELL[0] - .05, colour=INK)
    say(c, X7, "The small one, or the big one with it inside?", 45, 318, t, -.6, TELL[0] - .05, colour=SOFT, wide=960)
    for n, (small, ps, big, pb, _) in enumerate(Q):
        if n: say(c, X8, ("And these two?", "Last one. Small or big?")[n - 1], 80, 236, t, IN[n], TELL[n] - .05, colour=INK, wide=960)
        off = (IN[n + 1] if n < 2 else SAY) - .1; d = abs(ps - pb)
        say(c, X8, "The big one." if pb < ps else "The small one.", 88, 236, t, TELL[n] + .15, off, colour=HOT)
        say(c, X7, f"{money(d)} a month less.", 46, 318, t, TELL[n] + .6, off, colour=INK)
    say(c, X8, "Did you get all three?", 80, 236, t, SAY, END - .1, colour=INK); say(c, X7, "Which one are you paying for?", 46, 318, t, SAY + .5, END - .1, colour=SOFT)
    say(c, X7, "Prices on each company’s own site, 30 December 2026. Conditions apply.", 27, 1532, t, .6, END - .1, colour=SOFT, wide=970)
    say(c, X7, "Not affiliated with any of these companies.", 27, 1570, t, .7, END - .1, colour=SOFT, wide=970)
    if t >= END:
        u = smooth(part(t, END, END + .45)); w_ = width(X8, "unbundle.uk", 96) + 140; r0 = 128
        round_rect(c, lerp(255, 540, u) - lerp(r0, w_ / 2, u), lerp(1000, 900, u) - lerp(r0, 88, u), 2 * lerp(r0, w_ / 2, u), 2 * lerp(r0, 88, u), lerp(r0, 88, u), paint(HOT))
        write(c, X8, "unbundle.uk", 96, 540, 900, GROUND, smooth(part(t, END + .3, END + .55)))
        say(c, X8, "See what your plans include", 60, 1072, t, END + .7, colour=INK, wide=960); say(c, X7, "Free. No sign-up. No bank linking.", 42, 1150, t, END + .92, colour=SOFT)
    return page.frame()


def samples(t):
    return 4 if any(x < t < x + .9 for x in TELL) or any(x - .3 < t < x + .5 for x in IN[1:]) or END < t < END + .5 else 2


if __name__ == "__main__":
    ev = [(x + .25, "thud", .45) for x in IN[1:]] + [(x - k * BEAT, "tick", .45) for x in TELL for k in (1, 2, 3)] + [(x, "air", .45) for x in TELL] + [(x + .3, "ping", .34, 5) for x in TELL] + [(SAY, "ping", .3, 8), (END + .4, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    main("bigger", scene, LENGTH, samples, "" if looking else score("bigger", "1191.mp3", .58 + 28 * 4 * BEAT, LENGTH, ev), 0)
