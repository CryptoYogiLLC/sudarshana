"""Shadbala, Bhavabala, Vimshottari reference values from PyJHora (AGPL-3.0, test oracle only; nothing shipped).
Settings: Lahiri ayanamsa, mean node. Writes tests/fixtures/strength.json and tests/fixtures/vim.json."""
import json, random, sys, io, contextlib
with contextlib.redirect_stdout(io.StringIO()):
    from jhora import const, utils
    const.set_node_mode(False)
    from jhora.panchanga import drik
    drik.set_ayanamsa_mode('LAHIRI')
    from jhora.horoscope.chart import charts, strength as S
    from jhora.horoscope.dhasa.graha import vimsottari
K = ['su', 'mo', 'ma', 'me', 'ju', 've', 'sa', 'ra', 'ke']
r2 = lambda xs: [round(float(x), 4) for x in xs]

def births():
    random.seed(2); out = [dict(y=2009, m=12, d=22, hour=14.0, tz=5.5, lat=28.6139, lon=77.209)]
    while len(out) < 41:
        lat = round(random.uniform(-45, 60), 4); lon = round(random.uniform(-180, 180), 4)
        out.append(dict(y=random.randint(1930, 2030), m=random.randint(1, 12), d=random.randint(1, 28),
                        hour=round(random.uniform(0, 24), 4), tz=round(lon / 15 * 2) / 2, lat=lat, lon=lon))
    return out

def one(b):
    place = drik.Place('x', b['lat'], b['lon'], b['tz'])
    h = b['hour']; tob = (int(h), int(h * 60) % 60, round(h * 3600) % 60)
    jd = utils.julian_day_number((b['y'], b['m'], b['d']), tob)   # PyJHora's jd is local clock time
    tzd = b['tz'] / 24
    pp = charts.rasi_chart(jd, place)
    lon = {K[p]: r * 30 + l for p, (r, l) in pp[1:]}
    asc = pp[0][1][0] * 30 + pp[0][1][1]
    d9 = {K[p]: r for p, (r, l) in charts.divisional_chart(jd, place, divisional_chart_factor=9)[1:]}
    rasi = charts.rasi_chart(jd, place)
    vargas = {n: {K[p]: r for p, (r, l) in (charts.divisional_chart(jd, place, divisional_chart_factor=n) if n != 2
                  else charts.hora_chart(rasi, chart_method=2))[1:]} for n in (1, 2, 3, 7, 9, 12, 30)}
    pp1 = charts.divisional_chart(jd, place, divisional_chart_factor=1)[:const._pp_count_upto_ketu]
    pp9 = charts.divisional_chart(jd, place, divisional_chart_factor=9)[:const._pp_count_upto_ketu]
    sb = S.shad_bala(jd, place); bb = S.bhava_bala(jd, place)
    f = dict(
        b=b, jdLocal=jd, lon=lon, asc=asc, d9=d9, vargas=vargas,
        sunriseUT=drik.sunrise(jd, place)[2] - tzd, sunsetUT=drik.sunset(jd, place)[2] - tzd,
        sthana=dict(total=r2(sb[0]), uchcha=r2(S._uchcha_bala(pp1)), saptavargaja=r2(S._sapthavargaja_bala1(jd, place)),
                    ojayugma=r2(S._ojayugama_bala(pp1, pp9)), kendra=r2(S._kendra_bala(pp1)), drekkana=r2(S._dreshkon_bala(pp1))),
        kala=dict(total=r2(sb[1]), nathonnatha=r2(S._nathonnath_bala(jd, place)), paksha=r2(S._paksha_bala(jd, place)),
                  tribhaga=r2(S._tribhaga_bala(jd, place)), abda=r2(S._abdadhipathi(jd, place)), masa=r2(S._masadhipathi(jd, place)),
                  vara=r2(S._vaaradhipathi(jd, place)), hora=r2(S._hora_bala(jd, place)), ayana=r2(S._ayana_bala(jd, place)),
                  yuddha=r2(S._yuddha_bala(jd, place))),
        dig=r2(sb[2]), chesta=r2(sb[3]), naisargika=r2(sb[4]), drik=r2(sb[5]),
        virupas=r2(sb[6]), rupas=r2(sb[7]), ratio=r2(sb[8]),
        bhava=dict(adhipati=r2(S._bhava_adhipathi_bala(jd, place)), dig=r2(S._bhava_dig_bala(jd, place)),
                   drishti=r2(S._bhava_drik_bala(jd, place)), virupas=r2(bb[0]), rupas=r2(bb[1]), ratio=r2(bb[2])))
    vb, vp = vimsottari.get_dhasa_antardhasa((b['y'], b['m'], b['d']), tob, place, dhasa_level_index=2, return_exact_bounds=True)
    v = dict(b=b, periods=[dict(maha=K[l[0]], antar=K[l[1]], startUT=s - tzd, endUT=e - tzd) for l, s, e, _ in vp])
    return f, v

with contextlib.redirect_stdout(io.StringIO()):
    res = [one(b) for b in births()]
json.dump(dict(oracle='PyJHora 5.0.8.5', ayanamsa='LAHIRI', node='mean', sunrise='disc centre, no refraction (BIT_HINDU_RISING)',
               sidereal_year=const.sidereal_year, charts=[f for f, _ in res]), open('tests/fixtures/strength.json', 'w'))
json.dump(dict(oracle='PyJHora 5.0.8.5', year_days=const.sidereal_year, charts=[v for _, v in res]), open('tests/fixtures/vim.json', 'w'))
print('charts', len(res))
