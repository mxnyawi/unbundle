"""Twenty. £20 a month for all your subscriptions. Does it fit?

One object: a tall box that holds exactly £20. Every subscription is a block as tall as its price.
Prices a month, read on the companies' own UK pages on 31 December 2026: Netflix with adverts 7.99, Disney+ with adverts 6.99, Uber One 4.99, Amazon Prime 8.99,
Apple Music 11.99, Monzo Perks 9 (a Vue ticket a month, a Greggs treat a week, a railcard and Uber One a year, YouTube Premium Lite).
"""
from act import *
from gu import X7, X8, score

BEAT = 60 / 117
GROUND, INK, SOFT, HOT, BAD, BOX = "#e9f0ff", "#0f1b3d", "#5d6a8f", "#2e4bff", "#e0325c", "#c9d8fb"
FILL = ["#2e4bff", "#0f1b3d", "#5468ee", "#3a4a80", "#4b5fd9"]
PX, X, HALF, FLOOR = 48.0, 540, 280, 1440
TOP = FLOOR - 20 * PX
# blocks: name, price in pence. then the answer
Q = [([("Netflix with ads", 799), ("Disney+ with ads", 699), ("Uber One", 499)], "Yes. With 3p left.", "£19.97 a month", True),
     ([("Amazon Prime", 899), ("Apple Music", 1199)], "No. 98p too much.", "£20.98 a month", False),
     ([("Cinema ticket, monthly", 180), ("Greggs treat, weekly", 180), ("Railcard", 180), ("Uber One", 180), ("YouTube Premium Lite", 180)], "Yes. With £11 left.", "All five come with Monzo Perks, £9 a month", True)]
IN = [0, 11.5 * BEAT, 20.5 * BEAT]
LAST = [7 * BEAT, 15.5 * BEAT, 26.5 * BEAT]                     # when the last block lands
STEP = [2.2 * BEAT, 2 * BEAT, 1.1 * BEAT]
SAY, END = 32 * BEAT, 35 * BEAT
LENGTH = END + 5 * BEAT
page = Page()


def lands(n):
    b = Q[n][0]; k = len(b); first = [LAST[n] - 1.6 * BEAT - (k - 2 - j) * STEP[n] for j in range(k - 1)]
    if n == 0: first[0] = -1.0                                  # the first one is in before the film starts
    return first + [LAST[n]]


def scene(t, i):
    c = page.clear(GROUND); a = 1 - smooth(part(t, END - .1, END + .3)); n = sum(t >= x for x in IN) - 1; blocks, yes, much, fits = Q[n]
    off = IN[n + 1] if n < 2 else 99; leave = part(t, off - .3, off) ** 2; s = t - LAST[n]
    if a > 0:
        shake = 9 * math.sin(s * 40) * math.exp(-s * 9) if s > 0 and not fits else 0
        c.save(); c.translate(shake, 0)
        round_rect(c, X - HALF - 16, TOP, 2 * HALF + 32, FLOOR - TOP + 16, 26, paint(BOX, a))
        c.save(); c.clipRect(sk.Rect.MakeLTRB(0, TOP - 150, 1080, 1920), True)
        y = FLOOR; at = lands(n)
        for k, (name, p) in enumerate(blocks):
            h = p / 100 * PX; u = t - at[k] + .34
            if u < 0: break
            fall = (1 - min(1, u / .34)) ** 1 if u < .34 else 0
            drop = -(1300) * (1 - (u / .34) ** 2) if u < .34 else -10 * abs(math.sin((u - .34) * 18)) * math.exp(-(u - .34) * 9)
            up = 1500 * leave
            over = k == len(blocks) - 1 and not fits and s > 0
            col = mix(FILL[k], BAD, smooth(part(s, .05, .3))) if over else FILL[k]
            round_rect(c, X - HALF, y - h + drop + up + 2, 2 * HALF, h - 4, 18, paint(col, a))
            z = min(60, h * .5); ty = y - h / 2 + drop + up
            if n < 2:
                write(c, X8, name, z, X, ty - 32, "#ffffff", a); write(c, X7, f"£{p / 100:.2f}", 46, X, ty + 36, "#ffffff", a * .85)
            else: write(c, X8, name, 44, X, ty, "#ffffff", a)
            y -= h
        c.restore()
        # the rim: £20
        c.drawRect(sk.Rect.MakeXYWH(X - HALF - 60, TOP - 3, 2 * HALF + 120, 6), paint(BAD if s > .05 and not fits else INK, a)); write(c, X8, "£20", 56, X + HALF + 124, TOP, INK, a)
        if s > .3 and leave == 0:
            q = smooth(part(s, .3, .55)) * a
            if n == 2: write(c, X8, "£11 left", 72, X, (TOP + y) / 2, HOT, q)
        c.restore()
    head = ["£20 a month. Does it fit?", "And these two?", "What about all five?"][n]
    say(c, X8, head, 76, 226, t, IN[n] if n else -1, LAST[n] - .05, colour=INK, wide=980)
    if n == 0: say(c, X7, "Yes or no, before the last one drops.", 45, 306, t, -.6, LAST[0] - .05, colour=SOFT, wide=960)
    o = (IN[n + 1] if n < 2 else SAY) - .1
    say(c, X8, yes, 84, 226, t, LAST[n] + .12, o, colour=HOT if fits else BAD, wide=980); say(c, X7, much, 45, 310, t, LAST[n] + .45, o, colour=INK, wide=980)
    say(c, X8, "What’s in your £20?", 84, 236, t, SAY, END - .1, colour=INK)
    say(c, X7, "Prices on each company’s own site, 31 December 2026. Conditions apply.", 27, 1532, t, .6, END - .1, colour=SOFT, wide=970)
    say(c, X7, "Not affiliated with any of these companies.", 27, 1570, t, .7, END - .1, colour=SOFT, wide=970)
    if t >= END:
        u = smooth(part(t, END, END + .45)); w_ = width(X8, "unbundle.uk", 96) + 140
        hw, hh = lerp(HALF, w_ / 2, u), lerp(216, 88, u); round_rect(c, 540 - hw, lerp(FLOOR - 216, 900, u) - hh, 2 * hw, 2 * hh, lerp(18, 88, u), paint(HOT))
        write(c, X8, "unbundle.uk", 96, 540, 900, "#ffffff", smooth(part(t, END + .3, END + .55)))
        say(c, X8, "See what your plans include", 60, 1072, t, END + .7, colour=INK, wide=960); say(c, X7, "Free. No sign-up. No bank linking.", 42, 1150, t, END + .92, colour=SOFT)
    return page.frame()


def samples(t):
    return 4 if any(x - .36 < t < x + .1 for n in range(3) for x in lands(n)) or any(x - .32 < t < x for x in IN[1:]) or END < t < END + .5 else 2


if __name__ == "__main__":
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    ev = [(x, "thud", .8) for n in range(3) for x in lands(n)] + [(LAST[n] - .34, "air", .4) for n in range(3)] + [(LAST[0] + .15, "ping", .4, 7), (LAST[1] + .1, "beep", .3), (LAST[2] + .15, "ping", .4, 9), (SAY, "ping", .3, 8), (END + .4, "ping", .3, 9)] + [(x - .3, "air", .4) for x in IN[1:]]
    main("twenty", scene, LENGTH, samples, "" if looking else score("twenty", "770.mp3", .0836 + 34 * 4 * BEAT, LENGTH, ev), 0)
