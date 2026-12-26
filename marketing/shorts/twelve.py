"""Twelve. How many UK plans come with Netflix, dealt one at a time onto a pile, then laid out to look for your own.

One rule: a plan is a card in its own kind's colour, and only what is paid for twice is orange.
Plans and the price: netflix-plans.json, read from the live site on the day it was made. The colours are the site's own (src/styles.css).
"""
import json

from kit import *

GROUND, INK, MUTED, ORANGE, BLUE = "#f3f1fb", "#191c33", "#5a5f78", "#e2531a", "#2e4bff"
TV, PHONE = "#ffe9a8", "#d9d2ff"
X8, X7 = "Figtree-800.ttf", "Figtree-700.ttf"
CAT = json.loads((HERE / "netflix-plans.json").read_text())
EDGE = {p["id"]: p["kind"] for p in CAT["plans"]}
NAMES = {p["id"]: p["name"] for p in CAT["plans"]}
PRICE = CAT["netflixDirectMonthly"]
FIRST = ["sky-ultimate-tv", "ee-all-rounder", "virgin-media-entertainment", "vodafone-tv-essential", "bt-tv-entertainment-ff150"]
IDS = FIRST + sorted(set(EDGE) - set(FIRST), key=lambda i: NAMES[i])
PLANS = [(NAMES[i], PHONE if EDGE[i] == "pickOne" else TV, EDGE[i]) for i in IDS]
print(len(PLANS), PRICE, [p[0] for p in PLANS])
assert len(PLANS) == 12 and PRICE == 799 and set(EDGE.values()) == {"included", "pickOne"}

BEAT = 60 / 109
BAR = 4 * BEAT
LENGTH = 8 * BAR
DEAL = [BAR + k * BEAT for k in range(5)] + [BAR + 5 * BEAT + k * BEAT / 2 for k in range(7)]
SPREAD, TWICE, END = 3.5 * BAR, 5.5 * BAR, 7 * BAR - .15
rng = np.random.default_rng(8)
TILT, OFFX, OFFY = rng.uniform(-7, 7, 12), rng.uniform(-26, 26, 12), rng.uniform(-22, 22, 12)
ROWS = sorted(range(12), key=lambda k: (PLANS[k][1] != TV, PLANS[k][0]))
SLOT = {k: 530 + r * 69 for r, k in enumerate(ROWS)}
page = Page()


def plan(c, x, y, w, h, name, col, size, a=1.0, shade=1.0):
    if shade > 0:
        shadow(c, x - w / 2, y - h / 2, w, h, h * .22, .20 * shade, 26, 16)
    round_rect(c, x - w / 2, y - h / 2, w, h, min(56, h * .3), paint(col, a))
    write(c, X8, name, min(size, size * (w - 70) / width(X8, name, size)), x, y, INK, a)


def scene(t, i):
    c = page.clear(GROUND)
    dealt = sum(t >= x + .16 for x in DEAL)
    say(c, X8, "How many UK plans", 112, 268, t, -1, BAR - .1, colour=INK)
    say(c, X8, "come with Netflix?", 112, 396, t, -1, BAR - .1, colour=INK)
    pop = max([0] + [1 - part(t, x + .16, x + .42) for x in DEAL if t >= x + .16])
    if t >= DEAL[0] and t < SPREAD:
        s = 1 + .10 * pop ** 2
        c.save()
        c.translate(540, 330)
        c.scale(s, s)
        write(c, X8, str(max(1, dealt)), 330, 0, 0, BLUE, part(t, DEAL[0] + .1, DEAL[0] + .2))
        c.restore()
    # the price of paying for it directly waits under the pile
    away = smooth(part(t, SPREAD - .1, SPREAD + .25))
    if t < SPREAD + .25:
        press = sum(math.exp(-(t - x - .16) * 14) * math.sin((t - x - .16) * 40) for x in DEAL if t >= x + .16) * 7
        c.save()
        c.translate(540, 1000 + press + 7 * math.sin(t * 1.9) * (t < BAR))
        breathe = 1 + .012 * math.sin(t * 5.7) * (t < BAR)
        c.scale(breathe, breathe)
        shadow(c, -410, -210, 820, 420, 70, .18 * (1 - away), 34, 24)
        round_rect(c, -410, -210, 820, 420, 70, paint("#ffffff", 1 - away))
        write(c, X8, "Netflix", 150, 0, -42, INK, 1 - away)
        write(c, X7, "£7.99 a month", 68, 0, 92, MUTED, 1 - away)
        c.restore()
    leave = smooth(part(t, TWICE - .2, TWICE + .15))
    for k, (name, col, kind) in enumerate(PLANS):
        u = t - DEAL[k]
        if u < 0 or leave >= 1:
            continue
        fall = part(u, 0, .16)
        land = 1 - (1 - out(part(u, .16, .4), 3)) * .03
        v = smooth(part(t, SPREAD + ROWS.index(k) * .03, SPREAD + .5 + ROWS.index(k) * .03))
        x = lerp(540 + OFFX[k] + (1 - fall) ** 2 * (700 if k % 2 else -700), 540, v)
        y = lerp(1000 + OFFY[k] - (1 - fall) ** 2 * 260, SLOT[k], v) - leave * 0
        w, h = lerp(850, 800, v), lerp(430, 60, v)
        c.save()
        c.translate(x - leave * 1100 * (1 if ROWS.index(k) % 2 else -1), y)
        c.rotate(lerp(TILT[k] + (1 - fall) * (30 if k % 2 else -30), 0, v))
        s = lerp(1.25 - .25 * fall, 1, v) * (land if v == 0 else 1)
        go = SPREAD + 2 * BEAT + ROWS.index(k) * BEAT / 2.6          # a ripple down the list, at reading pace
        s *= 1 + .065 * math.sin(math.pi * part(t, go, go + .42))
        c.scale(s, s)
        star = " *" if kind == "pickOne" and v > .5 else ""
        plan(c, 0, 0, w, h, name + star, col, lerp(104, 46, v), 1, lerp(1, .25, v) if k >= dealt - 3 or v > 0 else 0)
        c.restore()
    say(c, X8, "12 plans.", 124, 258, t, SPREAD + .1, TWICE - .2, colour=BLUE)
    say(c, X8, "Is yours here?", 112, 390, t, SPREAD + .5, TWICE - .2, colour=INK)
    say(c, X7, "* if you pick it as your extra", 46, 1392, t, SPREAD + .8, TWICE - .2, colour=MUTED)
    if t >= TWICE - .05:
        a = 1 - part(t, END - .05, END + .12)
        say(c, X8, "Paying for it", 120, 300, t, TWICE, END - .1, colour=INK)
        say(c, X8, "as well?", 120, 432, t, TWICE + .12, END - .1, colour=INK)
        year = smooth(part(t, TWICE + 2 * BEAT, TWICE + 3.6 * BEAT))
        s = spring(t - TWICE + .02, 18, .74) * (1 + .05 * math.sin(math.pi * year))
        c.save()
        c.translate(540, 930)
        c.scale(max(.01, s), max(.01, s))
        shadow(c, -450, -250, 900, 500, 80, .18 * a, 34, 24)
        round_rect(c, -450, -250, 900, 500, 80, paint(mix("#ffffff", ORANGE, part(year, .0, .5)), a))
        months = 1 + int(round(11 * year))
        write(c, X8, f"£{PRICE * months / 100:.2f}", 220, 0, -44, mix(INK, "#ffffff", part(year, 0, .5)), a, tracking=-.04)
        write(c, X7, "a month" if months == 1 else "a year" if months == 12 else f"{months} months", 84, 0, 136, mix(MUTED, "#ffffff", part(year, 0, .5)), a)
        c.restore()
    if t >= END:
        s = spring(t - END - .08, 16, .8)
        if s > 0:
            c.save()
            c.translate(540, 1010)
            c.scale(s, s)
            round_rect(c, -390, -100, 780, 200, 100, paint(BLUE))
            write(c, X8, "unbundle.uk", 112, 0, 0, "#ffffff")
            c.restore()
        say(c, X8, "See what your", 120, 640, t, END + .1, colour=INK)
        say(c, X8, "plans include", 120, 776, t, END + .2, colour=INK)
        say(c, X7, "Free. No sign-up. No bank linking.", 58, 1210, t, END + .45, colour=MUTED)
    return page.frame()


def samples(t):
    return 4 if BAR < t < SPREAD + 1 or TWICE - .2 < t < TWICE + .3 else 2


if __name__ == "__main__":
    main("twelve", scene, LENGTH, samples, "729.mp3", .0548 + 1 * BAR)
