"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    const detail = body.detail ? ` (${body.detail})` : "";
    return (body.error || fallback) + detail;
  } catch {
    return fallback;
  }
}

export function useUserTemplates() {
  return useQuery({
    queryKey: ["user-templates"],
    queryFn: async () => {
      const res = await fetch("/api/user-templates");
      if (!res.ok) throw new Error("Failed to fetch user templates");
      return res.json();
    },
  });
}

export function useUserTemplate(id: string) {
  return useQuery({
    queryKey: ["user-templates", id],
    queryFn: async () => {
      const res = await fetch(`/api/user-templates/${id}`);
      if (!res.ok) throw new Error("Failed to fetch user template");
      return res.json();
    },
    enabled: !!id,
  });
}

export function useSaveUserTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      canvasData: Record<string, unknown>;
      sourceAssetId: string;
      thumbnail?: string;
    }) => {
      const res = await fetch("/api/user-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(await parseError(res, "Erro ao salvar template"));
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-templates"] });
    },
  });
}

export function useUpdateUserTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string;
      data: { name?: string; canvasData?: Record<string, unknown>; thumbnail?: string };
    }) => {
      const res = await fetch(`/api/user-templates/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(await parseError(res, "Erro ao atualizar template"));
      }
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["user-templates"] });
      queryClient.invalidateQueries({ queryKey: ["user-templates", variables.id] });
    },
  });
}

export function useDuplicateUserTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/user-templates/${id}/duplicate`, {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(await parseError(res, "Erro ao duplicar template"));
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-templates"] });
    },
  });
}

export function useDeleteUserTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/user-templates/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error(await parseError(res, "Erro ao excluir template"));
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-templates"] });
    },
  });
}
