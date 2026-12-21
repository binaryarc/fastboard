// 게임별 공유 미리보기 이미지(og.jpg, 1200×630) 생성. 게임 데이터의 첫 이미지(자체 제작 세팅 그림)를 잘라 만든다.
// 세팅 그림을 바꾸면 `node scripts/gen-og.mjs` 재실행. 카카오톡 등 webp 미지원 가능성 때문에 JPG로 만든다.
import { readdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const root = new URL('../', import.meta.url).pathname;
const dataDir = `${root}src/data/games/`;
for (const file of (await readdir(dataDir)).filter((f) => f.endsWith('.json'))) {
  const id = file.replace(/\.json$/, '');
  const first = JSON.parse(await readFile(`${dataDir}${file}`, 'utf-8')).images?.[0];
  if (!first) continue; // 이미지가 없는 게임은 기본 og.png를 쓴다
  await sharp(`${root}public${first.src}`)
    .resize(1200, 630, { fit: 'cover' })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(`${root}public/images/games/${id}/og.jpg`);
  console.log(`${id}/og.jpg ← ${first.src}`);
}
