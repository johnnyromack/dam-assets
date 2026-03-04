"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Plus, X, Loader2, Tag } from "lucide-react";
import { toast } from "sonner";

interface TagData {
  id: string;
  name: string;
  color: string;
}

interface TagSelectorProps {
  assetId: string;
  currentTags: Array<{ tag: TagData }>;
  canEdit: boolean;
}

export function TagSelector({ assetId, currentTags, canEdit }: TagSelectorProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [newTagName, setNewTagName] = useState("");

  const { data: allTags } = useQuery<Array<TagData & { _count: { assets: number } }>>({
    queryKey: ["tags"],
    queryFn: async () => {
      const res = await fetch("/api/tags");
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
  });

  const addTag = useMutation({
    mutationFn: async (tagId: string) => {
      const res = await fetch(`/api/assets/${assetId}/tags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tagId }),
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
    },
    onError: () => toast.error("Erro ao adicionar tag"),
  });

  const removeTag = useMutation({
    mutationFn: async (tagId: string) => {
      const res = await fetch(`/api/assets/${assetId}/tags?tagId=${tagId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["asset", assetId] });
    },
    onError: () => toast.error("Erro ao remover tag"),
  });

  const createTag = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) throw new Error("Failed");
      return res.json();
    },
    onSuccess: (tag) => {
      queryClient.invalidateQueries({ queryKey: ["tags"] });
      addTag.mutate(tag.id);
      setNewTagName("");
    },
    onError: () => toast.error("Erro ao criar tag"),
  });

  const currentTagIds = new Set(currentTags.map((t) => t.tag.id));
  const availableTags = allTags?.filter((t) => !currentTagIds.has(t.id)) || [];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {currentTags.map(({ tag }) => (
          <Badge
            key={tag.id}
            variant="outline"
            className="gap-1"
            style={{ borderColor: tag.color, color: tag.color }}
          >
            {tag.name}
            {canEdit && (
              <button
                onClick={() => removeTag.mutate(tag.id)}
                className="ml-1 hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </Badge>
        ))}
      </div>

      {canEdit && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-7 text-xs">
              <Plus className="mr-1 h-3 w-3" />
              Adicionar Tag
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-2" align="start">
            <div className="space-y-2">
              {availableTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {availableTags.map((tag) => (
                    <button
                      key={tag.id}
                      onClick={() => {
                        addTag.mutate(tag.id);
                        setOpen(false);
                      }}
                      className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs transition-colors hover:bg-muted"
                      style={{ borderColor: tag.color, color: tag.color }}
                    >
                      {tag.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-1">
                <Input
                  placeholder="Nova tag..."
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  className="h-7 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newTagName.trim()) {
                      createTag.mutate(newTagName.trim());
                    }
                  }}
                />
                <Button
                  size="sm"
                  className="h-7 px-2"
                  disabled={!newTagName.trim() || createTag.isPending}
                  onClick={() => createTag.mutate(newTagName.trim())}
                >
                  {createTag.isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Plus className="h-3 w-3" />
                  )}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
