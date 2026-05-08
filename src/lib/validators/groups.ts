import { z } from "zod";

export const createGroupSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  description: z.string().optional(),
  userIds: z.array(z.string()).optional(),
  folderIds: z.array(z.string()).optional(),
});

export const updateGroupSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  userIds: z.array(z.string()).optional(),
  folderIds: z.array(z.string()).optional(),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type UpdateGroupInput = z.infer<typeof updateGroupSchema>;
