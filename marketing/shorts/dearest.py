"""Dearest. Six subscriptions, one climbing price. Which is the last one left?

One object: six equal discs. The price climbs from nothing and each disc goes when the price reaches it.
Prices a month, read on the companies' own UK pages on 31 December 2026: Uber One 4.99, Disney+ with adverts 6.99, Netflix with adverts 7.99, Amazon Prime 8.99, Apple TV 9.99, Apple Music 11.99.
"""
from act import *
from gu import X7, X8, score

BEAT = 60 / 98
GROUND, INK, SOFT, HOT, DISC = "#083d3a", "#ffffff", "#8fc4bd", "#d4ff5a", "#ffffff"
S = [(("Netflix", "with ads"), 799), (("Apple", "Music"), 1199), (("Amazon", "Prime"), 899), (("Disney+", "with ads"), 699), (("Uber", "One"), 499), (("Apple", "TV"), 999)]
AT = [(300, 640), (780, 640), (300, 980), (780, 980), (300, 1320), (780, 1320)]
R = 150
GO = 3.5 * BEAT
# the price climbs so that each disc goes on a beat
STOPS = [(GO, 0), (GO + 5 * BEAT, 499), (GO + 8 * BEAT, 699), (GO + 10 * BEAT, 799), (GO + 12.5 * BEAT, 899), (GO + 15.5 * BEAT, 999), (GO + 18 * BEAT, 1199)]
OUT = {p: x for x, p in STOPS[1:]}
WIN = OUT[1199]; SUM = WIN + 3.4 * BEAT; END = SUM + 3.8 * BEAT; LENGTH = END + 4 * BEAT
assert sum(p for _, p in S) == 5094
page = Page()


def price(t):
    return float(np.interp(t, [x for x, _ in STOPS], [p for _, p in STOPS]))


def scene(t, i):
    c = page.clear(GROUND); a = 1 - smooth(part(t, END - .1, END + .3))
    if a > 0:
        back = smooth(part(t, SUM, SUM + .5))
        for (ls, p), (x, y) in sorted(zip(S, AT), key=lambda z: z[0][1]):
            g = OUT[p]; win = p == 1199; s = t - g
            near = max(0, 1 - abs(price(t) - p) / 70) if s < 0 and t > GO else 0       # it shakes as the price comes near
            r = R; dx = 7 * near * math.sin(t * 52); dy = 0; col = DISC; al = 1.0; ink = GROUND
            if win:
                u = smooth(part(s, 0, .55)) * (1 - back); x, y = lerp(x, 540, u), lerp(y, 960, u); r = R * (1 + .75 * u); col = mix(DISC, HOT, smooth(part(s, 0, .3)))
            elif s > 0:
                q = part(s, 0, .5); dy = (-160 * q + 1500 * q * q) * (1 - (back > 0)); al = 1 - smooth(part(s, .3, .5)) if back == 0 else back; r = R * (1 if back == 0 else .7 + .3 * back)
                if back > 0: dy = 0
            if al > 0:
                k = r / R; c.drawCircle(x + dx, y + dy, r, paint(col, a * al))
                for j, l in enumerate(ls): write(c, X8 if not l.startswith("with") else X7, l, (62 if not l.startswith("with") else 42) * k, x + dx, y + dy + (j - .5) * 62 * k - (24 * k if back > 0 or (win and s > .3) else 0), ink, a * al)
                if back > 0 or (win and s > .3): write(c, X8, f"£{p / 100:.2f}", 46 * k, x, y + 78 * k, GROUND if win else "#2f6b64", a * (back if not win else max(back, smooth(part(s, .3, .55)))))
            if s > .25 and not win and back < 1:
                q = smooth(part(s, .25, .5)) * (1 - back) * (1 - smooth(part(t, WIN, WIN + .3))); write(c, X8, f"£{p / 100:.2f}", 66, x, y, SOFT, a * q); write(c, X7, " ".join(ls), 34, x, y + 58, SOFT, a * q * .8)
        if GO - .1 < t < WIN + .1:
            write(c, X8, f"£{price(t) / 100:.2f}", 150, 540, 300, HOT, a * smooth(part(t, GO - .1, GO + .15)) * (1 - part(t, WIN, WIN + .1)))
    say(c, X8, "Which costs the most?", 84, 250, t, -1, GO - .15, colour=INK, wide=980); say(c, X7, "Pick one. The price climbs and they drop out.", 44, 334, t, -.6, GO - .15, colour=SOFT, wide=980)
    say(c, X8, "Apple Music.", 96, 250, t, WIN + .12, SUM - .1, colour=HOT); say(c, X7, "£11.99 a month. Did yours last?", 46, 340, t, WIN + .45, SUM - .1, colour=INK)
    say(c, X8, "All six: £50.94 a month.", 80, 250, t, SUM, END - .1, colour=HOT, wide=980); say(c, X7, "How many do you pay for?", 48, 334, t, SUM + .5, END - .1, colour=INK)
    say(c, X7, "Monthly prices on each company’s own UK site, 31 December 2026.", 27, 1546, t, .6, END - .1, colour=SOFT, wide=970)
    say(c, X7, "Not affiliated with any of these companies.", 27, 1584, t, .7, END - .1, colour=SOFT, wide=970)
    if t >= END:
        x0, y0 = AT[1]; u = smooth(part(t, END, END + .45)); w_ = width(X8, "unbundle.uk", 96) + 140
        hw, hh = lerp(R, w_ / 2, u), lerp(R, 88, u); round_rect(c, lerp(x0, 540, u) - hw, lerp(y0, 900, u) - hh, 2 * hw, 2 * hh, hh, paint(HOT))
        write(c, X8, "unbundle.uk", 96, 540, 900, GROUND, smooth(part(t, END + .3, END + .55)))
        say(c, X8, "See which you already get", 60, 1072, t, END + .7, colour=INK, wide=960); say(c, X7, "Free. No sign-up. No bank linking.", 42, 1150, t, END + .92, colour=SOFT)
    return page.frame()


def samples(t):
    return 4 if any(x < t < x + .55 for x in OUT.values()) or END < t < END + .5 else 2


if __name__ == "__main__":
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    tick = [GO + k * BEAT / 2 for k in range(1, 36)]
    ev = [(x, "tick", .16 + .2 * k / 36) for k, x in enumerate(tick)] + [(x, "thud", .8) for p, x in OUT.items() if p != 1199] + [(x, "air", .35) for p, x in OUT.items()] + [(x + .1, "ping", .22, n) for n, x in enumerate(OUT.values())] + [(WIN + .05, "ping", .45, 9), (SUM, "ping", .3, 7), (END + .4, "ping", .3, 9)]
    main("dearest", scene, LENGTH, samples, "" if looking else score("dearest", "621.mp3", .0048 + 26 * 4 * BEAT, LENGTH, ev), 0)
