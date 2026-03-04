import { z } from "zod";

export const createTemplateSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  description: z.string().optional(),
  canvasData: z.any(),
  editableFields: z.any().optional(),
  categoryId: z.string().nullable().optional(),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  canvasData: z.any().optional(),
  editableFields: z.any().optional(),
  categoryId: z.string().nullable().optional(),
  published: z.boolean().optional(),
});

export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
