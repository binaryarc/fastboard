import type { APIRoute } from 'astro';

// sitemap 주소가 운영 도메인(SITE_URL)을 따라가도록 빌드 시 생성한다
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
