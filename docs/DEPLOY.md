# Hosting your own copy

The page is static files, so any static host works. The repository is set up for Cloudflare Workers (static
assets), which is free for a site like this.

## Cloudflare, from GitHub

1. Fork or clone the repository to your GitHub account.
2. In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**, and choose the repository.
3. Leave the build command empty and keep the deploy command as `npx wrangler@4 deploy`. Wrangler reads
   `wrangler.jsonc`, runs `node tools/build_site.js` and uploads `site/`. No environment variables or secrets
   are needed.
4. Optional: under the Worker's **Settings → Domains & Routes**, add a custom domain on a zone in the same account.

Every push to the production branch then deploys, and other branches get preview links.

## Link previews and search

`worker.mjs` fills in the site's full address in the link-preview tags, and serves `robots.txt` and `sitemap.xml`. It uses
the address the visitor asked for, so there is nothing to set. Addresses ending in `.workers.dev` are marked "noindex" to keep
test copies out of search results; add a custom domain if you want your copy to be found.

## From your own machine

```bash
npm run build:site
npx wrangler@4 deploy        # asks you to log in to Cloudflare the first time
```

## Anywhere else

Without `worker.mjs`, write your full address into the `canonical`, `og:url`, `og:image` and `twitter:image` tags in `index.html`.

Run `npm run build:site` and upload the contents of `site/`. Serve `site/_headers` as response headers if your
host supports that format (Cloudflare and Netlify do); otherwise set the same headers in your server's
configuration, and do not serve the `_headers` file itself.
