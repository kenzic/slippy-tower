import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Fills the share-preview placeholders in index.html.
 * Link scrapers (Slack, X, Facebook, iMessage...) need absolute URLs. The public address comes from:
 *   1. SITE_URL, e.g. SITE_URL=https://example.com/slippy-tower npm run build (or in .env.production), else
 *   2. on Vercel, VERCEL_PROJECT_PRODUCTION_URL (the production domain; also set on preview builds).
 * Without either, the image falls back to a relative path, which only some scrapers resolve.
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
        console.warn('\n[share-meta] No SITE_URL (or Vercel production URL): share previews will use a relative image URL.\n');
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
  const env = loadEnv(mode, '.', ['SITE_', 'VERCEL_']);
  if (env.SITE_URL) return env.SITE_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return undefined;
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [shareMeta(siteUrl(mode))],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
}));
