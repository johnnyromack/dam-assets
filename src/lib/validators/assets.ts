import { z } from "zod";

export const uploadRequestSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  fileSize: z.number().positive(),
  folderId: z.string().optional(),
});

export const uploadConfirmSchema = z.object({
  assetId: z.string().min(1),
  s3Key: z.string().optional(),
});

export const updateAssetSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  folderId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  customFields: z.any().optional(),
});

export const bulkActionSchema = z.object({
  assetIds: z.array(z.string()).min(1),
  action: z.enum(["delete", "move", "tag", "archive"]),
  folderId: z.string().optional(),
  tagId: z.string().optional(),
});

export type UploadRequestInput = z.infer<typeof uploadRequestSchema>;
export type UploadConfirmInput = z.infer<typeof uploadConfirmSchema>;
export type UpdateAssetInput = z.infer<typeof updateAssetSchema>;
export type BulkActionInput = z.infer<typeof bulkActionSchema>;
