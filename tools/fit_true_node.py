"""Fit periodic terms for the true (osculating) lunar node against Swiss Ephemeris, using the same
mean arguments as engine.js (Schlyter day number d). Prints terms for engine.js. Test oracle only."""
import numpy as np, swisseph as swe, math, itertools
R = math.pi / 180
jd = np.linspace(swe.julday(1800, 1, 1, 0), swe.julday(2100, 12, 31, 0), 20000) + np.random.default_rng(3).uniform(0, 1, 20000)
d = jd - 2451543.5
N = 125.1228 - 0.0529538083 * d; w = 318.0634 + 0.1643573223 * d; Mm = 115.3654 + 13.0649929509 * d
Ms = 356.047 + 0.9856002585 * d; ws = 282.9404 + 4.70935e-5 * d
Lm = Mm + w + N; Ls = Ms + ws; D = Lm - Ls; F = Lm - N
true = np.array([swe.calc_ut(j, swe.TRUE_NODE, 0)[0][0] for j in jd])
res = ((true - N + 540) % 360) - 180
cols, names = [], []
for a, b, c, e in itertools.product(range(0, 5), range(-2, 3), range(-2, 3), (-2, 0, 2)):
    t = [x for x in (a, b, c, e) if x != 0]
    if not t or t[0] < 0: continue
    arg = a * D + b * Ms + c * Mm + e * F
    cols += [np.sin(arg * R), np.cos(arg * R)]; names += [('s', a, b, c, e), ('c', a, b, c, e)]
A = np.array(cols).T
coef, *_ = np.linalg.lstsq(np.column_stack([A, np.ones(len(d))]), res, rcond=None)
keep = [(abs(k), n, k) for n, k in zip(names, coef[:-1]) if abs(k) > 0.003]
keep.sort(reverse=True)
sel = [names.index(n) for _, n, _ in keep]
coef2, *_ = np.linalg.lstsq(np.column_stack([A[:, sel], np.ones(len(d))]), res, rcond=None)
fit = np.column_stack([A[:, sel], np.ones(len(d))]) @ coef2
err = np.abs(res - fit) * 60
print('terms', len(sel), 'const', round(coef2[-1], 5), 'median', round(np.median(err), 2), "' p99", round(np.percentile(err, 99), 2), "' max", round(err.max(), 2))
print('[' + ', '.join(f"[{'1' if n[0]=='s' else '0'},{n[1]},{n[2]},{n[3]},{n[4]},{k:.5f}]" for (_, n, _), k in zip(keep, coef2[:-1])) + ']')
