"""Back. Which plan gives back more than it costs? Twelve UK plans float on one line, and let go.

One object: a waterline at no difference. Depth is the monthly price less what the plan's included extras cost bought alone,
to scale. Only extras marked "included" with a price of their own in unbundle's catalogue count, so no pick-one offer, trial
or new-customer deal is in it. Ten sink. Two come up. Prices checked 8 December 2026.
"""
import json
from act import *
from gu import *

BEAT = 60 / 120
GROUND, WATER, INK_, SOFT_, LINE_ = "#f4f7fd", "#d3e0fb", "#141c3d", "#55607f", "#8ea3dc"
CAT = json.loads(Path(os.environ.get("CATALOGUE", "/home/user/unbundle/data/catalogue.json")).read_text())
PLAN, PERK = {p["id"]: p for p in CAT["plans"]}, {p["id"]: p for p in CAT["perks"]}
price = lambda k: PLAN[k]["priceMonthly"] if k in PLAN else PERK[k]["directPriceMonthly"]     # noqa: E731


def inside(k):
    """What a plan includes, and what that includes in turn, as src/lib/reach.ts follows it."""
    got, todo = {}, [k]
    while todo:
        f = todo.pop()
        for e in CAT["edges"]:
            if e["from"] == f and e["kind"] == "included" and e["to"] not in got and e["to"] != k:
                got[e["to"]] = e
                todo += [e["to"]] if e["to"] in PLAN else []
    return got


GAIN = {}
for k, p in PLAN.items():
    if k in ("apple-one-family", "apple-one-premier"):       # they hold Apple Music for a family, and the catalogue prices only Individual
        assert any(e.get("tier") == "Family" for e in inside("apple-one-family").values())
        continue
    worth = sum(price(q) or 0 for q in inside(k))
    if p["priceMonthly"] and worth:
        GAIN[p["name"]] = worth - p["priceMonthly"]
        assert p["checkedAt"] == "2026-12-08" and all(e["checkedAt"] == "2026-12-08" for e in inside(k).values())
UP = [n for n, g_ in GAIN.items() if g_ > 0]
assert len(GAIN) == 12 and GAIN["Barclays Blue Rewards"] == 499 == 999 - 500 and GAIN["Apple One"] == 303 == 999 + 1199 - 1895 and len(UP) == 2
print({n: g_ / 100 for n, g_ in sorted(GAIN.items(), key=lambda q: -q[1])})
NAMES = ["BT TV Entertainment", "Sky Essential TV", "Virgin Media Max Volt", "Barclays Blue Rewards", "Sky Ultimate TV", "Monzo Max", "Virgin Media Entertainment",
         "Vodafone TV Essential", "EE TV Entertainment", "Sky Cinema", "Apple One", "Monzo Perks"]
assert sorted(NAMES) == sorted(GAIN)
TELL, GO, TWO, RISE, RISE2, IF, END = 5 * BEAT, 9 * BEAT, 19 * BEAT, 21.5 * BEAT, 26.5 * BEAT, 32 * BEAT, 36 * BEAT
LENGTH = END + 5.5 * BEAT
SINK = sorted((n for n in NAMES if n not in UP), key=lambda n: GAIN[n])
WHEN, t_ = {}, GO
for q, n in enumerate(SINK):
    WHEN[n] = t_
    t_ += (1 - .02 * q) * BEAT
WHEN["Apple One"], WHEN["Barclays Blue Rewards"] = RISE, RISE2
assert t_ < TWO + .1, t_
Y0, PX, R = 690, .46, 21                                     # the line, pixels to a penny, a dot
LEFT, RIGHT = 118, 580
COL = {"Monzo Perks": RIGHT, "Sky Cinema": LEFT, "Sky Essential TV": RIGHT, "Vodafone TV Essential": LEFT, "Sky Ultimate TV": RIGHT,
       "Monzo Max": LEFT, "BT TV Entertainment": LEFT, "EE TV Entertainment": RIGHT, "Virgin Media Entertainment": LEFT, "Virgin Media Max Volt": RIGHT,
       "Apple One": 640, "Barclays Blue Rewards": 118}
X = {n: 104 + 68 * q for q, n in enumerate(NAMES)}
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)
pounds = lambda g_: ("+" if g_ > 0 else "−") + f"£{abs(g_) / 100:.2f}"                        # noqa: E731


def wave(x, t):
    """The surface: a slow swell, and a ring out from each dot as it leaves."""
    y = 5 * math.sin(x * .009 + t * 1.7) + 3 * math.sin(x * .021 - t * 2.3)
    for n in NAMES:
        s = t - WHEN[n] - .08
        if 0 < s < 1.4:
            d = abs(x - X[n])
            y += 15 * math.exp(-s * 2.6) * math.exp(-((d - 430 * s) / 60) ** 2) * math.cos((d - 430 * s) / 26)
    y -= 46 * math.exp(-((x - 1500 * (t + .12)) / 170) ** 2)  # one swell passes under all of them as it opens
    return y


def spot(n, t):
    """x, y, how far its name has turned level."""
    x, y = X[n], Y0 + wave(X[n], t)
    s = t - WHEN[n]
    if s <= 0:
        return x, y, 0
    u = smooth(part(s, 0, .55))
    deep = min(-GAIN[n] * PX, 1150)                          # below 1,150 px it is out of the picture
    v = spring(s, 5.2 if n not in UP else 7, .74)
    return lerp(x, COL[n], u), lerp(y, Y0, u) + deep * v, u


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    if a > 0:
        p = sk.Path()
        xs = np.arange(-10, W + 20, 12)
        ys = [Y0 + wave(x, t) for x in xs]
        p.moveTo(-10, ys[0])
        for x, y in zip(xs, ys):
            p.lineTo(float(x), float(y))
        top = sk.Path(p)
        p.lineTo(W + 20, H)
        p.lineTo(-10, H)
        p.close()
        c.drawPath(p, sk.Paint(AntiAlias=True, Shader=sk.GradientShader.MakeLinear([sk.Point(0, Y0), sk.Point(0, 1500)], [argb(WATER, a), argb(mix(WATER, GROUND, .72), a)])))
        c.drawPath(top, sk.Paint(AntiAlias=True, Color=argb(LINE_, a), Style=sk.Paint.kStroke_Style, StrokeWidth=5))
        for n in NAMES:
            x, y, u = spot(n, t)
            low = 1 - smooth(part(y, 1400, 1476))            # the deepest go out of sight above the small print
            b = a * low
            if b <= 0:
                continue
            up = n in UP and t > WHEN[n]
            col = mix(INK_, BLUE, smooth(part(t, WHEN[n], WHEN[n] + .3)) if n in UP else 0)
            wait = n in UP and t < WHEN[n]                   # the last two are ringed while everyone wonders
            if wait and t > TWO:
                k = part((t - TWO) % 1.0, 0, 1)
                c.drawCircle(x, y, R + 34 * out(k, 2), sk.Paint(AntiAlias=True, Color=argb(INK_, a * .5 * (1 - k)), Style=sk.Paint.kStroke_Style, StrokeWidth=4))
            c.drawCircle(x, y, R * (1.25 if up else 1), paint(col, b))
            c.save()
            c.translate(x, y)
            c.rotate(lerp(-56, 0, u))
            nudge = u * (-8 if GAIN[n] == -701 else 8 if -903 < GAIN[n] < -900 else 0)          # two rows that sit close
            size = lerp(28, 40 if up else 33, u)
            write(c, X8 if up else X7, n, size, R + 14, nudge + lerp(0, -19 if not up else -22, u), col, b, align=0)
            if u > .3:
                write(c, X8, pounds(GAIN[n]), size, R + 14, nudge + (20 if not up else 24), col, b * part(u, .3, 1), align=0)
            c.restore()
        f = a * smooth(part(t, WHEN[SINK[3]] + 1.2, WHEN[SINK[3]] + 1.5))
        write(c, X7, f"Four more are deeper, down to {pounds(GAIN[SINK[0]])}", 30, 540, 1466, SOFT_, f)
    done = sum(t > WHEN[n] + .25 for n in SINK)
    say(c, X8, "Which plan gives back", 62, 222, t, -1, TELL - .1, colour=INK_)
    say(c, X8, "more than it costs?", 62, 296, t, -1, TELL - .1, colour=INK_)
    say(c, X8, "Costs more than its extras? It sinks.", 56, 232, t, TELL, GO - .1, colour=INK_)
    say(c, X7, "Extras at their own monthly price.", 42, 308, t, TELL + .4, GO - .1, colour=SOFT_)
    if GO - .1 < t < TWO + .05 and done:
        write(c, X8, f"{done} of 12 sink" if done > 1 else "1 of 12 sinks", 62, 540, 250, INK_, 1 - part(t, TWO - .1, TWO + .04))
    say(c, X8, "Two haven’t.", 62, 250, t, TWO + .05, RISE - .1, colour=INK_)
    say(c, X8, "Apple One, £18.95 a month", 58, 232, t, RISE, RISE2 - .1, colour=INK_)
    say(c, X7, "Apple Music and Apple TV alone: £21.98.", 42, 308, t, RISE + .3, RISE2 - .1, colour=SOFT_)
    say(c, X8, "Barclays Blue Rewards, £5.00 a month", 58, 222, t, RISE2, IF - .1, colour=INK_)
    say(c, X7, "Apple TV alone: £9.99.", 42, 294, t, RISE2 + .3, IF - .1, colour=SOFT_)
    say(c, X7, "You need to pay in £800 a month.", 42, 350, t, RISE2 + .7, IF - .1, colour=SOFT_)
    say(c, X8, "That’s if you’d buy the extras anyway.", 56, 232, t, IF, END - .1, colour=INK_)
    say(c, X7, "Would you?", 46, 308, t, IF + .6, END - .1, colour=SOFT_)
    say(c, X7, "Only extras with a price of their own count: not channels, broadband or insurance.", 27, 1536, t, .5, END - .1, colour=SOFT_)
    say(c, X7, "Monthly prices, checked 8 December 2026 on each company’s own site.", 27, 1576, t, .6, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        x, y, _ = spot("Barclays Blue Rewards", END)
        home(c, t, END, x, y, R * 1.25, ADDRESS, 8, "#ffffff", mix(BLUE, "#ffffff", smooth(part(t, END + .3, END + .44))))
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if t < 1 or GO < t < TWO + .5 or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(.05, "air", .3)] + [(WHEN[n], "thud", .3) for n in SINK] + [(TWO + .05, "air", .3)]
    ev += [(RISE + .1, "ping", .36, 4), (RISE2 + .1, "ping", .38, 6), (IF, "thud", .35), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print("length", round(LENGTH, 2))
    main("back", scene, LENGTH, samples, "" if looking else score("back", "942.mp3", .0015 + 10 * 4 * BEAT, LENGTH, ev), 0)
