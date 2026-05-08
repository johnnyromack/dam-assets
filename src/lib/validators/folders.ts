import { z } from "zod";

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Cor inválida");
const align = z.enum(["left", "center", "right"]);

export const createFolderSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  parentId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  color: hexColor.nullable().optional(),
  textColor: hexColor.nullable().optional(),
  thumbText: z.string().max(100).nullable().optional(),
  thumbAlign: align.nullable().optional(),
  thumbEmoji: z.string().max(20).nullable().optional(),
});

export const updateFolderSchema = z.object({
  name: z.string().min(1).optional(),
  parentId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  groupIds: z.array(z.string()).optional(),
  color: hexColor.nullable().optional(),
  textColor: hexColor.nullable().optional(),
  thumbText: z.string().max(100).nullable().optional(),
  thumbAlign: align.nullable().optional(),
  thumbEmoji: z.string().max(20).nullable().optional(),
});

export type CreateFolderInput = z.infer<typeof createFolderSchema>;
export type UpdateFolderInput = z.infer<typeof updateFolderSchema>;
