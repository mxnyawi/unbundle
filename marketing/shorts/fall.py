"""Fall. A phone slips and breaks. Then the same fall again, onto the 12 UK bank accounts that come with phone insurance.

One rule: a mint card is an account, and only accounts catch the phone.
Accounts and prices: unbundle's catalogue, read from the live site on 26 December 2026.
"""
import json
from gu import *

CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE.parent / "mix/cat.json")).read_text())
PLANS = {p["id"]: p for p in CAT["plans"]}
ACC = sorted(((PLANS[e["from"]]["priceMonthly"], PLANS[e["from"]]["name"]) for e in CAT["edges"] if e["to"] == "phone-insurance" and e["kind"] == "included"), key=lambda a: (-a[0], a[1]))
print(ACC)
assert len(ACC) == 12 and ACC[-1][0] == 1200 and sum(a[0] == 1200 for a in ACC) == 3
BEAT = 60 / 128
BAR = 4 * BEAT
LENGTH = 9.5 * BAR
HIT, BACK, AGAIN, CATCH, CHEAP, TWICE, END = 1.5 * BAR, 2.5 * BAR, 3 * BAR, 4.75 * BAR, 6 * BAR, 7 * BAR, 8.1 * BAR
FLOOR, ROW = 1395, 60
DEAL = [AGAIN + .1 + k * BEAT / 2 for k in range(12)]        # from the bottom up, dearest first
TOP = FLOOR - 12 * ROW
rng = np.random.default_rng(4)
page = Page()
CRACK = sk.Path()
for k in range(11):
    a, r = k / 11 * 6.283 + rng.uniform(-.2, .2), 0
    x, y = 38, -120
    CRACK.moveTo(x, y)
    for s in range(6):
        r = rng.uniform(34, 74)
        a += rng.uniform(-.42, .42)
        x, y = x + r * math.cos(a), y + r * math.sin(a)
        CRACK.lineTo(x, y)


def phone(c, x, y, turn, roll, broken=0.0, s=1.0, reach=600):
    """The front, or the back once it has rolled over."""
    k = math.cos(roll)
    c.save()
    c.translate(x, y)
    c.rotate(turn)
    c.scale(max(.06, abs(k)) * s, s)
    w, h = 290, 590
    shadow(c, -w / 2, -h / 2, w, h, 50, .22, 30, 26)
    round_rect(c, -w / 2, -h / 2, w, h, 50, paint(NAVY))
    if k > 0:
        face = sk.Path()
        face.addRRect(sk.RRect.MakeRectXY(sk.Rect.MakeXYWH(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24), 40, 40))
        c.save()
        c.clipPath(face, doAntiAlias=True)
        c.drawPaint(sk.Paint(Shader=sk.GradientShader.MakeLinear([sk.Point(-140, -290), sk.Point(140, 290)], [argb("#7b8dff"), argb("#c9b8ff")])))
        write(c, X8, "09:41", 84, 0, -170, "#ffffff")
        for q in range(8):
            round_rect(c, -112 + (q % 4) * 60, 90 + (q // 4) * 64, 46, 46, 14, paint("#ffffff", .55))
        if broken > 0:
            c.save()
            c.clipRect(sk.Rect.MakeLTRB(38 - reach, -120 - reach, 38 + reach, -120 + reach))
            c.drawPath(CRACK, sk.Paint(AntiAlias=True, Color=argb("#ffffff", broken), Style=sk.Paint.kStroke_Style, StrokeWidth=5.5, StrokeJoin=sk.Paint.kRound_Join))
            c.restore()
            c.drawCircle(38, -120, 20, paint("#ffffff", broken * .8))
        c.restore()
        round_rect(c, -34, -h / 2 + 26, 68, 18, 9, paint(NAVY))
    else:
        round_rect(c, 20, -h / 2 + 26, 100, 150, 34, paint("#2b3052"))
        c.drawCircle(70, -h / 2 + 66, 25, paint("#5b638f"))
        c.drawCircle(70, -h / 2 + 128, 25, paint("#5b638f"))
    c.restore()


def fall(t):
    """Where the phone is on the first fall: slow in the air, then gravity."""
    if t < HIT:
        u = part(t, 0, HIT)
        d = .42 * u + .58 * u ** 7
        return 540 + 26 * math.sin(t * 1.3), lerp(730, FLOOR - 160, d), -24 + 114 * d + 10 * math.sin(t * 1.6), -.45 + .6 * math.sin(t * 1.25)
    b = t - HIT
    hop = 54 * math.exp(-b * 7) * abs(math.sin(b * 11))
    return 540, FLOOR - 160 - hop, 90 + 5 * math.exp(-b * 6) * math.sin(b * 22), 0.0


def scene(t, i):
    c = page.clear(LILAC)
    knock = 16 * math.exp(-(t - HIT) * 10) * math.sin((t - HIT) * 70) if t >= HIT else 0
    gone = smooth(part(t, END - .3, END + .05))
    c.save()
    c.translate(0, knock)
    if gone < 1:
        c.drawLine(110, FLOOR + 5, 970, FLOOR + 5, sk.Paint(AntiAlias=True, Color=argb("#c8c3da", 1 - gone), StrokeWidth=6, StrokeCap=sk.Paint.kRound_Cap))
    for k, (price, name) in enumerate(ACC):
        u = spring(t - DEAL[k], 17, .78)
        if u <= 0 or gone >= 1:
            continue
        y = FLOOR - ROW * (k + .5) - 3
        squash = 9 * (k / 11) * math.exp(-(t - CATCH) * 6) * math.sin((t - CATCH) * 19) if t > CATCH else 0
        side = 1 if k % 2 else -1
        if price == 1200 and CHEAP < t < TWICE:
            squash += 5 * math.sin((t - CHEAP) * 6.7 - (11 - k) * .9) * part(t, CHEAP, CHEAP + .3) * (1 - part(t, TWICE - .3, TWICE))
        x = 540 + (1 - u) * 1000 * side + gone * 1100 * side
        ask = CATCH + .35 + (11 - k) * BEAT / 3.4                 # a ripple down the list while it is read
        s = 1 + .035 * math.sin(math.pi * part(t, ask, ask + .4))
        low = price == 1200
        hot = smooth(part(t, CHEAP, CHEAP + .3)) * (1 - smooth(part(t, TWICE, TWICE + .3)))
        c.save()
        c.translate(x, y + squash)
        c.scale(s, s)
        shadow(c, -430, -26, 860, 52, 18, .10, 9, 6)
        round_rect(c, -430, -26, 860, 52, 18, paint(mix(BANK, "#ffffff" if not low else "#7fe0bf", hot)))
        ink = mix(NAVY, "#a4a7b8", hot * (not low))
        write(c, X7, name, 35, -404, 0, ink, 1, 0)
        write(c, X8, f"£{price / 100:.2f}".replace(".00", ""), 35, 404, 0, ink, 1, 1)
        c.restore()
    # the phone: down, broken, wound back, and down again
    lie = TOP - 84
    if t < BACK:
        x, y, turn, roll = fall(t)
        push = 1 + .10 * smooth(part(t, HIT + .1, BACK))        # closer, while the cracks keep running
        c.save()
        c.translate(540, FLOOR)
        c.scale(push, push)
        c.translate(-540, -FLOOR)
        phone(c, x, y, turn, roll, part(t, HIT, HIT + .06), 1, 90 + 330 * part(t, HIT, BACK - .1) ** .6)
        c.restore()
    elif t < AGAIN:
        w = HIT * (1 - smooth(part(t, BACK, AGAIN)))
        x, y, turn, roll = fall(min(w * 1.0, HIT - 1e-3))
        phone(c, x, y, turn, roll, 1 - part(t, BACK, BACK + .16))
    elif gone < 1:
        x0, y0, a0, r0 = fall(0)
        air = CATCH - .5
        y = keys(t, (AGAIN, y0), (air, 500), (CATCH, lie, lambda u: u * u))
        turn = keys(t, (AGAIN, a0), (air, 62), (CATCH, 90, lambda u: u))
        roll = keys(t, (AGAIN, r0), (air - .6, .55), (CATCH, 0))
        b = t - CATCH
        up = 44 * math.exp(-b * 4.2) * abs(math.sin(b * 7.5)) if b > 0 else 0
        phone(c, 540 + gone * 1000, y - up, turn + (3 * math.exp(-b * 5) * math.sin(b * 15) if b > 0 else 0), roll, 0, lerp(1, .56, smooth(part(t, AGAIN + .3, air))))
    c.restore()
    say(c, X8, "Who pays when this lands?", 66, 300, t, -1, HIT - .06, colour=NAVY)
    say(c, X8, "You do.", 66, 300, t, HIT + .12, BACK - .1, colour=NAVY)
    say(c, X8, "Now try it with one of these", 62, 300, t, BACK + .1, CATCH - .3, colour=NAVY)
    say(c, X8, "12 UK bank accounts come", 60, 262, t, CATCH + .1, CHEAP - .1, colour=NAVY)
    say(c, X8, "with phone insurance", 60, 334, t, CATCH + .25, CHEAP - .1, colour=NAVY)
    say(c, X8, "The cheapest cost £12 a month", 60, 300, t, CHEAP + .05, TWICE - .1, colour=NAVY)
    say(c, X8, "Got one already?", 60, 262, t, TWICE + .05, END - .2, colour=NAVY)
    say(c, X8, "Don’t pay for cover twice", 60, 334, t, TWICE + .3, END - .2, colour=BLUE)
    say(c, X7, "Monthly account fee. Limits and an excess can apply.", 34, 1446, t, CATCH + .3, END - .3, colour=MUTED)
    if t >= END:
        end_unbundle(c, t, END)
    return page.frame()


def samples(t):
    return 4 if HIT - .4 < t < HIT + .3 or BACK < t < CATCH + .3 or END - .3 < t < END + .1 else 2


if __name__ == "__main__":
    ev = [(HIT, "thud", .9), (HIT, "crack", .5), (BACK, "air", .5), (CATCH, "thud", .45), (CHEAP, "ping", .3, 4), (END, "ping", .25, 7)] + [(d + .05, "tick", .28) for d in DEAL]
    main("fall", scene, LENGTH, samples, score("fall", "160.mp3", .476 + 16 * BAR, LENGTH, ev), 0)
