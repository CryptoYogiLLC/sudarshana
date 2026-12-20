// Builds data/places.txt (comma-separated; named .txt so CDNs compress it, which they skip for text/csv) from all-the-cities@3.1.0 (GeoNames, CC BY 4.0; MIT packaging) and vendors tz-lookup (CC0).
// Run from the repository root after: npm i --no-save all-the-cities@3.1.0 tz-lookup
// The dataset's altName field is nearly empty (76 entries), so former and English names of large places come
// from the ALIASES table below, keyed by GeoNames cityId.
const fs = require('fs'), path = require('path');
const cities = require('all-the-cities');
const ROOT = path.join(__dirname, '..');
const MIN_POP = Number(process.env.MIN_POP || 0);

// name as found -> [GeoNames name, country]; matched to the most populous place with that name in that country
const ALIASES = {
  bombay: ['Mumbai', 'IN'], madras: ['Chennai', 'IN'], calcutta: ['Kolkata', 'IN'], bangalore: ['Bengaluru', 'IN'],
  poona: ['Pune', 'IN'], benares: ['Varanasi', 'IN'], banaras: ['Varanasi', 'IN'], kashi: ['Varanasi', 'IN'], cawnpore: ['Kanpur', 'IN'],
  baroda: ['Vadodara', 'IN'], trivandrum: ['Thiruvananthapuram', 'IN'], calicut: ['Kozhikode', 'IN'], kochi: ['Cochin', 'IN'],
  ernakulam: ['Cochin', 'IN'], mysuru: ['Mysore', 'IN'], mangaluru: ['Mangalore', 'IN'], belagavi: ['Belgaum', 'IN'],
  hubballi: ['Hubli', 'IN'], gurugram: ['Gurgaon', 'IN'], allahabad: ['Allahābād', 'IN'], prayagraj: ['Allahābād', 'IN'],
  prayag: ['Allahābād', 'IN'], pondicherry: ['Puducherry', 'IN'], simla: ['Shimla', 'IN'], gauhati: ['Guwahati', 'IN'],
  trichy: ['Tiruchirappalli', 'IN'], thanjavur: ['Tanjore', 'IN'], vizag: ['Visakhapatnam', 'IN'], waltair: ['Visakhapatnam', 'IN'],
  bhubaneswar: ['Bhubaneshwar', 'IN'], ooty: ['Ooty', 'IN'], ootacamund: ['Ooty', 'IN'], jubbulpore: ['Jabalpur', 'IN'],
  bhagalpur: ['Bhāgalpur', 'IN'],
  peking: ['Beijing', 'CN'], canton: ['Guangzhou', 'CN'], saigon: ['Ho Chi Minh City', 'VN'], rangoon: ['Yangon', 'MM'],
  dacca: ['Dhaka', 'BD'], chattogram: ['Chittagong', 'BD'], lyallpur: ['Faisalabad', 'PK'], batavia: ['Jakarta', 'ID'],
  gothenburg: ['Göteborg', 'SE'], cologne: ['Köln', 'DE'], nuremberg: ['Nürnberg', 'DE'], geneva: ['Genève', 'CH'],
  zurich: ['Zürich', 'CH'], kiev: ['Kyiv', 'UA'], leningrad: ['Saint Petersburg', 'RU'], 'st petersburg': ['Saint Petersburg', 'RU'],
  munchen: ['Munich', 'DE'], wien: ['Vienna', 'AT'], praha: ['Prague', 'CZ'], roma: ['Rome', 'IT'], milano: ['Milan', 'IT'],
  firenze: ['Florence', 'IT'], napoli: ['Naples', 'IT'], venezia: ['Venice', 'IT'], lisboa: ['Lisbon', 'PT'], moskva: ['Moscow', 'RU'],
  warszawa: ['Warsaw', 'PL'], kobenhavn: ['Copenhagen', 'DK'], bruxelles: ['Brussels', 'BE'], athina: ['Athens', 'GR'],
  constantinople: ['Istanbul', 'TR'], nyc: ['New York City', 'US'], 'new york': ['New York City', 'US'],
};

const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const q = s => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
const byKey = new Map();
for (const c of cities) { const k = c.name + '|' + c.country; const o = byKey.get(k); if (!o || c.population > o.population) byKey.set(k, c); }
const extra = new Map(); // cityId -> [aliases]
for (const [alias, t] of Object.entries(ALIASES)) {
  if (!t) continue;
  const c = byKey.get(t[0] + '|' + t[1]);
  if (!c) { console.warn('alias target not found:', alias, t); continue; }
  if (fold(c.name) === alias) continue;
  extra.set(c.cityId, [...(extra.get(c.cityId) || []), alias]);
}
const rows = ['name,ascii,alt,cc,admin,lat,lon,pop'];
let n = 0;
for (const c of cities.slice().sort((a, b) => b.population - a.population)) {
  if (c.population < MIN_POP && !extra.has(c.cityId)) continue;
  const alt = [...(c.altName ? c.altName.split(',').map(s => fold(s.trim())).filter(s => s && /\p{L}/u.test(s) && s.length > 2) : []), ...(extra.get(c.cityId) || [])];
  const [lon, lat] = c.loc.coordinates;
  rows.push([q(c.name), q(fold(c.name)), q(alt.join('|')), c.country, q(c.adminCode || ''), lat.toFixed(4), lon.toFixed(4), c.population].join(','));
  n++;
}
fs.writeFileSync(path.join(ROOT, 'data/places.txt'), rows.join('\n') + '\n');
const tz = fs.readFileSync(require.resolve('tz-lookup/tz.js'), 'utf8');
const ver = require('tz-lookup/package.json').version;
fs.writeFileSync(path.join(ROOT, 'vendor/tz-lookup.js'), `/* tz-lookup ${ver} by Darkskyapp, CC0-1.0 (public domain dedication): https://github.com/darkskyapp/tz-lookup */\n` + tz);
console.log(n, 'places;', fs.statSync(path.join(ROOT, 'data/places.txt')).size, 'bytes');
