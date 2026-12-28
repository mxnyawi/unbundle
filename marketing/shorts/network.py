"""Network. One phone, four networks. Swipe to yours, and what the plan includes comes out of the phone.

One rule: only what a plan includes for as long as you are on it comes out. Free trials do not.
Plans: unbundle's live catalogue, checked 26 December 2026. No network's or service's own colours or logos.
"""
import json
from gu import *

CAT = json.loads(Path(os.environ.get("CATALOGUE", HERE / "cat-live.json")).read_text())
EDGE = {(e["from"], e["to"]): e for e in CAT["edges"]}
NETS = [("EE", "On an All Rounder plan, pick one", "ee-all-rounder", [("Netflix", "with adverts", "netflix"), ("Apple Music", "", "apple-music"), ("Apple TV", "", "apple-tv-plus")], "#f6d3e2"),
        ("O2", "On an Ultimate plan, pick one", "o2-ultimate-plan", [("Disney+", "Premium", "disney-plus"), ("Amazon Prime", "", "amazon-prime")], "#d9d2ff"),
        ("Three", "On a Complete plan, included", "three-complete-sim-24m", [("Paramount+", "Standard", "paramount-plus")], "#bfeedd"),
        ("Vodafone", "On an Entertainment plan, pick one", "vodafone-entertainment-plan", [("Disney+", "Standard", "disney-plus"), ("Amazon Prime", "", "amazon-prime")], "#cfe6ff")]
for net, line, plan, things, _ in NETS:
    for name, tier, perk in things:
        e = EDGE[(plan, perk)]
        assert e["kind"] == ("included" if "included" in line else "pickOne") and e["checkedAt"] == "2026-12-26", e
        assert not tier or tier in (e.get("tier") or ""), (e, tier)
BEAT = 60 / 118
LENGTH = 38 * BEAT
AT = [5 * BEAT + k * 6 * BEAT for k in range(4)]
ASK, END = 29 * BEAT, 33 * BEAT
PX, PY, PW, PH = 540, 1090, 400, 640
page = Page()


def slide(t):
    """Which network's screen shows: 0 to 3, and a quick look at all four before the first."""
    return keys(t, (0, 0), (1.1 * BEAT, 0), (1.5 * BEAT, 1), (2.1 * BEAT, 1), (2.5 * BEAT, 2), (3.1 * BEAT, 2), (3.5 * BEAT, 3), (4.4 * BEAT, 3), (AT[0], 0), (AT[1] - .32, 0), (AT[1], 1), (AT[2] - .32, 1), (AT[2], 2), (AT[3] - .32, 2), (AT[3], 3))


def tile(c, x, y, k, name, tier, a):
    if k <= 0:
        return
    w, h = 304, 176
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    shadow(c, -w / 2, -h / 2, w, h, 44, .17 * a, 20, 14)
    round_rect(c, -w / 2, -h / 2, w, h, 44, paint("#ffffff", a))
    write(c, X8, name, min(50, 50 * (w - 44) / width(X8, name, 50)), 0, -20 if tier else 0, NAVY, a)
    if tier:
        write(c, X7, tier, 34, 0, 36, MUTED, a)
    c.restore()


def scene(t, i):
    c = page.clear(LILAC)
    gone = smooth(part(t, END - .3, END + .05))
    s = slide(t)
    drop = 1300 * gone
    # the phone, which leans a little into each swipe
    lean = (slide(t + .03) - slide(t - .03)) * -9
    low = smooth(part(t, ASK - .35, ASK + .15))
    nudge = (1 - .16 * low) * (1 + .02 * sum(math.exp(-(t - a - .1) * 8) for a in AT if t > a + .1))
    c.save()
    c.translate(PX, PY + 74 * low + 6 * math.sin(t * 2) + drop)
    c.rotate(max(-6, min(6, lean)))
    c.scale(nudge, nudge)
    shadow(c, -PW / 2, -PH / 2, PW, PH, 76, .30, 34, 30)
    round_rect(c, -PW / 2, -PH / 2, PW, PH, 76, paint(NAVY))
    c.save()
    c.clipRRect(sk.RRect.MakeRectXY(sk.Rect.MakeXYWH(-PW / 2 + 16, -PH / 2 + 16, PW - 32, PH - 32), 62, 62), True)
    for k, (net, _, _, _, col) in enumerate(NETS):
        x = (k - s) * (PW - 32)
        if abs(x) < PW:
            c.drawRect(sk.Rect.MakeXYWH(x - (PW - 32) / 2 - 1, -PH / 2, PW - 30, PH), paint(col))
            write(c, X8, net, min(104, 104 * 320 / width(X8, net, 104)), x, 10, NAVY)
            write(c, X7, "your network?", 36, x, 96, MUTED)
    c.restore()
    round_rect(c, -54, -PH / 2 + 34, 108, 26, 13, paint(NAVY))
    for k in range(4):
        on = max(0, 1 - abs(s - k))
        round_rect(c, (k - 1.5) * 32 - 7 - 5 * on, PH / 2 - 66, 14 + 10 * on, 14, 7, paint(NAVY, .25 + .75 * on))
    c.restore()
    # what comes out of it
    for k, (net, line, _, things, _) in enumerate(NETS):
        off = (AT[k + 1] if k < 3 else ASK) - .42
        for q, (name, tier, _) in enumerate(things):
            u = spring(t - AT[k] - .3 - q * BEAT / 2, 14, .68)
            back = smooth(part(t, off, off + .3))
            u *= 1 - back
            x = PX + (q - (len(things) - 1) / 2) * 330
            y = 610 + (18 * abs(q - 1) if len(things) == 3 else 0) + 7 * math.sin(t * 2.4 + q * 1.3)
            tile(c, lerp(PX, x, u), lerp(PY - 200, y, u), lerp(.2, 1, min(1, u)) if u > .02 else 0, name, tier, min(1, u * 3))
        say(c, X8, net + "?", 76, 290, t, AT[k] + .02, off + .1, colour=NAVY)
        say(c, X7, line, 46, 384, t, AT[k] + .22, off + .1, colour=BLUE)
    say(c, X8, "What comes with", 80, 290, t, -1, AT[0] - .15, colour=NAVY)
    say(c, X8, "your phone network?", 80, 386, t, -1, AT[0] - .15, colour=NAVY)
    say(c, X8, "Still paying for one of these?", 66, 290, t, ASK + .02, END - .25, colour=NAVY)
    say(c, X7, "Check before the next bill", 46, 384, t, ASK + .4, END - .25, colour=BLUE)
    for q, (name, tier) in enumerate((("Netflix", ""), ("Disney+", ""), ("Amazon Prime", ""), ("Apple Music", ""), ("Apple TV", ""), ("Paramount+", ""))):
        u = spring(t - ASK - .1 - q * BEAT / 3, 15, .7)
        if u > 0 and gone < 1:
            x, y = PX + (q % 3 - 1) * 330, (560, 752)[q // 3] - drop * .2 + 6 * math.sin(t * 2.4 + q)
            tile(c, lerp(PX, x, u), lerp(PY - 200, y, u) + drop, lerp(.2, .94, min(1, u)), name, tier, min(1, u * 3))
    say(c, X7, "Some plans only. Checked 26 December 2026", 36, 1462, t, .3, END - .3, colour=MUTED)
    if t >= END:
        end_unbundle(c, t, END)
    return page.frame()


def samples(t):
    return 4 if t < AT[0] + .1 or any(a - .4 < t < a + .7 for a in AT) or ASK - .4 < t < ASK + 1 or END - .3 < t < END + .1 else 2


if __name__ == "__main__":
    ev = [(q * BEAT, "tick", .2) for q in (1.4, 2.4, 3.4)] + [(a - .22, "air", .22) for a in AT] + [(AT[k] + .34 + q * BEAT / 2, "ping", .2, q * 2 + 2) for k, n in enumerate(NETS) for q in range(len(n[3]))] + [(ASK + .14 + q * BEAT / 3, "ping", .18, q + 1) for q in range(6)] + [(END, "ping", .25, 7)]
    main("network", scene, LENGTH, samples, score("network", "115.mp3", .0298 + 34 * 4 * BEAT, LENGTH, ev) if len(sys.argv) < 2 or sys.argv[1] != "look" else "x", 0)
