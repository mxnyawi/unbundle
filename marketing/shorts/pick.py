"""Pick. Your phone plan may let you pick one extra. Did you? One tree, four boughs, and one fruit off each.

One object: a tree. A bough is a plan with a choice, a fruit is something you can choose. The camera climbs from the plan
with two to the plan with five, stops while the viewer picks, then one falls and its price alone is read out.
Every fruit is a "pickOne" link in unbundle's catalogue. A price is shown only when the catalogue has one for that very
tier: not for Disney+ Standard or Premium, Netflix Premium, TNT Sports, Cafeyn or Google's AI plans. Checked 8 December 2026.
"""
import json
from act import *
from gu import *

B = 120 / 155                                                # the track's slow beat
GROUND, INK_, SOFT_, WOOD = "#e9f3f1", "#141c3d", "#516077", "#24305c"
CAT = json.loads(Path(os.environ.get("CATALOGUE", "/home/user/unbundle/data/catalogue.json")).read_text())
PLAN, PERK = {p["id"]: p for p in CAT["plans"]}, {p["id"]: p for p in CAT["perks"]}
money = lambda k: PLAN[k]["priceMonthly"] if k in PLAN else PERK[k]["directPriceMonthly"]     # noqa: E731
SAME_TIER = {"amazon-prime", "apple-music", "apple-tv-plus", "apple-one", "xbox-game-pass-ultimate"}     # and Netflix only as Standard with adverts


def options(plan):
    r = {}
    for e in CAT["edges"]:
        if e["from"] == plan and e["kind"] == "pickOne":
            assert e["checkedAt"] == "2026-12-08" and e.get("picks", 1) == 1
            ok = e["to"] in SAME_TIER or (e["to"] == "netflix" and e.get("tier") == "Standard with adverts")
            r[e["to"]] = (e.get("tier"), money(e["to"]) if ok else None)
    return r


#        plan, side, height of its bough, what hangs there from the trunk outwards (id, name in lines, length of stem), which one we take
BOUGHS = [("vodafone-entertainment-plan", 1, 1120, [("disney-plus", ("Disney+", "Standard"), 62), ("amazon-prime", ("Amazon", "Prime"), 74)], "amazon-prime"),
          ("o2-ultimate-plan", -1, 980, [("cafeyn", ("Cafeyn",), 56), ("amazon-prime", ("Amazon", "Prime"), 84), ("disney-plus", ("Disney+", "Premium"), 60)], "amazon-prime"),
          ("ee-all-rounder", 1, 760, [("google-ai-plus-2tb", ("Google AI", "Plus"), 54), ("apple-music", ("Apple", "Music"), 86), ("netflix", ("Netflix", "with adverts"), 56), ("apple-tv-plus", ("Apple TV",), 78)], "apple-music"),
          ("ee-full-works", -1, 560, [("tnt-sports", ("TNT", "Sports"), 60), ("netflix", ("Netflix", "Premium"), 104), ("apple-one", ("Apple", "One"), 60), ("google-ai-pro", ("Google", "AI Pro"), 106), ("xbox-game-pass-ultimate", ("Xbox Game", "Pass Ultimate"), 58)], "apple-one")]
for plan, _, _, hang, take in BOUGHS:
    o = options(plan)
    assert set(o) == {h[0] for h in hang}, (plan, o)
    assert o[take][1] == max(p for _, p in o.values() if p)
assert options("ee-full-works") == options("ee-full-works-plus")
assert [options(b[0])[b[4]][1] for b in BOUGHS] == [899, 899, 1199, 1895]
assert {e["from"] for e in CAT["edges"] if e["kind"] == "pickOne"} == {b[0] for b in BOUGHS} | {"ee-full-works-plus"}
ON = [2.6 * B, 6.1 * B, 9.9 * B, 14.2 * B]
TAKE = [ON[0] + 1.6 * B, ON[1] + 1.8 * B, ON[2] + 2.2 * B, ON[3] + 2.5 * B]
BACK, END = 18.9 * B, 22 * B
LENGTH = END + 4.2 * B
NEXT = ON[1:] + [BACK]
FLOOR, R, REACH = 1424, 31, 500
page = Page()
ADDRESS = place(X8, "unbundle.uk", 92, 540, 970)


def camera(t):
    """The middle of what is seen, and how close."""
    wide = (540, 930, 1.0)
    stops = [(-1, wide)] + [(o, (540 + s * 262, y + (92 if len(h) < 5 else 104), 1.88)) for o, (_, s, y, h, _) in zip(ON, BOUGHS)] + [(BACK, wide)]
    x, y, z = stops[0][1]
    for at, (x1, y1, z1) in stops[1:]:
        u = smooth(part(t, at - .3, at + .6))
        x, y, z = lerp(x, x1, u), lerp(y, y1, u), math.exp(lerp(math.log(z), math.log(z1), u))
    return x, y, z


def bough(k, t):
    """Its three points, with the end hung lower by what it carries: it springs up when one comes off."""
    _, s, y, hang, _ = BOUGHS[k]
    load = 13 * len(hang)
    off = t - TAKE[k]
    if off > 0:
        load -= 34 * (1 - math.exp(-3.2 * off) * math.cos(11 * off))
    load += 3 * math.sin(t * 1.3 + k)
    return (540, y + 46), (540 + s * REACH * .4, y - 42), (540 + s * REACH, y + load)


def on_bough(k, u, t):
    (x0, y0), (x1, y1), (x2, y2) = bough(k, t)
    return (1 - u) ** 2 * x0 + 2 * u * (1 - u) * x1 + u * u * x2, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * y1 + u * u * y2


def seat(k, q, t):
    """Where the fruit hangs: its knot on the bough and its middle."""
    hang = BOUGHS[k][3]
    n = len(hang)
    u = {2: (.46, .86), 3: (.32, .62, .92), 4: (.27, .5, .73, .95), 5: (.2, .39, .58, .77, .955)}[n][q]
    x, y = on_bough(k, u, t)
    swing = math.radians(2.6 * math.sin(t * 2.1 + k * 1.7 + q * 1.1) + 7 * math.exp(-max(0, t - TAKE[k]) * 2.2) * math.sin(8 * (t - TAKE[k])) * (t > TAKE[k]))
    long = hang[q][2]
    return (x, y), (x + long * math.sin(swing), y + long * math.cos(swing)), swing


def limb(colour, a, w):
    return sk.Paint(AntiAlias=True, Color=argb(colour, a), Style=sk.Paint.kStroke_Style, StrokeWidth=w, StrokeCap=sk.Paint.kRound_Cap)


def focus(k, t):
    """1 when this bough is the one we look at, or the whole tree is in view."""
    wide = max(1 - smooth(part(t, ON[0] - .3, ON[0] + .2)), smooth(part(t, BACK - .1, BACK + .5)))
    return max(wide, smooth(part(t, ON[k] - .25, ON[k] + .25)) * (1 - smooth(part(t, NEXT[k] - .25, NEXT[k] + .15))))


def fallen(k, t):
    """The one we take: it stretches, lets go, drops and rests on the ground."""
    q = [h[0] for h in BOUGHS[k][3]].index(BOUGHS[k][4])
    s = t - TAKE[k]
    _, (x, y), _ = seat(k, q, min(t, TAKE[k]))
    x, rest = x + [0, -64, 0, 60][k] * min(1, max(0, s)), FLOOR - R
    fall = y + 1100 * max(0, s) ** 2
    hit = math.sqrt((rest - y) / 1100)
    if s > hit:
        b = s - hit
        fall = rest - abs(46 * math.sin(b * 9)) * math.exp(-b * 4.2)
    return x, fall


def scene(t, i):
    c = page.clear(GROUND)
    a = 1 - smooth(part(t, END - .1, END + .3))
    cx, cy, z = camera(t)
    if a > 0:
        c.save()
        c.translate(540, 920)
        c.scale(z, z)
        c.translate(-cx, -cy)
        c.drawLine(70, FLOOR, 1010, FLOOR, limb(WOOD, a * .35, 5))
        for k, (plan, s, y, hang, take) in enumerate(BOUGHS):
            f = a * (.1 + .9 * focus(k, t))
            up, low = [], []
            for q in range(25):                              # thick at the trunk, thin at the tip
                w = lerp(9, 2.6, q / 24)
                x, y_ = on_bough(k, q / 24, t)
                up.append(sk.Point(x, y_ - w))
                low.append(sk.Point(x, y_ + w))
            p = sk.Path()
            p.addPoly(up + low[::-1], True)
            c.drawPath(p, paint(mix(GROUND, WOOD, f / max(a, .001)), a))
            close = smooth(part(t, ON[k] - .1, ON[k] + .4)) * (1 - smooth(part(t, NEXT[k] - .3, NEXT[k])))
            opt = options(plan)
            for q, (what, name, long) in enumerate(hang):
                gone = what == take and t > TAKE[k]
                knot, mid, _ = seat(k, q, t)
                if gone:
                    mid = fallen(k, t)
                    e = (lerp(knot[0], knot[0] + 2, .5), knot[1] + 16)
                    c.drawLine(*knot, *e, limb(WOOD, f, 3.4))
                else:
                    c.drawLine(*knot, mid[0], mid[1] - R + 3, limb(WOOD, f, 3.4))
                full = f if not gone else a * max(f / max(a, .001), smooth(part(t, BACK, BACK + .4)))
                chosen = smooth(part(t, TAKE[k] - .28, TAKE[k])) if what == take else 0
                c.drawCircle(*mid, R * (1 + .16 * chosen * (1 - part(t, TAKE[k] + .5, TAKE[k] + .9))), paint(BLUE, full))
                if close > 0:
                    b = a * close 
                    b *= 1 if t < TAKE[k] or what == take else 1 - .45 * smooth(part(t, TAKE[k], TAKE[k] + .4))
                    yy = mid[1] + R + 18
                    for line_ in name:
                        write(c, X7, line_, 17.5, mid[0], yy, INK_, b)
                        yy += 20
                    if opt[what][1]:
                        write(c, X8, f"£{opt[what][1] / 100:.2f}", 20, mid[0], yy + 3, BLUE, b)
        trunk = sk.Path()                                    # over the boughs, so that none shows through it
        trunk.moveTo(488, FLOOR)
        trunk.quadTo(524, FLOOR - 30, 527, FLOOR - 190)
        trunk.lineTo(531, 612)
        trunk.quadTo(532, 596, 541, 597)
        trunk.quadTo(549, 598, 549, 612)
        trunk.lineTo(553, FLOOR - 190)
        trunk.quadTo(556, FLOOR - 30, 592, FLOOR)
        trunk.close()
        c.drawPath(trunk, paint(WOOD, a))
        c.restore()
        for y0, y1, box in ((430, 340, (0, 0, W, 430)), (1430, 1500, (0, 1430, W, H))):      # the ground's own colour behind the words
            v = a * smooth(part(z, 1.1, 1.6))
            if v > 0:
                c.drawRect(sk.Rect.MakeLTRB(*box), sk.Paint(Shader=sk.GradientShader.MakeLinear([sk.Point(0, y0), sk.Point(0, y1)], [argb(GROUND, 0), argb(GROUND, v)])))
    say(c, X8, "Your phone plan may let you", 60, 222, t, -1, ON[0] - .25, colour=INK_)
    say(c, X8, "pick one extra. Did you?", 60, 294, t, -1, ON[0] - .25, colour=INK_)
    HEAD = [("Vodafone Entertainment", "Pick one of two when you sign up.", "Amazon Prime alone: £8.99 a month."),
            ("O2 Ultimate", "Pick one. Here are three of them.", "Amazon Prime alone: £8.99 a month."),
            ("EE All Rounder", "Pick one of four.", "Apple Music alone: £11.99 a month."),
            ("EE Full Works", "Pick one of five.", "Apple One alone: £18.95 a month.")]
    for (name, ask, tell), on, take, off in zip(HEAD, ON, TAKE, NEXT):
        say(c, X8, name, 62, 226, t, on - .05, off - .25, colour=INK_)
        say(c, X7, ask, 44, 304, t, on + .2, take - .1, colour=SOFT_)
        say(c, X8, tell, 46, 304, t, take + .05, off - .25, colour=BLUE)
    say(c, X8, "Which one did you pick?", 62, 226, t, BACK, END - .1, colour=INK_)
    say(c, X7, "Is it one you’re paying for as well?", 44, 304, t, BACK + .7, END - .1, colour=SOFT_)
    say(c, X7, "Prices are for a month of each bought alone, where we have one. Terms apply.", 27, 1536, t, .5, END - .1, colour=SOFT_)
    say(c, X7, "Checked 8 December 2026 on each company’s own site.", 27, 1576, t, .6, END - .1, colour=SOFT_)
    if t >= END:
        u = spring(t - END - .22, 16, .8)
        if u > 0:
            c.save()
            c.translate(540, 940)
            c.scale(u, u)
            round_rect(c, -340, -92, 680, 184, 92, paint(BLUE))
            c.restore()
        x, y = fallen(3, END)
        home(c, t, END, x + 0, y - 10, R, ADDRESS, 8, "#ffffff", mix(BLUE, "#ffffff", smooth(part(t, END + .3, END + .44))))
        say(c, X8, "See what your plans include", 54, 740, t, END + .4, colour=INK_)
        say(c, X7, "Free. No sign-up. No bank linking.", 42, 1110, t, END + .55, colour=SOFT_)
    return page.frame()


def samples(t):
    return 3 if any(o - .3 < t < o + .6 for o in ON + [BACK]) or any(k < t < k + 1 for k in TAKE) or END < t < END + .6 else 2


if __name__ == "__main__":
    ev = [(o, "air", .26) for o in ON] + [(k, "tick", .4) for k in TAKE] + [(k + .5, "ping", .34, 1 + 2 * q) for q, k in enumerate(TAKE)]
    ev += [(BACK, "air", .3), (END + .5, "ping", .3, 7)]
    looking = len(sys.argv) > 1 and sys.argv[1] == "look"
    print("length", round(LENGTH, 2), [round(x, 2) for x in ON + TAKE + [BACK, END]])
    main("pick", scene, LENGTH, samples, "" if looking else score("pick", "780.mp3", .2215 + 44 * B, LENGTH, ev), 0)
