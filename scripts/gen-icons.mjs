// public/favicon.svg → PWA 아이콘·OG 이미지(PNG) 생성. 아이콘을 바꾸면 `node scripts/gen-icons.mjs` 재실행.
// sharp는 astro 의존성으로 이미 설치돼 있어 별도 추가하지 않는다.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const out = (p) => new URL(`../public/${p}`, import.meta.url).pathname;

for (const size of [192, 512]) {
  await sharp(svg).resize(size, size).png().toFile(out(`icons/icon-${size}.png`));
}
// maskable: 안전 영역(80%) 안에 아이콘을 두고 배경을 채운다
const inner = await sharp(svg).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1f3a34' } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toFile(out('icons/icon-maskable-512.png'));

// OG 이미지 1200×630
const og = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#1f3a34"/>
  <text x="96" y="270" font-family="sans-serif" font-size="120" font-weight="800" fill="#f6efe2">fast<tspan fill="#e2683c">board</tspan></text>
  <text x="100" y="370" font-family="sans-serif" font-size="44" fill="#f6efe2" opacity=".85">Board game score sheets</text>
  <text x="100" y="430" font-family="sans-serif" font-size="44" fill="#f6efe2" opacity=".85">&amp; quick setup guides</text>
</svg>`);
const icon = await sharp(svg).resize(260, 260).png().toBuffer();
await sharp(og).composite([{ input: icon, top: 185, left: 860 }]).png().toFile(out('og.png'));
console.log('icons generated');
