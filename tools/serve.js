// Local static server: npm start, then open http://127.0.0.1:8000 (PORT=xxxx to change).
// Needed because browsers refuse fetch() of data/places.txt from a file:// page.
// Listens on 127.0.0.1 only and serves only the page's own files.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = +process.env.PORT || 8000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const SERVED = /^\/(index\.html|404\.html|favicon\.ico|site\.webmanifest|images\/[\w-]+\.(png|jpg|webp|svg)|[a-z]+\.js|vendor\/[\w.-]+\.js|data\/[\w.-]+\.txt|fonts\/[\w.-]+\.(woff2|txt))$/;

http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (url === '/') url = '/index.html';
  const file = path.join(ROOT, url);
  if (!SERVED.test(url) || path.relative(ROOT, file).startsWith('..') || !fs.existsSync(file)) {
    res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
    'content-length': fs.statSync(file).size, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Sudarshana running at http://127.0.0.1:${PORT}/  (Ctrl+C to stop)`));
