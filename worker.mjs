// The only server code: static files are served as they are, except that link previews and search engines need full
// addresses. The page stores them as "/..." and this fills in whatever address the visitor used, so a copy hosted
// anywhere works without setup. It reads nothing from the visitor and keeps nothing.
export const absolute = (v, origin) => v.startsWith('/') ? origin + v : v;
export const sitemap = origin => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`;
export const robots = origin => `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;

export default {
  async fetch(req, env) {
    const { origin, pathname, hostname } = new URL(req.url);
    if (pathname === '/sitemap.xml') return new Response(sitemap(origin), { headers: { 'content-type': 'application/xml; charset=utf-8' } });
    if (pathname === '/robots.txt') return new Response(robots(origin), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const res = await env.ASSETS.fetch(req);
    if (!(res.headers.get('content-type') || '').startsWith('text/html') || !res.body) return res;
    const fill = attr => ({ element(e) { const v = e.getAttribute(attr); if (v) e.setAttribute(attr, absolute(v, origin)); } });
    const out = new HTMLRewriter().on('link[rel="canonical"]', fill('href'))
      .on('meta[property="og:url"]', fill('content')).on('meta[property="og:image"]', fill('content')).on('meta[name="twitter:image"]', fill('content')).transform(res);
    if (!hostname.endsWith('.workers.dev')) return out;
    const copy = new Response(out.body, out); copy.headers.set('x-robots-tag', 'noindex'); return copy; // test addresses stay out of search results
  },
};
