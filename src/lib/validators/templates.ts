import { z } from "zod";

export const createTemplateSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  description: z.string().optional(),
  canvasData: z.any(),
  editableFields: z.any().optional(),
  s3SvgKey: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  fontIds: z.array(z.string()).optional(),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  canvasData: z.any().optional(),
  editableFields: z.any().optional(),
  s3SvgKey: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  published: z.boolean().optional(),
  fontIds: z.array(z.string()).optional(),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
