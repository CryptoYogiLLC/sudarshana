"""Reference positions from Swiss Ephemeris for tests/fixtures/ephem.json (test oracle only)."""
import json, random, swisseph as swe
random.seed(1)
F = swe.FLG_SIDEREAL | swe.FLG_SPEED
IDS = dict(su=swe.SUN, mo=swe.MOON, ma=swe.MARS, me=swe.MERCURY, ju=swe.JUPITER, ve=swe.VENUS, sa=swe.SATURN)
MODES = dict(lahiri=swe.SIDM_LAHIRI, raman=swe.SIDM_RAMAN, kp=swe.SIDM_KRISHNAMURTI)
out = []
for _ in range(400):
    y = random.randint(1900, 2060); m = random.randint(1, 12); d = random.randint(1, 28); h = random.uniform(0, 24)
    lat = random.uniform(-55, 60); lon = random.uniform(-180, 180)
    jd = swe.julday(y, m, d, h); r = {}
    for name, mode in MODES.items():
        swe.set_sid_mode(mode)
        x = {k: swe.calc_ut(jd, v, F)[0][0] for k, v in IDS.items()}
        x['retro'] = {k: swe.calc_ut(jd, v, F)[0][3] < 0 for k, v in IDS.items()}
        x['ra'] = swe.calc_ut(jd, swe.MEAN_NODE, F)[0][0]
        x['ra_true'] = swe.calc_ut(jd, swe.TRUE_NODE, F)[0][0]
        a = swe.houses_ex(jd, lat, lon, b'W', swe.FLG_SIDEREAL)[1]
        x['asc'], x['mc'], x['ay'] = a[0], a[1], swe.get_ayanamsa_ut(jd)
        r[name] = x
    out.append(dict(b=dict(y=y, m=m, d=d, hour=h, tz=0, lat=lat, lon=lon), r=r))
json.dump(out, open('tests/fixtures/ephem.json', 'w'))
print(len(out), 'charts')
