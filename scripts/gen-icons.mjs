// public/favicon.svg → favicon.ico·PWA 아이콘·OG 이미지(PNG) 생성. 아이콘을 바꾸면 `node scripts/gen-icons.mjs` 재실행.
// sharp는 astro 의존성으로 이미 설치돼 있어 별도 추가하지 않는다.
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { THEMES } from '../src/lib/themes.ts';

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url));
const out = (p) => new URL(`../public/${p}`, import.meta.url).pathname;

for (const size of [192, 512]) {
  await sharp(svg).resize(size, size).png().toFile(out(`icons/icon-${size}.png`));
}
// maskable: 안전 영역(80%) 안에 아이콘을 두고 배경을 채운다
const inner = await sharp(svg).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#1f5a4c' } })
  .composite([{ input: inner, gravity: 'center' }])
  .png()
  .toFile(out('icons/icon-maskable-512.png'));

// favicon.ico: 브라우저·검색로봇이 /favicon.ico를 직접 요청한다(네이버 수집 진단에서 404로 잡힘).
// sharp는 ICO를 쓰지 못하므로 PNG 여러 장을 ICO 컨테이너(헤더 6바이트 + 항목당 16바이트)에 넣는다.
const icoSizes = [16, 32, 48];
const pngs = await Promise.all(icoSizes.map((s) => sharp(svg).resize(s, s).png().toBuffer()));
const header = Buffer.alloc(6 + 16 * pngs.length);
header.writeUInt16LE(0, 0); // 예약
header.writeUInt16LE(1, 2); // 종류: 아이콘
header.writeUInt16LE(pngs.length, 4);
let offset = header.length;
pngs.forEach((png, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(icoSizes[i], e); // 너비
  header.writeUInt8(icoSizes[i], e + 1); // 높이
  header.writeUInt16LE(1, e + 4); // 색 평면
  header.writeUInt16LE(32, e + 6); // 픽셀당 비트
  header.writeUInt32LE(png.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += png.length;
});
await writeFile(out('favicon.ico'), Buffer.concat([header, ...pngs]));

// OG 이미지 1200×630: 선반에 쌓은 상자. 게임별 이미지는 scripts/gen-og.mjs가 만든다
const res = await fetch('https://raw.githubusercontent.com/google/fonts/main/ofl/dohyeon/DoHyeon-Regular.ttf');
if (!res.ok) throw new Error(`글꼴 내려받기 실패: ${res.status}`);
const tmp = await mkdtemp(join(tmpdir(), 'fastboard-icons-'));
try {
  const fontfile = join(tmp, 'font.ttf');
  await writeFile(fontfile, Buffer.from(await res.arrayBuffer()));
  const label = (text, color, width, height) =>
    sharp({ text: { text: `<span foreground="${color}">${text}</span>`, font: 'Do Hyeon', fontfile, rgba: true, width, height } }).png().toBuffer();
  const ids = ['rummikub', 'uno', 'six-nimmt', 'yacht-dice', 'camel-up'];
  const widths = [470, 430, 456, 410, 470];
  const boxes = ids
    .map((id, i) => `<rect x="650" y="${72 + i * 98}" width="${widths[i]}" height="94" fill="${THEMES[id].box}"/><rect x="650" y="${156 + i * 98}" width="${widths[i]}" height="10" opacity=".18"/>`)
    .join('');
  const marks = await Promise.all(
    ids.map(async (id, i) => ({
      input: await sharp(new URL(`../public/images/games/${id}/icon.svg`, import.meta.url).pathname, { density: 200 }).resize(80, 80).png().toBuffer(),
      left: 662, top: 74 + i * 98,
    })),
  );
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#fff"/>${boxes}</svg>`))
    .composite([
      ...marks,
      { input: await label('fastboard', '#1d2422', 500, 110), left: 80, top: 190 },
      { input: await label('보드게임 점수표와 룰', '#1d2422', 500, 60), left: 82, top: 350 },
    ])
    .png()
    .toFile(out('og.png'));
} finally {
  await rm(tmp, { recursive: true });
}
console.log('icons generated');
