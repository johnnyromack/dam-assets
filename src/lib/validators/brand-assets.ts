import { z } from "zod";

export const brandAssetTypeEnum = z.enum([
  "LOGO_PRIMARY",
  "LOGO_DARK",
  "LOGO_MONOCHROME",
  "LOGO_ICON",
  "GUIDELINE_DO",
  "GUIDELINE_DONT",
  "GRAPHIC_ELEMENT",
]);

export const createBrandAssetSchema = z.object({
  type: brandAssetTypeEnum,
  label: z.string().max(200).optional(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const updateBrandAssetSchema = z.object({
  label: z.string().max(200).optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export type BrandAssetTypeValue = z.infer<typeof brandAssetTypeEnum>;
