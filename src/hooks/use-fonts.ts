"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export function useFonts() {
  return useQuery({
    queryKey: ["fonts"],
    queryFn: async () => {
      const res = await fetch("/api/fonts");
      if (!res.ok) throw new Error("Failed to fetch fonts");
      return res.json();
    },
  });
}

export function useUploadFont() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { file: File; name: string; family: string; weight?: string; style?: string }) => {
      const formData = new FormData();
      formData.append("file", data.file);
      formData.append("name", data.name);
      formData.append("family", data.family);
      if (data.weight) formData.append("weight", data.weight);
      if (data.style) formData.append("style", data.style);

      const res = await fetch("/api/fonts", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to upload font");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fonts"] });
    },
  });
}

export function useDeleteFont() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/fonts/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete font");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fonts"] });
    },
  });
}
