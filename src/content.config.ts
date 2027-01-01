// 게임 가이드 콘텐츠 스키마. 작성 규칙: docs/CONTENT_GUIDE.md
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isPartnerUrl } from './lib/affiliate';
import { PIECE_COLORS, PIECE_KINDS } from './lib/demo';

// 저절로 채우는 보너스 칸(요트 다이스). of 항목의 합이 min 이상이면 score점. 계산은 engine.ts의 fillBonus
const bonus = z.object({ of: z.array(z.string()).min(1), min: z.number().int().positive(), score: z.number().int() });

const category = z.object({
  id: z.string(),
  label: z.string(),
  hint: z.string().optional(),
  // 기록지 행 색 띠. #rrggbb만 허용(인라인 style에 들어가므로 임의 문자열 금지)
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  bonus: bonus.optional(),
  // 점수를 대신 계산해 주는 화면(ScienceHelper.tsx). 계산은 engine.ts의 scienceScore
  helper: z.literal('science').optional(),
});

// 세팅 이미지 위 동그라미 표시. 좌표·반지름은 원본 이미지 픽셀 기준(width·height와 같은 좌표계)
const marker = z.object({
  x: z.number(),
  y: z.number(),
  rx: z.number().positive(),
  ry: z.number().positive(),
  label: z.string(),
  note: z.string().optional(),
});

// 게임 말 한 개. 형식 설명: src/lib/demo.ts
const piece = z.object({
  kind: z.enum(PIECE_KINDS),
  label: z.string().max(8).optional(),
  color: z.enum(PIECE_COLORS).optional(),
  back: z.boolean().optional(),
  hl: z.boolean().optional(),
});

// 가이드 본문의 룰 한 묶음. 형식 설명: src/lib/guide.ts
const block = z.object({
  title: z.string().max(24),
  text: z.string().max(160).optional(),
  examples: z
    .array(
      z.object({
        rows: z.array(z.array(piece).min(1)).min(1),
        caption: z.string().max(120),
        ok: z.boolean().optional(),
        stack: z.boolean().optional(),
      }),
    )
    .optional(),
  steps: z.array(z.string()).optional(),
  choices: z.array(z.object({ name: z.string().max(16), text: z.string(), piece })).min(2).optional(),
  notes: z.array(z.string()).optional(),
  scores: z
    .array(
      z.object({
        label: z.string().max(40),
        value: z.string().max(8),
        note: z.string().optional(),
        pieces: z.array(piece).optional(),
      }),
    )
    .optional(),
  fold: z.boolean().optional(),
});

const games = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/games' }),
  schema: z.object({
    name: z.string(),
    nameEn: z.string(),
    // 가이드에 "다른 이름"으로 보인다. 이름이 아닌 찾는 말은 keywords에 둔다
    aliases: z.array(z.string()).default([]),
    // 게임 이름 찾기(GameSearch.astro)에만 쓰는 말. 화면에는 보이지 않는다
    keywords: z.array(z.string()).default([]),
    players: z.object({ min: z.number().int().min(1), max: z.number().int().max(12) }),
    playMinutes: z.number().int().positive(),
    age: z.number().int().positive(),
    // 게임 아이콘: 직접 그린 그림만(공식 로고 금지, ADR-009). scripts/gen-art.mjs가 public/images/games/<slug>/icon.svg로 만든다
    icon: z.string().optional(),
    // fastboard 자체 난이도: 1 쉬움(규칙 설명 5분 안팎) / 2 보통 / 3 어려움. 추천 기능에 쓴다
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    summary: z.string().max(160),
    setup: z.array(z.string()).min(1),
    // 세팅 순서 아래에 붙는 구성물 설명(타일 개수처럼 따로 찾는 내용)
    setupNotes: z.array(block).optional(),
    flow: z.array(block).min(1),
    scoringNotes: z.array(block).min(1),
    // "잘하는 법" 탭. 규칙에서 따져 볼 수 있는 내용만 적는다
    tips: z.array(block).min(1).optional(),
    // 차례마다 제한 시간이 있는 게임의 타이머(/games/<slug>/timer/). late는 시간을 넘겼을 때의 규칙
    timer: z.object({ seconds: z.number().int().positive(), late: z.array(z.string()).min(1) }).optional(),
    images: z
      .array(
        z.object({
          src: z.string(),
          alt: z.string(),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          caption: z.string().optional(),
          credit: z.string(),
          // 외부 자료는 원본 페이지·라이선스 링크를 반드시 남긴다(docs/CONTENT_GUIDE.md)
          sourceUrl: z.url().optional(),
          licenseUrl: z.url().optional(),
          markers: z.array(marker).default([]),
        }),
      )
      .default([]),
    scoring: z.discriminatedUnion('type', [
      z.object({
        type: z.literal('categories'),
        categories: z.array(category).min(1),
        lowerIsBetter: z.boolean().optional(),
        // 1위가 여럿일 때 순서대로 비교할 값. id가 항목(categories)과 같으면 그 점수를 쓰고, 다르면 끝날 때 묻는다
        tieBreaks: z
          .array(z.object({ id: z.string(), label: z.string().max(20), lowerIsBetter: z.boolean().optional() }))
          .min(1)
          .optional(),
      }),
      z.object({
        type: z.literal('rounds'),
        defaultRounds: z.number().int().min(1),
        lowerIsBetter: z.boolean().optional(),
        // 한 라운드의 합이 늘 0인 게임(루미큐브). 승자 점수를 계산해 넣는 버튼이 나온다
        zeroSum: z.boolean().optional(),
        // 낸 카드를 눌러 라운드 점수를 계산하는 화면(CardHelper.tsx). 카드 구성은 lib/score/cards.ts
        helper: z.enum(['lost-cities', 'flip-seven', 'rummikub']).optional(),
        // 누군가 이 점수 이상이 된 라운드에 끝나는 게임. 점수표가 끝낼 때를 알려 준다
        target: z.number().int().positive().optional(),
      }),
      // 점수 합산이 아닌 게임 전용 기록지(ADR-011). template마다 전용 컴포넌트가 있다
      z.object({
        type: z.literal('notes'),
        template: z.enum(['decrypto', 'skull-king', 'clue', 'tichu']),
      }),
    ]),
    // 쿠팡 파트너스 링크(ADR-013). 넣으면 가이드 첫머리에 광고 표시, 예시 진행 버튼 아래에 구매 버튼이 나온다
    buyUrl: z
      .string()
      .refine(isPartnerUrl, '쿠팡 파트너스에서 만든 https://link.coupang.com/ 주소만 쓸 수 있습니다')
      .optional(),
    reviewed: z.boolean(),
    updated: z.string(),
  }),
});

// 예시 진행 보기(팝업) 시나리오의 자리. 형식 설명: src/lib/demo.ts
const seat = z.enum(['N', 'E', 'S', 'W']);
// 파일 이름 = 게임 id
const demos = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/demos' }),
  schema: z.object({
    seats: z.array(seat).min(2).max(4),
    names: z.partialRecord(seat, z.string().max(6)).optional(),
    steps: z
      .array(
        z.object({
          title: z.string().max(30),
          text: z.string().max(240),
          turn: seat.optional(),
          center: z.array(z.array(piece)).default([]),
          seats: z
            .partialRecord(seat, z.object({ pieces: z.array(piece).default([]), note: z.string().max(24).optional() }))
            .default({}),
          score: z.partialRecord(seat, z.union([z.number(), z.string().max(8)])).optional(),
        }),
      )
      .min(3),
  }),
});

export const collections = { games, demos };
