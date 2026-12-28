"""Moves the shorts share where the words cause what happens. Needs Cinetic Studio 3.1 or later: `graphic` and `kinetic` are its own."""
from kit import *

import graphic as g            # noqa: E402
import kinetic as kt           # noqa: E402
import motion                  # noqa: E402

assert hasattr(g, "Rewrite"), "point CINETIC at Cinetic Studio 3.1"


def place(font, text, size, x=W / 2, y=H / 2, align=.5, tracking=-.025):
    """One line set on its baseline, so that two lines of it can share letters."""
    return lt.shape(str(HERE / "fonts" / font), text, tracking=tracking).place(size, x, y, align=align)


def moved(path, dx=0, dy=0, k=1, cx=0, cy=0, turn=0):
    m = sk.Matrix.Translate(cx + dx, cy + dy)
    m.preConcat(sk.Matrix.RotateDeg(turn))
    m.preConcat(sk.Matrix.Scale(k, k))
    m.preConcat(sk.Matrix.Translate(-cx, -cy))
    p = sk.Path()
    path.transform(m, p)
    return p


def shards(path, size, seed=1):
    """Breaks the ink of a word into pieces: (path, centre) for each, cut along a rough grid of triangles."""
    r = np.random.default_rng(seed)
    b = path.computeTightBounds()
    nx, ny = max(2, round(b.width() / size)), max(2, round(b.height() / size))
    P = np.array([[(b.left() + b.width() * (i + (r.uniform(-.32, .32) if 0 < i < nx else 0)) / nx, b.top() + b.height() * (j + (r.uniform(-.32, .32) if 0 < j < ny else 0)) / ny) for i in range(nx + 1)] for j in range(ny + 1)])
    P[0, :, 1] -= 2; P[-1, :, 1] += 2; P[:, 0, 0] -= 2; P[:, -1, 0] += 2
    res = []
    for j in range(ny):
        for i in range(nx):
            a, b_, c, d = P[j, i], P[j, i + 1], P[j + 1, i + 1], P[j + 1, i]
            for tri in (((a, b_, c), (a, c, d)) if r.random() < .5 else ((a, b_, d), (b_, c, d))):
                cell = sk.Path()
                cell.addPoly([sk.Point(float(x), float(y)) for x, y in tri], True)
                bit = sk.Op(path, cell, sk.PathOp.kIntersect_PathOp)
                if bit and not bit.isEmpty():
                    q = bit.computeTightBounds()
                    if q.width() * q.height() > 12:
                        res.append((bit, (q.centerX(), q.centerY())))
    return res


def shatter(c, bits, u, colour, wind=(0, 0), seed=2, life=1.1):
    """The pieces `u` seconds after the blow: thrown, turning, falling."""
    r = np.random.default_rng(seed)
    for path, (x, y) in bits:
        vx, vy, w, late = r.normal(wind[0], 170), r.normal(wind[1] - 160, 150), r.normal(0, 420), r.uniform(0, .05)
        s = max(0, u - late)
        a = 1 - smooth((s - .45) / (life - .45))
        if a > 0:
            drag = (1 - math.exp(-2.2 * s)) / 2.2
            c.drawPath(moved(path, vx * drag, vy * drag + 1500 * s * s / 2, 1, x, y, w * drag), paint(colour, a))


def home(c, t, at, x, y, r, run, char, ink, dot, lift=0.0):
    """The film's dot flies from x, y to be one letter of the address, and the other letters come out from beside it."""
    if t < at:
        return
    l, u, rr, d = next(g_ for g_ in run.clusters if g_.start == char).ink
    v = smooth(part(t, at, at + .5))
    X, Y = (l + rr) / 2, (u + d) / 2
    c.drawCircle(lerp(x, X, v), lerp(y, Y, v) - lift * math.sin(math.pi * v), lerp(r, (rr - l) / 2, v), paint(dot))
    for cl in run.clusters:
        if cl.start != char:
            w = at + .3 + abs(cl.start - char) * .028
            a = out(part(t, w, w + .26), 3)
            c.drawPath(moved(cl.path, ((cl.ink[0] + cl.ink[2]) / 2 - X) * -.12 * (1 - a)), paint(ink, a))
