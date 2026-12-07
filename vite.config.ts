import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Fills the share-preview placeholders in index.html.
 * Link scrapers (Slack, X, Facebook, iMessage...) need absolute URLs, so set the public address with
 * SITE_URL, e.g. SITE_URL=https://example.com/slippy-tower npm run build (or in .env.production).
 * The GitHub Pages workflow sets it to the Pages URL.
 * Without it, the image falls back to a relative path, which only some scrapers resolve.
 */
function shareMeta(siteUrl: string | undefined): Plugin {
  const raw = siteUrl?.trim();
  let site = '';
  if (raw) {
    const url = new URL(raw); // throws on a malformed value
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`SITE_URL must be http(s): ${raw}`);
    site = url.href.replace(/\/+$/, '');
  }
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return {
    name: 'share-meta',
    transformIndexHtml(html, ctx) {
      if (!site && !ctx.server) {
        console.warn('\n[share-meta] No SITE_URL: share previews will use a relative image URL.\n');
      }
      const image = site ? `${site}/og-image.png` : './og-image.png';
      const urlTags = site
        ? `<meta property="og:url" content="${escape(site)}/" />\n    <link rel="canonical" href="${escape(site)}/" />`
        : '';
      return html.replaceAll('%SHARE_IMAGE%', escape(image)).replace('<!--%SHARE_URL_TAGS%-->', urlTags);
    },
  };
}

function siteUrl(mode: string): string | undefined {
  return loadEnv(mode, '.', 'SITE_').SITE_URL || undefined;
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [shareMeta(siteUrl(mode))],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
