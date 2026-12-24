// Builds the deployable site into site/: the page's own files plus a _headers file with the security headers.
// Used by the Cloudflare deploy (see wrangler.jsonc) and by `npm run check:site`.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'site');
const FILES = [...fs.readdirSync(path.join(ROOT, 'fonts')).map(f => 'fonts/' + f), 'index.html', 'engine.js', 'strength.js', 'vimshottari.js', 'readings.js', 'places.js', 'learn.js', 'opening.js', 'app.js',
  'vendor/tz-lookup.js', 'data/places.txt', ...fs.readdirSync(path.join(ROOT, 'images')).map(f => 'images/' + f), 'favicon.ico', 'site.webmanifest', '404.html'];

fs.rmSync(OUT, { recursive: true, force: true });
for (const f of FILES) {
  fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true });
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
}

// Inline scripts are allowed by hash only, so the policy tracks index.html automatically.
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);

const csp = [
  "default-src 'self'",
  `script-src 'self' ${hashes.join(' ')}`.trim(),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const headers = `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000
  X-Frame-Options: DENY

/data/*
  Cache-Control: public, max-age=86400

/images/*
  Cache-Control: public, max-age=86400

/fonts/*
  Cache-Control: public, max-age=2592000
`;
fs.writeFileSync(path.join(OUT, '_headers'), headers);
console.log(`site built in ${path.relative(ROOT, OUT)}/ (${FILES.length} files and _headers)`);
