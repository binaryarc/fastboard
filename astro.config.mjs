// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// 운영 도메인은 빌드 시 SITE_URL로 주입한다(canonical·sitemap·OG에 사용). docs/DEPLOY.md 참고
const site = process.env.SITE_URL || 'http://localhost:4321';

export default defineConfig({
  site,
  trailingSlash: 'always',
  integrations: [preact(), sitemap({ filter: (page) => !page.includes('/preview/') })],
});
