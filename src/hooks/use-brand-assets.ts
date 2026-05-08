"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useBrandAssets(brandId: string, type?: string) {
  return useQuery({
    queryKey: ["brands", brandId, "assets", type],
    queryFn: async () => {
      const url = type
        ? `/api/brands/${brandId}/assets?type=${type}`
        : `/api/brands/${brandId}/assets`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch brand assets");
      return res.json();
    },
    enabled: !!brandId,
  });
}

export function useUploadBrandAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      brandId,
      file,
      type,
      label,
      sortOrder,
    }: {
      brandId: string;
      file: File;
      type: string;
      label?: string;
      sortOrder?: number;
    }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      if (label) formData.append("label", label);
      if (sortOrder !== undefined) formData.append("sortOrder", String(sortOrder));

      const res = await fetch(`/api/brands/${brandId}/assets`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao fazer upload");
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["brands", variables.brandId, "assets"] });
      queryClient.invalidateQueries({ queryKey: ["brands", variables.brandId] });
    },
  });
}

export function useDeleteBrandAsset() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ brandId, assetId }: { brandId: string; assetId: string }) => {
      const res = await fetch(`/api/brands/${brandId}/assets/${assetId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao excluir asset");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["brands", variables.brandId, "assets"] });
      queryClient.invalidateQueries({ queryKey: ["brands", variables.brandId] });
    },
  });
}
