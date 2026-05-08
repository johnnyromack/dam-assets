import { z } from "zod";

const colorVariationSchema = z.object({
  name: z.string().min(1, "Nome da variação é obrigatório"),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Formato HEX inválido (ex: #FF5500)"),
});

const brandColorSchema = z.object({
  name: z.string().min(1, "Nome da cor é obrigatório"),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Formato HEX inválido (ex: #FF5500)"),
  variations: z.array(colorVariationSchema).default([]),
});

const colorsSchema = z.object({
  palette: z.array(brandColorSchema).min(1).max(5),
});

export const createBrandSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  slug: z.string().min(1, "Slug é obrigatório").regex(/^[a-z0-9-]+$/, "Slug deve conter apenas letras minúsculas, números e hífens"),
  description: z.string().optional(),
  colors: colorsSchema.optional(),
});

export const guidelinesSchema = z.object({
  clearSpace: z.string().optional(),
  minimumSize: z.string().optional(),
  mission: z.string().optional(),
  voiceTone: z.string().optional(),
});

export const updateBrandSchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/).optional(),
  description: z.string().optional(),
  s3LogoKey: z.string().optional(),
  colors: colorsSchema.optional(),
  guidelines: guidelinesSchema.optional(),
  fontIds: z.array(z.string()).optional(),
  userIds: z.array(z.string()).optional(),
});

export type BrandColor = z.infer<typeof brandColorSchema>;
export type ColorVariation = z.infer<typeof colorVariationSchema>;
export type BrandColors = z.infer<typeof colorsSchema>;
export type CreateBrandInput = z.infer<typeof createBrandSchema>;
export type UpdateBrandInput = z.infer<typeof updateBrandSchema>;
