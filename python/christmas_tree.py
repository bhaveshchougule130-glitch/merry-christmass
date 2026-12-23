"""A Christmas tree grown from letters."""
import numpy as np
from build import add, stage, WORDS, LETTERS, SPARK, DOT

rng = np.random.default_rng(2026)
TAU = 2 * np.pi
GOLD, RED, BLUE = (232, 204, 78), (206, 22, 42), (38, 92, 214)
FROST, PINE = (190, 236, 214), (26, 142, 78)


def around(r, a, y):
    """Cylinder coordinates -> x, y, z."""
    return np.stack(np.broadcast_arrays(r * np.sin(a), y, r * np.cos(a)), 1)


def reach(y):
    """How far the branches stretch at height y."""
    return 0.42 + 1.58 * np.clip((4.85 - y) / 4.05, 0, 1) ** 0.78


@stage(0.0, 0.1)
def snowfall(n=620):
    pos = rng.uniform((-10, -1.8, -7), (10, 8, 5), (n, 3))
    what = rng.choice([*WORDS, DOT, SPARK], n, p=[.08] * 7 + [.38, .06])
    tint = np.where(rng.random((n, 1)) < .30, GOLD, (225, 228, 235))
    add("snow", pos, tint, what, size=.21, born=0)


@stage(0.1, 1.7)
def star(t0, t1, n=2600, radius=0.46):
    a = rng.uniform(0, TAU, n)
    arm = np.abs((a / TAU * 5 + .5) % 1 - .5) * TAU / 5     # 0 at a tip
    inner, fold = radius * .42, TAU / 10
    edge = radius * inner * np.sin(fold) / (
        radius * np.sin(arm) + inner * np.sin(fold - arm))
    r = edge * np.sqrt(rng.random(n))
    z = .15 * (1 - r / edge) * rng.choice([-1, 1], n)
    pos = np.stack([r * np.sin(a), 5.60 + r * np.cos(a), z], 1)
    heat = (1 - r / edge)[:, None] ** .55
    tint = np.array(GOLD) * (1 - heat) + np.array((255, 250, 232)) * heat
    add("star", pos, tint, LETTERS, .062, t0, pivot=(0, 5.60, 0))
    burst = rng.normal(0, 1, (150, 3)) * (.30, .26, .3) + (0, 5.60, 0)
    add("burst", burst, GOLD, WORDS, .19, t0 + .1, pivot=(0, 5.60, 0))


@stage(1.9, 6.2)
def grow_tree(t0, t1, tiers=9):
    for i in range(tiers):
        rim = 4.78 - .5 * i
        n, arms = int(700 + 400 * i), 8 + i
        out = rng.random(n) ** .62                  # 0 trunk, 1 tip
        arm = rng.integers(0, arms, n)
        off = rng.normal(0, .30, n)                 # across the branch
        a = (arm + off + .37 * i) * TAU / arms
        r = reach(rim) * out * (1 - .22 * np.abs(off))
        y = rim + (.52 + .012 * i + .10 * (i < 1)) * (1 - out) ** 1.45
        y += rng.normal(0, .020 + .006 * i, n) - .22 * off ** 2 * out
        snowy = (out > .80) & (np.abs(off) < .30) & (rng.random(n) < .58)
        light = (.09 + .25 * (i < 2) + 1.0 * out ** 1.5) * rng.uniform(.55, 1.2, n)
        tint = np.array(PINE) * light[:, None]
        tint[snowy] = np.array(FROST) * rng.uniform(.6, 1, (snowy.sum(), 1))
        sweep = (5.3 - y) / 4.75 + .05 * np.sin(a)  # top to bottom
        born = t0 + (t1 - t0 - .5) * np.clip(sweep, 0, 1)
        add("tree", around(r, a, y), tint, LETTERS, .070, born)
    y = rng.uniform(.0, 1.3, 700)                   # the trunk
    a = rng.uniform(0, TAU, 700)
    add("tree", around(.14, a, y), (92, 58, 36), LETTERS, .07, t1 - .6)
    k = np.sort(rng.random(230))                    # golden words lead
    y = 5.1 - 4.2 * k
    a = k * TAU * 5 + rng.normal(0, .8, 230) + np.pi * (np.arange(230) % 2)
    add("swarm", around(reach(y) * 1.12, a, y - .12), GOLD, WORDS, .19,
        t0 + (t1 - t0 - .55) * k)


GIFTS = [  # x, z, width, height, turn, paper, ribbon
    (-.53, 1.70, .64, .66, .75, RED, GOLD),
    (1.75, .25, .56, .72, .35, BLUE, GOLD),
    (1.02, 1.35, .56, .58, .70, (18, 124, 62), RED),
    (-1.62, .85, .54, .62, .25, (232, 226, 214), RED),
    (.90, -1.75, .64, .70, .2, RED, (232, 226, 214)),
]


@stage(5.9, 7.3)
def snow_base(t0, t1, n=4300):
    r, a = 2.60 * np.sqrt(rng.random(n)), rng.uniform(0, TAU, n)
    pos = around(r, a, .05 * np.cos(r) + rng.normal(0, .015, n))
    for x, z, w, *_ in GIFTS:                       # room for presents
        far = np.hypot(pos[:, 0] - x, pos[:, 2] - z) > w * .62
        pos, r, a = pos[far], r[far], a[far]
    glow = .5 + .5 * np.stack([np.sin(a * 2 + 1), np.sin(a * 3), a * 0 + 1], 1)
    tint = (150, 175, 225) + glow * (105, 80, 40)
    tint *= (rng.uniform(.6, 1.1, len(r)) * np.clip((2.68 - r) * 2.2, .1, 1))[:, None]
    add("ground", pos, tint, LETTERS, .070, t0 + (t1 - t0) * r / 2.60)


@stage(6.6, 7.9)
def wrap_gifts(t0, t1, step=.046):
    for i, (x, z, w, h, turn, paper, ribbon) in enumerate(GIFTS):
        u, v = np.meshgrid(np.arange(-w / 2, w / 2, step), np.arange(0, h, step))
        u, v = u.ravel(), v.ravel()
        half = np.full_like(u, w / 2)
        sides = [(u, v, half), (half, v, -u), (-u, v, -half), (-half, v, u)]
        lid = np.abs(v - w / 2) < w / 2
        sides.append((u[lid], half[lid] * 0 + h, v[lid] - w / 2))
        for k, (px, py, pz) in enumerate(sides):
            across = np.abs(px if k in (0, 2, 4) else pz)
            tied = across < w * .10
            tied |= np.abs(pz) < w * .10 if k == 4 else np.abs(py - h * .82) < .03
            tint = np.where(tied[:, None], ribbon, paper) * (.9, .6, .5, .66, 1.05)[k]
            face(px, py, pz, x, z, turn, tint, t0 + .25 * i, h)
        q = rng.uniform(0, TAU, 420)                # a bow: four petals
        petal = .24 * w / .7 * np.abs(np.sin(2 * q)) + .02
        lift = h + .20 * np.sin(np.pi * petal / .26) + rng.normal(0, .02, 420)
        face(petal * np.cos(q), lift, petal * np.sin(q), x, z, turn,
             np.multiply(ribbon, rng.uniform(.5, 1.1, (420, 1))), t0 + .25 * i, h)


def face(px, py, pz, x, z, turn, tint, born, h):
    c, s = np.cos(turn), np.sin(turn)
    pos = np.stack([x + px * c + pz * s, py + .02, z - px * s + pz * c], 1)
    add("gift", pos, tint, LETTERS, .056, born, pivot=(x, h * .3, z))


@stage(8.5, 11.2)
def wind_garlands(t0, t1, turns=7, beads=76):
    for tint, phase in ((RED, 0), (GOLD, np.pi)):
        k = np.repeat(np.linspace(0, 1, turns * beads), 9)
        y, a = 5.0 - 4.05 * k, -(k * turns * TAU + phase)
        ring = np.tile(np.arange(9) * TAU / 9, turns * beads)
        pos = around(reach(y) + .05 + .045 * np.cos(ring), a, y + .050 * np.sin(ring))
        shine = .74 + .36 * np.sin(ring + .9)[:, None]
        add("garland", pos, tint * shine, LETTERS, .054, t0 + (t1 - t0) * k)


@stage(9.2, 11.4)
def hang_baubles(t0, t1, n=28, dots=110):
    m = np.arange(dots) + .5                        # Fibonacci sphere
    up, turn = 1 - 2 * m / dots, m * TAU * .618034
    ball = around(np.sqrt(1 - up ** 2), turn, up)
    for i in range(n):
        y = 4.45 - 3.5 * (i / n) ** .8
        hook = around(reach(y) + .02, np.array([i * 2.4]), y)[0]
        tint = np.array((BLUE, RED, GOLD)[i % 3]) * (.75 + .5 * up[:, None])
        add("bauble", hook + .105 * ball, tint, LETTERS, .058,
            t0 + (t1 - t0) * i / n, pivot=hook)


@stage(11.0, 12.4)
def switch_on_lights(t0, t1, n=230):
    y = 5.0 - 4.1 * rng.random(n) ** .7
    a = rng.uniform(0, TAU, n)
    when = rng.uniform(t0 - 1.4, t1, n)
    add("light", around(reach(y) + .22, a, y), (255, 246, 150), WORDS, .23, when)
    bulbs = np.array([(255, 90, 90), (255, 214, 110), (110, 170, 255), (255, 255, 240)])
    y = 4.9 - 4.0 * rng.random(420) ** .7
    add("light", around(reach(y) + .06, rng.uniform(0, TAU, 420), y),
        bulbs[rng.integers(0, 4, 420)], SPARK, .12, rng.uniform(t0 - .5, t1, 420))


@stage(14.7, 15.8)
def camera(t0, t1):
    """Drift round the tree, then step back for the greeting."""
    return dict(spin_from=9.5, spin_full=12.5, spin_rate=.13,
                pull=(t0, t1), distance=(11.0, 13.2), look_at=(2.86, 2.05),
                height=4.0, star_flash=t0 + .35)


@stage(15.6, 17.0)
def greeting(t0, t1):
    return dict(text="MERRY CHRISTMAS", note="with love · 2026",
                color=GOLD, sweep=(t0, t1))


if __name__ == "__main__":
    from build import render
    render(snowfall, star, grow_tree, snow_base, wrap_gifts, wind_garlands,
           hang_baubles, switch_on_lights, camera, greeting)

# Merry Christmas 2026
