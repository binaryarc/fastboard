// 게임 가이드 콘텐츠 스키마. 작성 규칙: docs/CONTENT_GUIDE.md
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const category = z.object({ id: z.string(), label: z.string(), hint: z.string().optional() });

const games = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/data/games' }),
  schema: z.object({
    name: z.string(),
    nameEn: z.string(),
    aliases: z.array(z.string()).default([]),
    players: z.object({ min: z.number().int().min(1), max: z.number().int().max(12) }),
    playMinutes: z.number().int().positive(),
    age: z.number().int().positive(),
    summary: z.string().max(160),
    setup: z.array(z.string()).min(1),
    flow: z.array(z.string()).min(1),
    scoringNotes: z.array(z.string()).default([]),
    images: z
      .array(z.object({ src: z.string(), alt: z.string(), credit: z.string() }))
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
    ]),
    reviewed: z.boolean(),
    updated: z.string(),
  }),
});

export const collections = { games };
