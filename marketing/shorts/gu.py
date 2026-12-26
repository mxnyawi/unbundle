"""What the unbundle and Gornaal shorts share: their colours and type, the end cards, and small made sounds laid over the music."""
from kit import *

X8, X7 = "Figtree-800.ttf", "Figtree-700.ttf"
LILAC, NAVY, MUTED, BLUE, WIN = "#f3f1fb", "#191c33", "#5a5f78", "#2e4bff", "#0b7a4b"
BANK, PHONE, OWN = "#bfeedd", "#d9d2ff", "#cfe6ff"
SERIF, ITAL, SANS, BODY = "Newsreader-600.ttf", "Newsreader-600i.ttf", "Inter-SemiBold.otf", "Inter-Medium.otf"
PAPER, INK, SOFT, GREEN = "#F6F5F2", "#16181D", "#4D525C", "#1E6B50"
SR = 48000


def pill(c, t, at, text, font, y, fill, size=84):
    u = spring(t - at, 16, .8)
    if u > 0:
        w = width(font, text, size) + 130
        c.save()
        c.translate(540, y)
        c.scale(u, u)
        round_rect(c, -w / 2, -78, w, 156, 78, paint(fill))
        write(c, font, text, size, 0, 0, "#ffffff")
        c.restore()


def end_unbundle(c, t, at):
    say(c, X8, "See what your", 80, 700, t, at + .1, colour=NAVY)
    say(c, X8, "plans include", 80, 792, t, at + .2, colour=NAVY)
    pill(c, t, at + .08, "unbundle.uk", X8, 990, BLUE)
    say(c, X7, "Free. No sign-up. No bank linking.", 44, 1150, t, at + .4, colour=MUTED)


def end_gornaal(c, t, at):
    say(c, SERIF, "Know who owns", 84, 700, t, at + .1, colour=INK)
    say(c, ITAL, "the news you read.", 84, 796, t, at + .2, colour=GREEN)
    pill(c, t, at + .08, "gornaal.com", SANS, 990, GREEN, 78)
    say(c, BODY, "Free. No ads. No account.", 44, 1150, t, at + .4, colour=SOFT)


def tone(f, d, decay, parts=((1, 1),)):
    x = np.arange(int(d * SR)) / SR
    return sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-x * decay * m ** .5) for m, a in parts) * np.minimum(1, x / .003)


def noise(d, decay, low, high, seed=3):
    from scipy.signal import butter, sosfilt
    x = np.arange(int(d * SR)) / SR
    return sosfilt(butter(2, [low, high], "band", fs=SR, output="sos"), np.random.default_rng(seed).normal(0, 1, len(x))) * np.exp(-x * decay) * np.minimum(1, x / .002)


def sound(kind, v=0):
    if kind == "ping":                                       # a soft bell, v steps up a pentatonic scale
        return tone(523.25 * 2 ** ((12 * (v // 5) + (0, 2, 4, 7, 9)[v % 5]) / 12), 1.1, 5.5, ((1, .7), (2, .22), (3.01, .08)))
    if kind == "tick":
        return noise(.05, 110, 1800, 6500) * 1.5
    if kind == "beep":
        return tone(1180, .15, 3, ((1, .6), (2, .2))) * np.minimum(1, np.linspace(9, 0, int(.15 * SR)))
    if kind == "thud":
        x = np.arange(int(.4 * SR)) / SR
        return np.sin(2 * np.pi * (52 * x + 6 * (1 - np.exp(-x * 26)))) * np.exp(-x * 11) + .4 * noise(.4, 45, 200, 1800)[:len(x)]
    if kind == "crack":
        a = np.zeros(int(.35 * SR))
        for k, at in enumerate((0, .018, .05, .085, .15)):
            n = noise(.09, 60, 2500, 11000, k)
            a[int(at * SR):int(at * SR) + len(n)] += n * (1 - k * .15)
        return a
    n = noise(.45, 0, 300, 2600, 9)                          # a breath of air
    return n * np.sin(np.linspace(0, np.pi, len(n))) ** 2 * .7


def score(name, track, start, length, events):
    """The music with the film's own sounds on top, and the music a little lower under each of them."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(start), "-t", str(length + 1.5), "-i", HERE / track, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], check=True, capture_output=True).stdout
    m = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    fxs, dip = np.zeros(len(m)), np.ones(len(m))
    for at, kind, gain, *v in events:
        s, i = sound(kind, *v) * gain, int(at * SR)
        s = s[:len(fxs) - i]
        fxs[i:i + len(s)] += s
        if gain > .3:
            dip[i:i + len(s)] = np.minimum(dip[i:i + len(s)], 1 - .35 * np.exp(-np.arange(len(s)) / SR * 9))
    import scipy.io.wavfile as wf
    mix_ = m * dip[:, None] + fxs[:, None]
    wf.write(WORK / f"{name}-bed.wav", SR, (mix_ / max(1, np.abs(mix_).max() / .97)).astype(np.float32))
    return f"work/{name}-bed.wav"
