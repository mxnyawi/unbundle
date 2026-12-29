"""Odd. Three of these come with something you already pay for. Which one doesn't?

One object: four discs that change their names three times. The three that come with it light up and the odd one drops out.
Data: unbundle's data/catalogue.json, checked 8 December 2026. "Comes with" is included, or one of the extras you can pick.
"""
import json

from act import *
from gu import *

BEAT = .5
GROUND, INK_, SOFT_, OK, GONE = "#dff5ec", "#10233a", "#4d6a70", BLUE, "#a8c6bd"
CAT = json.loads(Path(os.environ.get("CATALOGUE", "/home/user/unbundle/data/catalogue.json")).read_text())
KIND = {p["id"]: p["kind"] for p in CAT["providers"]}
PLAN = {p["id"]: p for p in CAT["plans"]}
ROUNDS = [("Three come with a UK bank account.", [("Apple TV", "apple-tv-plus"), ("Netflix", "netflix"), ("Railcard", "railcard"), ("Breakdown cover", "breakdown-cover")], 1, "Netflix. None of the 11 banks we list."),
          ("Three come with a UK phone plan.", [("Disney+", "disney-plus"), ("Netflix", "netflix"), ("Apple Music", "apple-music"), ("Phone insurance", "phone-insurance")], 3, "Phone insurance. It’s banks that add it."),
          ("Three come with Monzo Perks.", [("Greggs treat", "greggs-treat"), ("Cinema ticket", "cinema-tickets"), ("Travel insurance", "travel-insurance"), ("Uber One", "uber-one")], 2, "Travel insurance. That’s Monzo Max.")]


def comes(perk, test):
    return any(e["to"] == perk and e["kind"] in ("included", "pickOne") and test(PLAN[e["from"]]) for e in CAT["edges"] if e["from"] in PLAN)


TESTS = [lambda p: KIND[p["providerId"]] == "bank", lambda p: KIND[p["providerId"]] == "mobile", lambda p: p["id"] == "monzo-perks"]
for (_, four, wrong, _), test in zip(ROUNDS, TESTS):
    assert [comes(k, test) for _, k in four] == [n != wrong for n in range(4)], [(n, comes(k, test)) for n, k in four]
assert sum(k == "bank" for k in KIND.values()) == 11 and any(e["from"] == "monzo-max" and e["to"] == "travel-insurance" for e in CAT["edges"])
assert all(e["checkedAt"] == "2026-12-08" for e in CAT["edges"] if e["to"] in {k for r in ROUNDS for _, k in r[1]})
IN = [k * BEAT for k in (0, 12, 22.5)]
TELL = [k * BEAT for k in (7, 17.7, 28)]
SCORE, END = 32.5 * BEAT, 36 * BEAT
LENGTH = END + 5.5 * BEAT
R = 212
SPOT = [(296, 640), (784, 640), (296, 1128), (784, 1128)]
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)
page = Page()


def lines(text):
    w = text.split()
    return w if len(w) > 1 else [text]


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    n = sum(t >= x for x in IN) - 1
    _, four, wrong, _ = ROUNDS[n]
    if a > 0:
        for k, (name, _) in enumerate(four):
            x, y = SPOT[k]
            back = t - IN[n] - .06 * k                       # the discs turn over to their new names
            turn = abs(math.cos(math.pi * part(back, 0, .4))) if n and back < .4 else 1
            told = smooth(part(t, TELL[n] + .05 * k, TELL[n] + .05 * k + .22))
            again = 1
            wob = 1 + .018 * math.sin(t * 5 + k * 1.7) * (1 - told)
            al, col = a, mix(INK_, OK, told)
            text_n, col_old = name, None
            if n and back < .2:                              # still showing the last round
                text_n = ROUNDS[n - 1][1][k][0]
                col = OK if k != ROUNDS[n - 1][2] else INK_
                again = 0 if k == ROUNDS[n - 1][2] else 1
            if k == wrong and t >= TELL[n]:
                u = t - TELL[n]
                col = mix(INK_, GONE, smooth(part(u, 0, .2)))
                y += 150 * u - 420 * u + 1900 * u * u / 2 * 1.6
                x += (60 if k % 2 else -60) * u
                if y > 2250:
                    again = 0
            if k == wrong and n and back < .2:
                pass
            if not again:
                continue
            c.save()
            c.translate(x, y)
            c.scale(max(.03, turn) * wob, wob)
            c.drawCircle(0, 0, R, paint(col, al))
            ls = lines(text_n)
            size = min(74, 74 * 344 / max(width(X8, w, 74) for w in ls))
            for q, w in enumerate(ls):
                write(c, X8, w, size, 0, (q - (len(ls) - 1) / 2) * size * 1.06, "#ffffff", al)
            c.restore()
    for k, (line, _, _, why) in enumerate(ROUNDS):
        off = (IN[k + 1] if k < 2 else SCORE) - .12
        say(c, X8, "Which one’s the odd one out?", 62, 230, t, IN[k] - (1 if k == 0 else 0), TELL[k] - .12, colour=INK_)
        say(c, X7, line, 46, 310, t, IN[k] + .3, TELL[k] - .12, colour=SOFT_)
        head, rest = why.split(". ", 1)
        say(c, X8, head + ".", 70, 230, t, TELL[k] + .1, off, colour=INK_)
        say(c, X7, rest, 46, 312, t, TELL[k] + .45, off, colour=SOFT_)
    say(c, X8, "How many did you get?", 66, 230, t, SCORE, END - .1, colour=INK_)
    say(c, X7, "Which one do you already have?", 46, 312, t, SCORE + .5, END - .1, colour=SOFT_)
    say(c, X7, "Included, or one you can pick, with at least one plan. Terms apply.", 27, 1536, t, .5, END - .1, colour=SOFT_, wide=960)
    say(c, X7, "Checked 8 December 2026 on each company’s own site. 51 UK plans we list.", 27, 1576, t, .6, END - .1, colour=SOFT_, wide=960)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save(); c.translate(540, 940); c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        home(c, t, END, *SPOT[0], 60, ADDRESS, 8, "#ffffff", mix(BLUE, "#ffffff", smooth(part(t, END + .3, END + .44))))
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 4 if any(x < t < x + .9 for x in TELL) or END < t < END + .6 else 3 if any(x < t < x + .6 for x in IN[1:]) else 2


if __name__ == "__main__":
    assert len(PLAN) == 51
    ev = [(x + .1, "air", .35) for x in IN[1:]] + [(x, "ping", .32, 4 + n) for n, x in enumerate(TELL)] + [(x + .02, "thud", .35) for x in TELL]
    ev += [(x + k * BEAT, "tick", .2) for x in IN for k in (3, 3.5, 4, 4.5)] + [(SCORE, "ping", .28, 8), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    main("odd", scene, LENGTH, samples, "" if looking else score("odd", "942.mp3", .0015 + 34 * 4 * BEAT, LENGTH, ev), 0)
