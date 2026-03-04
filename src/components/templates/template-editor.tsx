"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Type,
  Square,
  Circle,
  Image as ImageIcon,
  Trash2,
  Copy,
  Undo2,
  Redo2,
  Download,
  Save,
  ZoomIn,
  ZoomOut,
  Layers,
  Bold,
  Italic,
} from "lucide-react";
import { Separator } from "@/components/ui/separator";

interface TemplateEditorProps {
  initialData?: Record<string, unknown>;
  onSave?: (canvasData: Record<string, unknown>) => void;
  readOnly?: boolean;
  editableFields?: Record<string, unknown>;
}

export function TemplateEditor({
  initialData,
  onSave,
  readOnly = false,
  editableFields,
}: TemplateEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fabricRef = useRef<any>(null);
  const [selectedObject, setSelectedObject] = useState<any>(null);
  const [canvasReady, setCanvasReady] = useState(false);

  // Dynamic import of fabric.js (client-only)
  useEffect(() => {
    let mounted = true;

    async function initCanvas() {
      const fabric = await import("fabric");

      if (!mounted || !canvasRef.current) return;

      const canvas = new fabric.Canvas(canvasRef.current, {
        width: 800,
        height: 600,
        backgroundColor: "#ffffff",
        selection: !readOnly,
      });

      fabricRef.current = canvas;

      // Load initial data
      if (initialData && Object.keys(initialData).length > 0) {
        try {
          await canvas.loadFromJSON(initialData);
          canvas.renderAll();
        } catch (err) {
          console.error("Failed to load canvas data:", err);
        }
      }

      canvas.on("selection:created", (e: any) => {
        setSelectedObject(e.selected?.[0] || null);
      });
      canvas.on("selection:updated", (e: any) => {
        setSelectedObject(e.selected?.[0] || null);
      });
      canvas.on("selection:cleared", () => {
        setSelectedObject(null);
      });

      setCanvasReady(true);
    }

    initCanvas();

    return () => {
      mounted = false;
      if (fabricRef.current) {
        fabricRef.current.dispose();
      }
    };
  }, []);

  const addText = useCallback(async () => {
    const fabric = await import("fabric");
    const canvas = fabricRef.current;
    if (!canvas) return;

    const text = new fabric.IText("Texto editável", {
      left: 100,
      top: 100,
      fontSize: 24,
      fontFamily: "Arial",
      fill: "#000000",
    });

    canvas.add(text);
    canvas.setActiveObject(text);
    canvas.renderAll();
  }, []);

  const addRect = useCallback(async () => {
    const fabric = await import("fabric");
    const canvas = fabricRef.current;
    if (!canvas) return;

    const rect = new fabric.Rect({
      left: 100,
      top: 100,
      width: 200,
      height: 150,
      fill: "#e2e8f0",
      stroke: "#94a3b8",
      strokeWidth: 1,
    });

    canvas.add(rect);
    canvas.setActiveObject(rect);
    canvas.renderAll();
  }, []);

  const addCircle = useCallback(async () => {
    const fabric = await import("fabric");
    const canvas = fabricRef.current;
    if (!canvas) return;

    const circle = new fabric.Circle({
      left: 100,
      top: 100,
      radius: 75,
      fill: "#e2e8f0",
      stroke: "#94a3b8",
      strokeWidth: 1,
    });

    canvas.add(circle);
    canvas.setActiveObject(circle);
    canvas.renderAll();
  }, []);

  const addImage = useCallback(async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const fabric = await import("fabric");
      const canvas = fabricRef.current;
      if (!canvas) return;

      const reader = new FileReader();
      reader.onload = async (ev) => {
        const img = await fabric.FabricImage.fromURL(ev.target?.result as string);
        img.scaleToWidth(300);
        canvas.add(img);
        canvas.setActiveObject(img);
        canvas.renderAll();
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }, []);

  const deleteSelected = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const active = canvas.getActiveObjects();
    if (active.length) {
      active.forEach((obj: any) => canvas.remove(obj));
      canvas.discardActiveObject();
      canvas.renderAll();
    }
  }, []);

  const duplicateSelected = useCallback(async () => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const active = canvas.getActiveObject();
    if (!active) return;

    const cloned = await active.clone();
    cloned.set({ left: (active.left || 0) + 20, top: (active.top || 0) + 20 });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.renderAll();
  }, []);

  const handleSave = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || !onSave) return;

    const json = canvas.toJSON();
    onSave(json);
  }, [onSave]);

  const handleExport = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const dataUrl = canvas.toDataURL({
      format: "png",
      quality: 1,
      multiplier: 2,
    });

    const link = document.createElement("a");
    link.download = "template-export.png";
    link.href = dataUrl;
    link.click();
  }, []);

  return (
    <div className="flex h-[calc(100vh-120px)] flex-col">
      {/* Toolbar */}
      {!readOnly && (
        <div className="flex items-center gap-1 border-b bg-background p-2">
          <Button variant="ghost" size="icon" onClick={addText} title="Texto">
            <Type className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={addRect} title="Retângulo">
            <Square className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={addCircle} title="Círculo">
            <Circle className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={addImage} title="Imagem">
            <ImageIcon className="h-4 w-4" />
          </Button>

          <Separator orientation="vertical" className="mx-1 h-6" />

          <Button
            variant="ghost"
            size="icon"
            onClick={duplicateSelected}
            disabled={!selectedObject}
            title="Duplicar"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={deleteSelected}
            disabled={!selectedObject}
            title="Excluir"
          >
            <Trash2 className="h-4 w-4" />
          </Button>

          <Separator orientation="vertical" className="mx-1 h-6" />

          <div className="flex-1" />

          <Button variant="ghost" size="icon" onClick={handleExport} title="Exportar PNG">
            <Download className="h-4 w-4" />
          </Button>
          {onSave && (
            <Button size="sm" onClick={handleSave}>
              <Save className="mr-1 h-4 w-4" />
              Salvar
            </Button>
          )}
        </div>
      )}

      {/* Canvas area */}
      <div className="flex-1 overflow-auto bg-muted/50 p-8">
        <div className="mx-auto w-fit rounded-lg border bg-white shadow-sm">
          <canvas ref={canvasRef} />
        </div>
      </div>

      {/* Properties panel */}
      {!readOnly && selectedObject && (
        <div className="border-t bg-background p-3">
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <Label className="text-xs">X:</Label>
              <Input
                type="number"
                className="h-7 w-20"
                value={Math.round(selectedObject.left || 0)}
                onChange={(e) => {
                  selectedObject.set("left", Number(e.target.value));
                  fabricRef.current?.renderAll();
                }}
              />
            </div>
            <div className="flex items-center gap-2">
              <Label className="text-xs">Y:</Label>
              <Input
                type="number"
                className="h-7 w-20"
                value={Math.round(selectedObject.top || 0)}
                onChange={(e) => {
                  selectedObject.set("top", Number(e.target.value));
                  fabricRef.current?.renderAll();
                }}
              />
            </div>
            {selectedObject.fill !== undefined && (
              <div className="flex items-center gap-2">
                <Label className="text-xs">Cor:</Label>
                <input
                  type="color"
                  className="h-7 w-8 cursor-pointer rounded border"
                  value={selectedObject.fill || "#000000"}
                  onChange={(e) => {
                    selectedObject.set("fill", e.target.value);
                    fabricRef.current?.renderAll();
                  }}
                />
              </div>
            )}
            {selectedObject.fontSize !== undefined && (
              <div className="flex items-center gap-2">
                <Label className="text-xs">Fonte:</Label>
                <Input
                  type="number"
                  className="h-7 w-16"
                  value={selectedObject.fontSize}
                  onChange={(e) => {
                    selectedObject.set("fontSize", Number(e.target.value));
                    fabricRef.current?.renderAll();
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
