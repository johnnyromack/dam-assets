import { z } from "zod";

export const createFontSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  family: z.string().min(1, "Família é obrigatória"),
  weight: z.string().default("400"),
  style: z.string().default("normal"),
});

export type CreateFontInput = z.infer<typeof createFontSchema>;
