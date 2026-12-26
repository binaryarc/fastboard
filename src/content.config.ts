// 게임 가이드 콘텐츠 스키마. 작성 규칙: docs/CONTENT_GUIDE.md
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isWidgetUrl } from './lib/affiliate';
import { PIECE_COLORS, PIECE_KINDS } from './lib/demo';

const category = z.object({
  id: z.string(),
  label: z.string(),
  hint: z.string().optional(),
  // 기록지 행 색 띠. #rrggbb만 허용(인라인 style에 들어가므로 임의 문자열 금지)
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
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

const games = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/games' }),
  schema: z.object({
    name: z.string(),
    nameEn: z.string(),
    aliases: z.array(z.string()).default([]),
    players: z.object({ min: z.number().int().min(1), max: z.number().int().max(12) }),
    playMinutes: z.number().int().positive(),
    age: z.number().int().positive(),
    // 게임 아이콘: fastboard 자체 제작 이미지만(공식 로고 금지, ADR-009). public/images/games/<slug>/icon.webp
    icon: z.string().optional(),
    // fastboard 자체 난이도: 1 쉬움(규칙 설명 5분 안팎) / 2 보통 / 3 어려움. 추천 기능에 쓴다
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    summary: z.string().max(160),
    setup: z.array(z.string()).min(1),
    flow: z.array(z.string()).min(1),
    scoringNotes: z.array(z.string()).default([]),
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
      }),
      z.object({
        type: z.literal('rounds'),
        defaultRounds: z.number().int().min(1),
        lowerIsBetter: z.boolean().optional(),
      }),
      // 점수 합산이 아닌 게임 전용 기록지(ADR-011). template마다 전용 컴포넌트가 있다
      z.object({
        type: z.literal('notes'),
        template: z.enum(['decrypto', 'skull-king']),
      }),
    ]),
    // 쿠팡 파트너스 상품 상자 주소(ADR-013). 넣으면 가이드 첫머리에 광고 표시, 예시 진행 버튼 아래에 상품 상자가 나온다
    buyWidget: z
      .string()
      .refine(isWidgetUrl, '쿠팡 파트너스가 발급한 iframe의 https://coupa.ng/ 주소만 쓸 수 있습니다')
      .optional(),
    reviewed: z.boolean(),
    updated: z.string(),
  }),
});

// 예시 진행 보기(팝업) 시나리오. 파일 이름 = 게임 id. 형식 설명: src/lib/demo.ts
const seat = z.enum(['N', 'E', 'S', 'W']);
const piece = z.object({
  kind: z.enum(PIECE_KINDS),
  label: z.string().max(8).optional(),
  color: z.enum(PIECE_COLORS).optional(),
  back: z.boolean().optional(),
  hl: z.boolean().optional(),
});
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
