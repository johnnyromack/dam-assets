"use client";

import { useState, useRef, useCallback, useMemo } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Lock,
  Unlock,
  Type,
  Image as ImageIcon,
  Square,
  Circle,
  Minus,
  Layers,
  Eye,
  EyeOff,
  Copy,
  GripVertical,
  Pencil,
  Check,
  X,
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  Trash2,
  CheckSquare,
} from "lucide-react";

export interface LayerInfo {
  id: string;
  type: string;
  name: string;
  editable: boolean;
  fieldType?: "text" | "image";
  label?: string;
  visible: boolean;
  groupId?: string | null;
  groupName?: string | null;
}

interface LayerGroup {
  id: string;
  name: string;
  visible: boolean;
  children: LayerInfo[];
}

type LayerTreeItem =
  | { kind: "group"; group: LayerGroup }
  | { kind: "layer"; layer: LayerInfo };

interface LayerPanelProps {
  layers: LayerInfo[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string) => void;
  onToggleEditable: (id: string) => void;
  onChangeFieldType: (id: string, type: "text" | "image") => void;
  onChangeLabel: (id: string, label: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleGroupVisibility?: (groupId: string) => void;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  onRenameLayer?: (id: string, name: string) => void;
  onDuplicate?: (id: string) => void;
  onDelete?: (id: string) => void;
  onSelectAll?: () => void;
  allSelected?: boolean;
  readOnly?: boolean;
}

const typeIcons: Record<string, React.ElementType> = {
  "i-text": Type,
  textbox: Type,
  text: Type,
  image: ImageIcon,
  rect: Square,
  circle: Circle,
  ellipse: Circle,
  line: Minus,
  path: Minus,
  group: Layers,
  polygon: Square,
};

/**
 * Build a tree of groups and loose layers from the flat layer list.
 * Preserves display order (reversed = topmost first).
 */
function buildLayerTree(displayLayers: LayerInfo[]): LayerTreeItem[] {
  const tree: LayerTreeItem[] = [];
  const groupMap = new Map<string, LayerGroup>();
  const groupInsertOrder: string[] = [];

  for (const layer of displayLayers) {
    if (layer.groupId) {
      let group = groupMap.get(layer.groupId);
      if (!group) {
        group = {
          id: layer.groupId,
          name: layer.groupName || layer.groupId,
          visible: true,
          children: [],
        };
        groupMap.set(layer.groupId, group);
        groupInsertOrder.push(layer.groupId);
        // Insert group placeholder in tree at the position of its first child
        tree.push({ kind: "group", group });
      }
      group.children.push(layer);
    } else {
      tree.push({ kind: "layer", layer });
    }
  }

  // Derive group visibility: all children visible → group visible
  for (const group of groupMap.values()) {
    group.visible = group.children.every((c) => c.visible);
  }

  return tree;
}

export function LayerPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onToggleEditable,
  onChangeFieldType,
  onChangeLabel,
  onToggleVisibility,
  onToggleGroupVisibility,
  onReorder,
  onRenameLayer,
  onDuplicate,
  onDelete,
  onSelectAll,
  allSelected = false,
  readOnly = false,
}: LayerPanelProps) {
  // Reverse so topmost canvas layer appears first in the panel
  const displayLayers = useMemo(() => [...layers].reverse(), [layers]);

  // Build tree from display layers
  const layerTree = useMemo(() => buildLayerTree(displayLayers), [displayLayers]);

  // Check if there are any groups at all
  const hasGroups = useMemo(
    () => layerTree.some((item) => item.kind === "group"),
    [layerTree]
  );

  // Collapsed groups — all collapsed by default
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set(["__all_collapsed_by_default__"])
  );
  // Track if user has manually interacted — if not, all groups start collapsed
  const [userInteracted, setUserInteracted] = useState(false);

  const isGroupCollapsed = useCallback(
    (groupId: string) => {
      if (!userInteracted) return true; // default: collapsed
      return collapsedGroups.has(groupId);
    },
    [collapsedGroups, userInteracted]
  );

  const toggleGroupCollapse = useCallback(
    (groupId: string) => {
      setUserInteracted(true);
      setCollapsedGroups((prev) => {
        const next = new Set(prev);
        // On first interaction, initialize from current tree
        if (!userInteracted) {
          next.clear();
          // All groups start collapsed, so add all except the one being toggled
          for (const item of layerTree) {
            if (item.kind === "group" && item.group.id !== groupId) {
              next.add(item.group.id);
            }
          }
        } else {
          if (next.has(groupId)) {
            next.delete(groupId);
          } else {
            next.add(groupId);
          }
        }
        return next;
      });
    },
    [userInteracted, layerTree]
  );

  const expandAll = useCallback(() => {
    setUserInteracted(true);
    setCollapsedGroups(new Set());
  }, []);

  const collapseAll = useCallback(() => {
    setUserInteracted(true);
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      for (const item of layerTree) {
        if (item.kind === "group") {
          next.add(item.group.id);
        }
      }
      return next;
    });
  }, [layerTree]);

  // Drag state — only initiated from grip handle
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Drag handlers — grip handle triggers drag on the parent row
  const handleGripMouseDown = useCallback(
    (e: React.MouseEvent, displayIndex: number) => {
      e.stopPropagation();
      const row = (e.currentTarget as HTMLElement).closest(
        "[data-layer-row]"
      ) as HTMLElement | null;
      if (!row) return;
      row.draggable = true;
      dragIndexRef.current = displayIndex;

      const cleanup = () => {
        row.draggable = false;
        document.removeEventListener("mouseup", cleanup);
      };
      document.addEventListener("mouseup", cleanup);
    },
    []
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent, displayIndex: number) => {
      if (dragIndexRef.current !== displayIndex) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(displayIndex));
      setDraggingIndex(displayIndex);
    },
    []
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, displayIndex: number) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      setDragOverIndex(displayIndex);
    },
    []
  );

  const handleDrop = useCallback(
    (e: React.DragEvent, displayIndex: number) => {
      e.preventDefault();
      const fromDisplay = dragIndexRef.current;
      if (fromDisplay === null || fromDisplay === displayIndex || !onReorder) {
        setDragOverIndex(null);
        setDraggingIndex(null);
        dragIndexRef.current = null;
        return;
      }
      const fromOriginal = layers.length - 1 - fromDisplay;
      const toOriginal = layers.length - 1 - displayIndex;
      onReorder(fromOriginal, toOriginal);
      setDragOverIndex(null);
      setDraggingIndex(null);
      dragIndexRef.current = null;
    },
    [onReorder, layers.length]
  );

  const handleDragEnd = useCallback(() => {
    setDragOverIndex(null);
    setDraggingIndex(null);
    dragIndexRef.current = null;
  }, []);

  const startRename = (layer: LayerInfo) => {
    setRenamingId(layer.id);
    setRenameValue(layer.label || layer.name);
  };

  const confirmRename = () => {
    if (renamingId && renameValue.trim() && onRenameLayer) {
      onRenameLayer(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  const cancelRename = () => {
    setRenamingId(null);
  };

  // Get display index for a layer (for drag reorder)
  const getDisplayIndex = useCallback(
    (layerId: string) => displayLayers.findIndex((l) => l.id === layerId),
    [displayLayers]
  );

  // Render a single layer row
  const renderLayerRow = (layer: LayerInfo, indented: boolean) => {
    const displayIndex = getDisplayIndex(layer.id);
    const Icon = typeIcons[layer.type.toLowerCase()] || Layers;
    const isSelected = selectedLayerId === layer.id;
    const isRenaming = renamingId === layer.id;
    const isDragOver =
      dragOverIndex === displayIndex && draggingIndex !== displayIndex;

    return (
      <div
        key={layer.id}
        data-layer-row
        onDragStart={(e) => handleDragStart(e, displayIndex)}
        onDragOver={(e) => handleDragOver(e, displayIndex)}
        onDrop={(e) => handleDrop(e, displayIndex)}
        onDragEnd={handleDragEnd}
        className={`rounded-md border p-1.5 transition-colors ${
          indented ? "ml-4" : ""
        } ${draggingIndex === displayIndex ? "opacity-40" : ""} ${
          isSelected
            ? "border-primary bg-primary/5"
            : "border-transparent hover:bg-muted"
        } ${
          isDragOver ? "border-primary border-dashed bg-primary/10" : ""
        }`}
        onClick={() => onSelectLayer(layer.id)}
      >
        {/* Row 1: icon + name + action buttons */}
        <div className="flex items-center gap-1">
          {/* Grip handle — drag starts here */}
          {!readOnly && onReorder && (
            <div
              className="shrink-0 cursor-grab active:cursor-grabbing p-0.5 text-muted-foreground/40 hover:text-muted-foreground"
              onMouseDown={(e) => handleGripMouseDown(e, displayIndex)}
              title="Arrastar para reordenar"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </div>
          )}

          <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />

          {/* Name / Rename */}
          {isRenaming ? (
            <div
              className="flex flex-1 items-center gap-1 min-w-0"
              onClick={(e) => e.stopPropagation()}
            >
              <Input
                className="h-5 text-[11px] flex-1 px-1"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") confirmRename();
                  if (e.key === "Escape") cancelRename();
                }}
                autoFocus
              />
              <button
                className="shrink-0 p-0.5 text-green-600 hover:text-green-700"
                onClick={confirmRename}
                title="Confirmar"
              >
                <Check className="h-3 w-3" />
              </button>
              <button
                className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground"
                onClick={cancelRename}
                title="Cancelar"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <span
              className="flex-1 truncate text-[11px] font-medium min-w-0 cursor-pointer"
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (!readOnly && onRenameLayer) startRename(layer);
              }}
              title={layer.label || layer.name}
            >
              {layer.label || layer.name}
            </span>
          )}

          {/* Action buttons — always visible */}
          {!readOnly && !isRenaming && (
            <div className="flex items-center shrink-0">
              {isSelected && onRenameLayer && (
                <button
                  className="p-0.5 hover:text-foreground text-muted-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    startRename(layer);
                  }}
                  title="Renomear"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}

              <button
                className="p-0.5 hover:text-foreground text-muted-foreground"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(layer.id);
                }}
                title={layer.visible ? "Ocultar" : "Mostrar"}
              >
                {layer.visible ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-orange-400" />
                )}
              </button>

              <button
                className={`p-0.5 hover:text-foreground ${
                  layer.editable
                    ? "text-green-500"
                    : "text-muted-foreground"
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleEditable(layer.id);
                }}
                title={
                  layer.editable
                    ? "Editável — clique para bloquear"
                    : "Bloqueado — clique para desbloquear"
                }
              >
                {layer.editable ? (
                  <Unlock className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
              </button>

              {onDelete && (
                <button
                  className="p-0.5 hover:text-destructive text-muted-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(layer.id);
                  }}
                  title="Excluir camada"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Duplicate button — when selected */}
        {!readOnly && isSelected && onDuplicate && (
          <div className="mt-1 flex items-center gap-0.5 pl-5">
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              title="Duplicar camada"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(layer.id);
              }}
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>
        )}

        {/* Editable field config — when selected + editable */}
        {!readOnly && layer.editable && isSelected && (
          <div className="mt-1.5 space-y-1.5 pl-5">
            <div>
              <label className="text-[10px] text-muted-foreground">
                Tipo do campo
              </label>
              <Select
                value={layer.fieldType || "text"}
                onValueChange={(val) =>
                  onChangeFieldType(
                    layer.id,
                    val as "text" | "image"
                  )
                }
              >
                <SelectTrigger className="h-6 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Texto</SelectItem>
                  <SelectItem value="image">Imagem</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">
                Rótulo
              </label>
              <Input
                className="h-6 text-[11px]"
                placeholder="Ex: Título, Logo..."
                value={layer.label || ""}
                onChange={(e) =>
                  onChangeLabel(layer.id, e.target.value)
                }
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col border-r bg-background overflow-hidden">
      <div className="flex items-center justify-between border-b px-3 py-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {!readOnly && onSelectAll && (
            <button
              className={`p-0.5 hover:text-foreground ${
                allSelected ? "text-green-500" : "text-muted-foreground"
              }`}
              onClick={onSelectAll}
              title="Selecionar todas as camadas"
            >
              {allSelected ? (
                <CheckSquare className="h-3.5 w-3.5" />
              ) : (
                <Square className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          <h3 className="text-sm font-semibold">Camadas</h3>
        </div>
        <div className="flex items-center gap-1">
          {hasGroups && (
            <button
              className="p-0.5 hover:text-foreground text-muted-foreground"
              onClick={expandAll}
              title="Expandir todos os grupos"
            >
              <ChevronsUpDown className="h-3.5 w-3.5" />
            </button>
          )}
          <Badge variant="secondary" className="text-[10px]">
            {layers.length}
          </Badge>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-0.5 p-2">
          {layerTree.map((item) => {
            if (item.kind === "layer") {
              return renderLayerRow(item.layer, false);
            }

            // Group header + children
            const { group } = item;
            const collapsed = isGroupCollapsed(group.id);

            return (
              <div key={`group-${group.id}`}>
                {/* Group header */}
                <div
                  className="flex items-center gap-1 rounded-md border border-transparent p-1.5 hover:bg-muted/50 cursor-pointer select-none"
                  onClick={() => toggleGroupCollapse(group.id)}
                >
                  {/* Chevron */}
                  {collapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  )}

                  <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />

                  <span className="flex-1 truncate text-[11px] font-semibold min-w-0">
                    {group.name}
                  </span>

                  <Badge
                    variant="outline"
                    className="text-[9px] px-1 py-0 h-4 shrink-0"
                  >
                    {group.children.length}
                  </Badge>

                  {/* Group visibility toggle */}
                  {!readOnly && onToggleGroupVisibility && (
                    <button
                      className="p-0.5 hover:text-foreground text-muted-foreground"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleGroupVisibility(group.id);
                      }}
                      title={
                        group.visible
                          ? "Ocultar grupo"
                          : "Mostrar grupo"
                      }
                    >
                      {group.visible ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-orange-400" />
                      )}
                    </button>
                  )}
                </div>

                {/* Group children — shown when expanded */}
                {!collapsed &&
                  group.children.map((child) =>
                    renderLayerRow(child, true)
                  )}
              </div>
            );
          })}

          {layers.length === 0 && (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Nenhuma camada. Faça upload de um SVG.
            </p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
