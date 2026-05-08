"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { SvgUpload } from "./svg-upload";
import { LayerPanel, type LayerInfo } from "./layer-panel";
import { AssetPickerDialog } from "./asset-picker-dialog";
import { ExportDialog, type ExportFormat } from "./export-dialog";
import { loadTemplateFonts, loadFont, type FontInfo } from "@/lib/font-loader";
import { useFonts } from "@/hooks/use-fonts";
import {
  Save,
  Download,
  ZoomIn,
  ZoomOut,
  Loader2,
  ImageIcon,
  Type,
  MousePointer,
  Trash2,
  Undo2,
  Redo2,
  Maximize2,
  Crop,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";

type ImageShape = "rectangle" | "rounded" | "circle" | "polygon";

interface EditableFieldConfig {
  [fabricObjectId: string]: {
    type: "text" | "image";
    label: string;
    constraints?: {
      fontFamily?: string;
      fontSize?: number;
      fontColor?: string;
      maxLength?: number;
      maintainAspectRatio?: boolean;
      acceptedFormats?: string[];
      maxFileSize?: number; // in MB
      allowMove?: boolean;
      fontWeight?: string;    // "bold" | "normal"
      fontStyle?: string;     // "italic" | "normal"
      underline?: boolean;
      imageShape?: ImageShape;
      borderRadius?: number;
      borderRadiusIndependent?: boolean;
      borderRadiusTL?: number;
      borderRadiusTR?: number;
      borderRadiusBR?: number;
      borderRadiusBL?: number;
      polygonShape?: string;
    };
  };
}

interface TemplateEditorProps {
  templateId?: string;
  mode: "admin" | "user";
  initialCanvasData?: Record<string, unknown>;
  initialSvgContent?: string;
  editableFields?: EditableFieldConfig;
  templateFonts?: FontInfo[];
  onSave?: (data: {
    canvasData: Record<string, unknown>;
    editableFields: EditableFieldConfig;
    s3SvgKey?: string;
    thumbnail?: string;
  }) => void;
  s3SvgKey?: string;
  assetName?: string;
  allowedExportFormats?: ExportFormat[];
  onAllowedFormatsChange?: (formats: ExportFormat[]) => void;
}

const CUSTOM_PROPS = [
  "id",
  "name",
  "selectable",
  "evented",
  "lockMovementX",
  "lockMovementY",
  "lockRotation",
  "lockScalingX",
  "lockScalingY",
  "hasControls",
  "hasBorders",
  "_isPlaceholder",
  "_placeholderType",
  "_fontId",
  "_groupId",
  "_groupName",
  "fontWeight",
  "fontStyle",
  "underline",
  "_imageShape",
  "_polygonShape",
  "_zoneBounds",
  "rx",
  "ry",
];

const WEB_SAFE_FONTS = [
  "Arial",
  "Helvetica",
  "Times New Roman",
  "Georgia",
  "Courier New",
];

const PRESET_POLYGONS: Record<string, { label: string; points: { x: number; y: number }[] }> = {
  triangle: {
    label: "Triângulo",
    points: [{ x: 0.5, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }],
  },
  diamond: {
    label: "Losango",
    points: [{ x: 0.5, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 0.5 }],
  },
  pentagon: {
    label: "Pentágono",
    points: [{ x: 0.5, y: 0 }, { x: 1, y: 0.38 }, { x: 0.81, y: 1 }, { x: 0.19, y: 1 }, { x: 0, y: 0.38 }],
  },
  hexagon: {
    label: "Hexágono",
    points: [{ x: 0.5, y: 0 }, { x: 1, y: 0.25 }, { x: 1, y: 0.75 }, { x: 0.5, y: 1 }, { x: 0, y: 0.75 }, { x: 0, y: 0.25 }],
  },
  star: {
    label: "Estrela",
    points: (() => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 2) * -1 + (Math.PI / 5) * i;
        const r = i % 2 === 0 ? 0.5 : 0.2;
        pts.push({ x: 0.5 + r * Math.cos(angle), y: 0.5 + r * Math.sin(angle) });
      }
      return pts;
    })(),
  },
};

type DrawTool = "select" | "text-zone" | "image-zone" | "crop";

/**
 * Get a canvas-space pointer from a Fabric event.
 * Tries getScenePoint (Fabric v6), falls back to getPointer.
 */
function safeGetPointer(canvas: any, evt: any): { x: number; y: number } {
  try {
    if (typeof canvas.getScenePoint === "function") {
      const pt = canvas.getScenePoint(evt);
      return { x: pt.x, y: pt.y };
    }
  } catch {
    // fallback
  }
  try {
    const pt = canvas.getPointer(evt);
    return { x: pt.x, y: pt.y };
  } catch {
    return { x: 0, y: 0 };
  }
}

/**
 * Build an SVG path string for a rectangle with independent corner radii.
 */
function buildRoundedRectPath(
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number
): string {
  // Clamp radii so they don't exceed half the side length
  const maxR = Math.min(w / 2, h / 2);
  const rtl = Math.min(tl, maxR);
  const rtr = Math.min(tr, maxR);
  const rbr = Math.min(br, maxR);
  const rbl = Math.min(bl, maxR);
  return [
    `M ${rtl} 0`,
    `L ${w - rtr} 0`,
    `Q ${w} 0 ${w} ${rtr}`,
    `L ${w} ${h - rbr}`,
    `Q ${w} ${h} ${w - rbr} ${h}`,
    `L ${rbl} ${h}`,
    `Q 0 ${h} 0 ${h - rbl}`,
    `L 0 ${rtl}`,
    `Q 0 0 ${rtl} 0`,
    "Z",
  ].join(" ");
}

/**
 * Build a Fabric clipPath object based on the image shape configuration.
 * Returns the shape at origin (0,0) with the given dimensions.
 * Caller is responsible for positioning via left/top + absolutePositioned.
 */
function buildShapeClipPath(
  w: number,
  h: number,
  shape: ImageShape,
  constraints: Record<string, any>,
  fabric: any
): any | null {
  switch (shape) {
    case "rectangle":
      return null;
    case "rounded": {
      const uniform = !constraints.borderRadiusIndependent;
      if (uniform) {
        const r = constraints.borderRadius || 8;
        return new fabric.Rect({
          left: 0,
          top: 0,
          width: w,
          height: h,
          rx: r,
          ry: r,
        });
      }
      const tl = constraints.borderRadiusTL || 0;
      const tr = constraints.borderRadiusTR || 0;
      const br = constraints.borderRadiusBR || 0;
      const bl = constraints.borderRadiusBL || 0;
      const path = buildRoundedRectPath(w, h, tl, tr, br, bl);
      return new fabric.Path(path, {
        left: 0,
        top: 0,
      });
    }
    case "circle": {
      const r = Math.min(w, h) / 2;
      return new fabric.Circle({
        left: (w - r * 2) / 2,
        top: (h - r * 2) / 2,
        radius: r,
      });
    }
    case "polygon": {
      const preset = PRESET_POLYGONS[constraints.polygonShape || "triangle"];
      if (!preset) return null;
      const pts = preset.points.map((p) => ({
        x: p.x * w,
        y: p.y * h,
      }));
      return new fabric.Polygon(pts, { left: 0, top: 0 });
    }
    default:
      return null;
  }
}

/**
 * Recursively flatten Group objects into individual FabricObjects.
 * Uses Fabric's matrix utilities for correct transform calculations.
 */
function flattenObjects(
  objects: any[],
  fabricModule: any,
  parentGroup?: { id: string; name: string }
): any[] {
  const result: any[] = [];
  for (const obj of objects) {
    if (!obj) continue; // loadSVGFromString can return null entries

    const isGroup =
      obj.type === "group" ||
      (typeof obj.getObjects === "function" && obj._objects?.length > 0);

    if (isGroup) {
      try {
        const children = obj.getObjects ? obj.getObjects() : [];
        // Get the group's full transform matrix
        const groupMatrix = obj.calcTransformMatrix();

        // Capture this group's identity to tag children
        const groupId = obj.id || obj.name || `group-${Math.random().toString(36).slice(2, 8)}`;
        const groupName = obj.name || obj.id || "Grupo";
        const thisGroup = { id: groupId, name: groupName };

        for (const child of children) {
          if (!child) continue;
          try {
            // Get child's transform relative to group
            const childRelativeMatrix = child.calcTransformMatrix();
            // Combine: group transform * child transform = absolute transform
            const absoluteMatrix =
              fabricModule.util.multiplyTransformMatrices(
                groupMatrix,
                childRelativeMatrix
              );
            // Decompose the combined matrix into position/scale/rotation
            const decomposed =
              fabricModule.util.qrDecompose(absoluteMatrix);

            child.set({
              left: decomposed.translateX,
              top: decomposed.translateY,
              scaleX: decomposed.scaleX,
              scaleY: decomposed.scaleY,
              angle: decomposed.angle || 0,
              skewX: decomposed.skewX || 0,
              skewY: decomposed.skewY || 0,
            });
            if (typeof child.setCoords === "function") {
              child.setCoords();
            }
          } catch (err) {
            console.warn("Failed to apply transform to child:", err);
          }
          // Tag child with immediate parent group metadata
          child._groupId = thisGroup.id;
          child._groupName = thisGroup.name;
          // Recurse in case of nested groups
          result.push(...flattenObjects([child], fabricModule, thisGroup));
        }
      } catch (err) {
        console.warn("Failed to flatten group, adding as-is:", err);
        result.push(obj);
      }
    } else {
      // Preserve parent group metadata if not already set (from a higher-level call)
      if (parentGroup && !obj._groupId) {
        obj._groupId = parentGroup.id;
        obj._groupName = parentGroup.name;
      }
      result.push(obj);
    }
  }
  return result;
}

export function TemplateEditor({
  templateId,
  mode,
  initialCanvasData,
  initialSvgContent,
  editableFields: initialEditableFields,
  templateFonts = [],
  onSave,
  s3SvgKey,
  assetName,
  allowedExportFormats,
  onAllowedFormatsChange,
}: TemplateEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const fabricRef = useRef<any>(null);
  const fabricModuleRef = useRef<any>(null);
  const [canvasReady, setCanvasReady] = useState(false);
  const [layers, setLayers] = useState<LayerInfo[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [selectedObject, setSelectedObject] = useState<any>(null);
  const [allLayersSelected, setAllLayersSelected] = useState(false);
  const [editableFields, setEditableFields] = useState<EditableFieldConfig>(
    initialEditableFields || {}
  );
  const [zoom, setZoom] = useState(1);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [svgLoaded, setSvgLoaded] = useState(false);
  const [svgCleared, setSvgCleared] = useState(false);
  const [showSwapConfirm, setShowSwapConfirm] = useState(false);
  const currentSvgKeyRef = useRef<string | undefined>(s3SvgKey);
  const [activeTool, setActiveTool] = useState<DrawTool>("select");
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const drawRectRef = useRef<any>(null);
  const editableFieldsRef = useRef(editableFields);
  const [, forceUpdate] = useState(0);

  // ─── Logical (unzoomed) content dimensions ───
  const contentDimsRef = useRef<{ width: number; height: number }>({ width: 800, height: 600 });

  // ─── Crop ───
  const [cropRect, setCropRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const cropObjRef = useRef<any>(null);

  // ─── Undo / Redo ───
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef(-1);
  const isRestoringRef = useRef(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // ─── Fonts ───
  const { data: apiFonts } = useFonts();
  const loadedFontsRef = useRef<Set<string>>(new Set());

  // Keep ref in sync
  useEffect(() => {
    editableFieldsRef.current = editableFields;
  }, [editableFields]);

  // ─── History helpers ───
  const pushHistory = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || isRestoringRef.current) return;
    const data = canvas.toJSON(CUSTOM_PROPS);
    // Exclude crop overlay from history
    if (data.objects) {
      data.objects = data.objects.filter((o: any) => o.id !== "__crop__");
    }
    const json = JSON.stringify(data);
    const idx = historyIndexRef.current;
    // Truncate any redo states beyond current index
    const history = historyRef.current.slice(0, idx + 1);
    history.push(json);
    // Limit to 50 entries
    if (history.length > 50) history.shift();
    historyRef.current = history;
    historyIndexRef.current = history.length - 1;
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(false);
  }, []);

  const restoreHistory = useCallback(
    async (index: number) => {
      const canvas = fabricRef.current;
      const history = historyRef.current;
      if (!canvas || index < 0 || index >= history.length) return;

      isRestoringRef.current = true;
      historyIndexRef.current = index;
      try {
        const data = JSON.parse(history[index]);
        await canvas.loadFromJSON(data);
        canvas.renderAll();
      } catch (err) {
        console.error("History restore error:", err);
      }
      isRestoringRef.current = false;
      setCanUndo(index > 0);
      setCanRedo(index < history.length - 1);
    },
    []
  );

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      restoreHistory(historyIndexRef.current - 1);
    }
  }, [restoreHistory]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      restoreHistory(historyIndexRef.current + 1);
    }
  }, [restoreHistory]);

  // Build layer list from canvas objects
  const buildLayerList = useCallback((canvas: any) => {
    try {
      const objects = canvas.getObjects();
      const ef = editableFieldsRef.current;
      const newLayers: LayerInfo[] = objects
        .filter((obj: any) => obj.id !== "__crop__")
        .map((obj: any, index: number) => {
          const objId = obj.id || `element-${index}`;
          if (!obj.id) obj.id = objId;

          const isEditable = !!ef[objId];
          return {
            id: objId,
            type: obj.type || "unknown",
            name: obj.name || objId,
            editable: isEditable,
            fieldType: ef[objId]?.type,
            label: ef[objId]?.label || "",
            visible: obj.visible !== false,
            groupId: obj._groupId || null,
            groupName: obj._groupName || null,
          };
        });
      setLayers(newLayers);
    } catch (err) {
      console.error("buildLayerList error:", err);
    }
  }, []);

  // Load SVG into canvas — flatten groups into individual elements
  const loadSvgIntoCanvas = useCallback(
    async (canvas: any, svgContent: string, fabric: any) => {
      try {
        const result = await fabric.loadSVGFromString(svgContent);
        const rawObjects: any[] = result.objects || [];
        const options = result.options;

        // Extract dimensions — viewBox is the canonical source of the SVG
        // coordinate space. width/height attributes may be percentages or
        // mismatched (e.g. 800x600 wrapper for 1:1 content).
        let svgW: number | undefined;
        let svgH: number | undefined;

        if (options?.viewBox && options.viewBox.width && options.viewBox.height) {
          svgW = options.viewBox.width;
          svgH = options.viewBox.height;
        } else if (options?.width && options?.height) {
          svgW = options.width;
          svgH = options.height;
        }

        // Filter nulls and flatten groups
        const validObjects = rawObjects.filter(Boolean);
        const flatObjects = flattenObjects(validObjects, fabric);

        let idx = 0;
        for (const obj of flatObjects) {
          if (!obj) continue;

          const svgId =
            obj.id || obj.name || `element-${idx}`;
          obj.set({
            id: svgId,
            name: obj.name || svgId,
            selectable: false,
            evented: false,
            lockMovementX: true,
            lockMovementY: true,
            lockRotation: true,
            lockScalingX: true,
            lockScalingY: true,
            hasControls: false,
            hasBorders: false,
          });
          canvas.add(obj);
          idx++;
        }

        // If still no dimensions, compute bounding box from objects
        if (!svgW || !svgH) {
          const allObjs = canvas.getObjects();
          if (allObjs.length > 0) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const o of allObjs) {
              const br = o.getBoundingRect();
              minX = Math.min(minX, br.left);
              minY = Math.min(minY, br.top);
              maxX = Math.max(maxX, br.left + br.width);
              maxY = Math.max(maxY, br.top + br.height);
            }
            svgW = Math.ceil(maxX);
            svgH = Math.ceil(maxY);
          }
        }

        if (svgW && svgH) {
          contentDimsRef.current = { width: svgW, height: svgH };
          canvas.setWidth(svgW);
          canvas.setHeight(svgH);
        }

        canvas.renderAll();
        buildLayerList(canvas);
      } catch (err) {
        console.error("Failed to load SVG:", err);
        toast.error("Erro ao carregar SVG");
      }
    },
    [buildLayerList]
  );

  // Initialize canvas
  useEffect(() => {
    let mounted = true;

    async function initCanvas() {
      try {
        const fabric = await import("fabric");
        fabricModuleRef.current = fabric;
        if (!mounted || !canvasRef.current) return;

        if (templateFonts.length > 0) {
          try {
            await loadTemplateFonts(templateFonts);
          } catch (err) {
            console.warn("Some fonts failed to load:", err);
          }
        }

        const canvas = new fabric.Canvas(canvasRef.current, {
          width: 800,
          height: 600,
          backgroundColor: "#ffffff",
          selection: mode === "admin",
          preserveObjectStacking: true,
        });

        fabricRef.current = canvas;

        // Load existing canvas data
        if (initialCanvasData && Object.keys(initialCanvasData).length > 0) {
          try {
            await canvas.loadFromJSON(initialCanvasData);
            // Restore canvas dimensions if saved
            const cw = initialCanvasData._canvasWidth as number | undefined;
            const ch = initialCanvasData._canvasHeight as number | undefined;
            if (cw && ch) {
              contentDimsRef.current = { width: cw, height: ch };
              canvas.setWidth(cw);
              canvas.setHeight(ch);
            }
            canvas.renderAll();
            applyModeRestrictions(canvas);
            buildLayerList(canvas);
            setSvgLoaded(true);
          } catch (err) {
            console.error("Failed to load canvas data:", err);
          }
        } else if (initialSvgContent) {
          await loadSvgIntoCanvas(canvas, initialSvgContent, fabric);
          setSvgLoaded(true);
        }

        canvas.on("selection:created", (e: any) => {
          const obj = e.selected?.[0];
          setSelectedObject(obj || null);
          if (obj?.id) setSelectedLayerId(obj.id);
          setAllLayersSelected(false);
        });
        canvas.on("selection:updated", (e: any) => {
          const obj = e.selected?.[0];
          setSelectedObject(obj || null);
          if (obj?.id) setSelectedLayerId(obj.id);
          setAllLayersSelected(false);
        });
        canvas.on("selection:cleared", () => {
          setSelectedObject(null);
          setAllLayersSelected(false);
        });

        // History: capture initial state
        const initialJson = JSON.stringify((canvas as any).toJSON(CUSTOM_PROPS));
        historyRef.current = [initialJson];
        historyIndexRef.current = 0;

        // History: listen for modifications
        const captureHistory = () => {
          if (!isRestoringRef.current) {
            pushHistory();
          }
        };
        canvas.on("object:modified", captureHistory);
        canvas.on("object:added", captureHistory);
        canvas.on("object:removed", captureHistory);

        setCanvasReady(true);
      } catch (err) {
        console.error("Canvas initialization error:", err);
        toast.error("Erro ao inicializar editor");
      }
    }

    initCanvas();

    return () => {
      mounted = false;
      if (fabricRef.current) {
        try {
          fabricRef.current.dispose();
        } catch {
          // ignore dispose errors
        }
        fabricRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Keyboard shortcuts (undo/redo) ───
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (isMod && e.key === "z" && e.shiftKey) ||
        (isMod && e.key === "y")
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleRedo]);

  // Apply mode restrictions — handles both admin and user modes
  const applyModeRestrictions = useCallback(
    (canvas: any) => {
      const ef = editableFieldsRef.current;
      const objects = canvas.getObjects();
      objects.forEach((obj: any) => {
        const objId = obj.id;
        const isEditable = objId && ef[objId];

        if (mode === "user") {
          if (isEditable) {
            const field = ef[objId];
            const allowMove = field.constraints?.allowMove !== false; // default true
            const isImage = field.type === "image";
            obj.set({
              selectable: true,
              evented: true,
              editable: field.type === "text",
              lockMovementX: !allowMove,
              lockMovementY: !allowMove,
              lockRotation: true,
              // Image fields: allow uniform scaling; text fields: no scaling
              lockScalingX: !isImage || !allowMove,
              lockScalingY: !isImage || !allowMove,
              hasControls: isImage && allowMove,
              hasBorders: true,
            });
            // For images: lock to uniform scaling only (no distortion)
            if (isImage && allowMove) {
              obj.set({
                lockUniScaling: true,  // only allow uniform scale
                centeredScaling: true, // scale from center
              });
            }
            // Apply admin-defined text formatting constraints
            if (field.type === "text") {
              if (field.constraints?.fontWeight) obj.set("fontWeight", field.constraints.fontWeight);
              if (field.constraints?.fontStyle) obj.set("fontStyle", field.constraints.fontStyle);
              if (field.constraints?.underline !== undefined) obj.set("underline", field.constraints.underline);
            }
          } else {
            obj.set({
              selectable: false,
              evented: false,
              lockMovementX: true,
              lockMovementY: true,
              lockRotation: true,
              lockScalingX: true,
              lockScalingY: true,
              hasControls: false,
              hasBorders: false,
            });
          }
        } else {
          // Admin mode: unlock placeholder/editable objects, lock SVG elements
          const isPlaceholder = obj._isPlaceholder;
          if (isPlaceholder || isEditable) {
            obj.set({
              selectable: true,
              evented: true,
              hasControls: true,
              hasBorders: true,
              lockMovementX: false,
              lockMovementY: false,
              lockRotation: false,
              lockScalingX: false,
              lockScalingY: false,
            });
          } else {
            obj.set({
              selectable: false,
              evented: false,
              lockMovementX: true,
              lockMovementY: true,
              lockRotation: true,
              lockScalingX: true,
              lockScalingY: true,
              hasControls: false,
              hasBorders: false,
            });
          }
        }
      });
      canvas.selection = mode === "admin";
      canvas.renderAll();
    },
    [mode]
  );

  // Handle SVG upload
  const handleSvgUploaded = useCallback(
    async (data: { s3SvgKey: string; svgContent: string }) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      currentSvgKeyRef.current = data.s3SvgKey;
      canvas.clear();
      canvas.backgroundColor = "#ffffff";

      const fabric = fabricModuleRef.current || (await import("fabric"));
      await loadSvgIntoCanvas(canvas, data.svgContent, fabric);
      setSvgLoaded(true);
      setSvgCleared(false);
      setEditableFields({});
    },
    [loadSvgIntoCanvas]
  );

  // ─── Swap/Delete SVG ───
  const handleSwapSvg = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    canvas.clear();
    canvas.backgroundColor = "#ffffff";
    canvas.renderAll();

    setSvgLoaded(false);
    setSvgCleared(true);
    setEditableFields({});
    setLayers([]);
    setSelectedObject(null);
    setSelectedLayerId(null);
    currentSvgKeyRef.current = undefined;
    setShowSwapConfirm(false);

    // Reset history
    historyRef.current = [];
    historyIndexRef.current = -1;
    setCanUndo(false);
    setCanRedo(false);
  }, []);

  // ─── Drawing tool: create text/image/crop zones ───

  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    // Non-admin can only use crop tool
    if (mode !== "admin" && activeTool !== "crop") return;

    if (activeTool === "select") {
      canvas.defaultCursor = "default";
      canvas.selection = true;
      return;
    }

    canvas.defaultCursor = "crosshair";
    canvas.selection = false;

    const handleMouseDown = (opt: any) => {
      const pointer = safeGetPointer(canvas, opt.e);
      drawStartRef.current = { x: pointer.x, y: pointer.y };

      const fabric = fabricModuleRef.current;
      if (!fabric) return;

      const isText = activeTool === "text-zone";
      const isCrop = activeTool === "crop";
      try {
        const rect = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          fill: isCrop
            ? "rgba(225,29,72,0.06)"
            : isText
              ? "rgba(59,130,246,0.08)"
              : "rgba(34,197,94,0.08)",
          stroke: isCrop ? "#e11d48" : isText ? "#3b82f6" : "#22c55e",
          strokeWidth: 2,
          strokeDashArray: [6, 4],
          selectable: false,
          evented: false,
        });
        canvas.add(rect);
        drawRectRef.current = rect;
      } catch (err) {
        console.error("Draw start error:", err);
      }
    };

    const handleMouseMove = (opt: any) => {
      if (!drawStartRef.current || !drawRectRef.current) return;
      const pointer = safeGetPointer(canvas, opt.e);
      const start = drawStartRef.current;

      const left = Math.min(start.x, pointer.x);
      const top = Math.min(start.y, pointer.y);
      const width = Math.abs(pointer.x - start.x);
      const height = Math.abs(pointer.y - start.y);

      drawRectRef.current.set({ left, top, width, height });
      canvas.renderAll();
    };

    const handleMouseUp = () => {
      if (!drawStartRef.current || !drawRectRef.current) return;
      const rect = drawRectRef.current;
      const w = rect.width || 0;
      const h = rect.height || 0;

      // Remove preview rect
      canvas.remove(rect);
      drawStartRef.current = null;
      drawRectRef.current = null;

      // Ignore tiny drags (clicks)
      if (w < 20 || h < 20) {
        canvas.renderAll();
        return;
      }

      // Handle crop tool
      if (activeTool === "crop") {
        const bounds = {
          left: Math.round(rect.left || 0),
          top: Math.round(rect.top || 0),
          width: Math.round(w),
          height: Math.round(h),
        };
        setCropRect(bounds);
        drawCropOverlay(bounds);
        setActiveTool("select");
        return;
      }

      const fabric = fabricModuleRef.current;
      if (!fabric) return;

      const isText = activeTool === "text-zone";
      const zoneId = `zone-${Date.now()}`;

      try {
        if (isText) {
          // Create an IText placeholder
          const textObj = new fabric.IText("Texto aqui", {
            left: rect.left,
            top: rect.top,
            width: w,
            fontSize: Math.min(24, h * 0.6),
            fontFamily: "Arial",
            fill: "#333333",
            fontWeight: "normal",
            fontStyle: "normal",
            underline: false,
            id: zoneId,
            name: zoneId,
            _isPlaceholder: true,
            _placeholderType: "text",
            selectable: true,
            evented: true,
            hasControls: true,
            hasBorders: true,
            lockMovementX: false,
            lockMovementY: false,
            lockRotation: false,
            lockScalingX: false,
            lockScalingY: false,
          });
          canvas.add(textObj);

          // Auto-select the new text object
          canvas.setActiveObject(textObj);
          setSelectedObject(textObj);
          setSelectedLayerId(zoneId);

          // Enter editing mode after a short delay
          setTimeout(() => {
            textObj.enterEditing();
            textObj.selectAll();
          }, 50);

          setEditableFields((prev) => ({
            ...prev,
            [zoneId]: { type: "text", label: "Texto" },
          }));
        } else {
          // Create image placeholder rect
          const imgRect = new fabric.Rect({
            left: rect.left,
            top: rect.top,
            width: w,
            height: h,
            fill: "rgba(34,197,94,0.05)",
            stroke: "#22c55e",
            strokeWidth: 2,
            strokeDashArray: [6, 4],
            rx: 4,
            ry: 4,
            id: zoneId,
            name: zoneId,
            _isPlaceholder: true,
            _placeholderType: "image",
            _imageShape: "rectangle",
            _polygonShape: undefined,
            selectable: true,
            evented: true,
            hasControls: true,
            hasBorders: true,
            lockMovementX: false,
            lockMovementY: false,
            lockRotation: false,
            lockScalingX: false,
            lockScalingY: false,
          });
          canvas.add(imgRect);

          // Add label text inside
          const label = new fabric.Text("Imagem", {
            left: (rect.left || 0) + w / 2,
            top: (rect.top || 0) + h / 2,
            fontSize: 14,
            fontFamily: "Arial",
            fill: "#22c55e",
            originX: "center",
            originY: "center",
            selectable: false,
            evented: false,
            id: `${zoneId}-label`,
            name: `${zoneId}-label`,
          });
          canvas.add(label);

          // Auto-select the new image rect
          canvas.setActiveObject(imgRect);
          setSelectedObject(imgRect);
          setSelectedLayerId(zoneId);

          setEditableFields((prev) => ({
            ...prev,
            [zoneId]: { type: "image", label: "Imagem" },
          }));
        }

        canvas.renderAll();
        buildLayerList(canvas);
      } catch (err) {
        console.error("Draw create error:", err);
      }

      // Return to select tool
      setActiveTool("select");
    };

    canvas.on("mouse:down", handleMouseDown);
    canvas.on("mouse:move", handleMouseMove);
    canvas.on("mouse:up", handleMouseUp);

    return () => {
      canvas.off("mouse:down", handleMouseDown);
      canvas.off("mouse:move", handleMouseMove);
      canvas.off("mouse:up", handleMouseUp);
    };
  }, [activeTool, mode, buildLayerList]);

  // Toggle layer editability — per individual layer
  const handleToggleEditable = useCallback(
    (layerId: string) => {
      if (mode !== "admin") return;

      const canvas = fabricRef.current;
      if (!canvas) return;

      const obj = canvas.getObjects().find((o: any) => o.id === layerId);
      if (!obj) return;

      const ef = editableFieldsRef.current;
      const isCurrentlyEditable = !!ef[layerId];

      if (isCurrentlyEditable) {
        // Lock this specific object
        obj.set({
          selectable: false,
          evented: false,
          lockMovementX: true,
          lockMovementY: true,
          lockRotation: true,
          lockScalingX: true,
          lockScalingY: true,
          hasControls: false,
          hasBorders: false,
        });
        setEditableFields((prev) => {
          const next = { ...prev };
          delete next[layerId];
          return next;
        });
      } else {
        // Unlock this specific object
        const isTextType = ["i-text", "textbox", "text"].includes(
          obj.type?.toLowerCase()
        );
        obj.set({
          selectable: true,
          evented: true,
          hasControls: true,
          hasBorders: true,
          lockMovementX: false,
          lockMovementY: false,
          lockRotation: false,
          lockScalingX: false,
          lockScalingY: false,
        });
        setEditableFields((prev) => ({
          ...prev,
          [layerId]: {
            type: isTextType ? "text" : "image",
            label: obj.name || layerId,
          },
        }));
      }

      canvas.renderAll();
    },
    [mode]
  );

  // Change field type
  const handleChangeFieldType = useCallback(
    (layerId: string, type: "text" | "image") => {
      setEditableFields((prev) => ({
        ...prev,
        [layerId]: { ...prev[layerId], type },
      }));
    },
    []
  );

  // Change label
  const handleChangeLabel = useCallback((layerId: string, label: string) => {
    setEditableFields((prev) => ({
      ...prev,
      [layerId]: { ...prev[layerId], label },
    }));
  }, []);

  // Rename layer (Fabric object name + label if editable)
  const handleRenameLayer = useCallback(
    (layerId: string, newName: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const obj = canvas.getObjects().find((o: any) => o.id === layerId);
      if (obj) {
        obj.set("name", newName);
      }

      // Update label if it's an editable field
      const ef = editableFieldsRef.current;
      if (ef[layerId]) {
        setEditableFields((prev) => ({
          ...prev,
          [layerId]: { ...prev[layerId], label: newName },
        }));
      }

      buildLayerList(canvas);
    },
    [buildLayerList]
  );

  // Reorder layers by canvas index
  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const objects = canvas.getObjects();
      const obj = objects[fromIndex];
      if (!obj) return;

      canvas.remove(obj);
      // After removing, indices shift: adjust target if source was before target
      const adjustedTo = fromIndex < toIndex ? toIndex - 1 : toIndex;
      canvas.insertAt(adjustedTo, obj);
      canvas.renderAll();
      buildLayerList(canvas);
    },
    [buildLayerList]
  );

  // Toggle visibility
  const handleToggleVisibility = useCallback((layerId: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const obj = canvas.getObjects().find((o: any) => o.id === layerId);
    if (!obj) return;

    obj.set("visible", !obj.visible);
    canvas.renderAll();

    setLayers((prev) =>
      prev.map((l) =>
        l.id === layerId ? { ...l, visible: !l.visible } : l
      )
    );
  }, []);

  // Toggle group visibility — show/hide all children of a group
  const handleToggleGroupVisibility = useCallback((groupId: string) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const groupObjects = canvas.getObjects().filter((o: any) => o._groupId === groupId);
    if (groupObjects.length === 0) return;

    const allVisible = groupObjects.every((o: any) => o.visible !== false);
    const newVisible = !allVisible;

    groupObjects.forEach((o: any) => o.set("visible", newVisible));
    canvas.renderAll();
    buildLayerList(canvas);
  }, [buildLayerList]);

  // Select layer on canvas
  const handleSelectLayer = useCallback((layerId: string) => {
    setSelectedLayerId(layerId);

    const canvas = fabricRef.current;
    if (!canvas) return;

    const obj = canvas.getObjects().find((o: any) => o.id === layerId);
    if (obj) {
      // Temporarily make selectable so we can highlight it on canvas
      const wasSelectable = obj.selectable;
      if (!wasSelectable) obj.selectable = true;
      canvas.setActiveObject(obj);
      if (!wasSelectable) obj.selectable = false;
      canvas.renderAll();
      setSelectedObject(obj);
    }
  }, []);

  // ─── Duplicate layer ───
  const handleDuplicate = useCallback(
    async (layerId: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const obj = canvas.getObjects().find((o: any) => o.id === layerId);
      if (!obj) return;

      try {
        const cloned = await obj.clone(CUSTOM_PROPS);
        const newId = `${layerId}-copy-${Date.now()}`;
        cloned.set({
          id: newId,
          name: newId,
          left: (cloned.left || 0) + 20,
          top: (cloned.top || 0) + 20,
        });
        canvas.add(cloned);
        canvas.setActiveObject(cloned);
        canvas.renderAll();
        setSelectedObject(cloned);
        setSelectedLayerId(newId);

        // If original was editable, make clone editable too
        const ef = editableFieldsRef.current;
        if (ef[layerId]) {
          setEditableFields((prev) => ({
            ...prev,
            [newId]: {
              ...prev[layerId],
              label: `${prev[layerId].label || "Campo"} (cópia)`,
            },
          }));
        }

        buildLayerList(canvas);
      } catch (err) {
        console.error("Failed to duplicate layer:", err);
        toast.error("Erro ao duplicar camada");
      }
    },
    [buildLayerList]
  );

  // Delete a layer from the canvas
  const handleDeleteLayer = useCallback(
    (layerId: string) => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const obj = canvas.getObjects().find((o: any) => o.id === layerId);
      if (!obj) return;

      canvas.remove(obj);

      // Also remove associated label if it exists (image placeholder labels)
      const labelObj = canvas.getObjects().find((o: any) => o.id === `${layerId}-label`);
      if (labelObj) canvas.remove(labelObj);

      // Remove from editable fields if tracked
      setEditableFields((prev) => {
        const next = { ...prev };
        delete next[layerId];
        return next;
      });

      // Clear selection if this was the selected object
      if (selectedObject?.id === layerId) {
        setSelectedObject(null);
        setSelectedLayerId(null);
      }

      canvas.requestRenderAll();
      buildLayerList(canvas);
    },
    [selectedObject, buildLayerList]
  );

  // Select all layers
  const handleSelectAll = useCallback(() => {
    const canvas = fabricRef.current;
    const fabric = fabricModuleRef.current;
    if (!canvas || !fabric) return;

    const objs = canvas.getObjects().filter((o: any) => o.id !== "__crop__");
    if (objs.length === 0) return;

    const sel = new fabric.ActiveSelection(objs, { canvas });
    canvas.setActiveObject(sel);
    canvas.requestRenderAll();
    setAllLayersSelected(true);
  }, []);

  // Handle image replacement for user mode
  const handleImageSelect = useCallback(
    async (imageUrl: string) => {
      const canvas = fabricRef.current;
      if (!canvas || !selectedObject) return;

      try {
        // Convert image to base64 data URI for persistence across save/load
        let persistentUrl = imageUrl;
        if (!imageUrl.startsWith("data:")) {
          try {
            const response = await fetch(imageUrl);
            const blob = await response.blob();
            persistentUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          } catch (err) {
            console.warn("Failed to convert image to base64, using URL directly:", err);
          }
        }

        const fabric =
          fabricModuleRef.current || (await import("fabric"));
        const newImg = await fabric.FabricImage.fromURL(persistentUrl, {
          crossOrigin: "anonymous",
        });

        const placeholderW =
          selectedObject.width * (selectedObject.scaleX || 1);
        const placeholderH =
          selectedObject.height * (selectedObject.scaleY || 1);

        const imgW = newImg.width || 1;
        const imgH = newImg.height || 1;

        // Store the placeholder zone bounds for movement clamping
        const zoneLeft = selectedObject.left || 0;
        const zoneTop = selectedObject.top || 0;
        const zoneBounds = {
          left: zoneLeft,
          top: zoneTop,
          width: placeholderW,
          height: placeholderH,
        };

        // Scale uniformly to cover (fill) — no distortion, image fills zone
        const uniformScale = Math.max(placeholderW / imgW, placeholderH / imgH);

        // Center the image within the placeholder area
        const offsetX = (placeholderW - imgW * uniformScale) / 2;
        const offsetY = (placeholderH - imgH * uniformScale) / 2;

        // Clip to placeholder bounds, using shape-aware clipPath (absolutePositioned)
        const clipObjId = selectedObject.id;
        const fieldConstraints = clipObjId ? editableFieldsRef.current[clipObjId]?.constraints || {} : {};
        const imageShape = (fieldConstraints.imageShape || "rectangle") as ImageShape;

        const shapeClip = buildShapeClipPath(
          placeholderW,
          placeholderH,
          imageShape,
          fieldConstraints,
          fabric
        );

        // Build the clipPath — always absolutePositioned so it stays at zone position
        const clipObj = shapeClip || new fabric.Rect({
          left: 0,
          top: 0,
          width: placeholderW,
          height: placeholderH,
        });
        clipObj.set({
          left: zoneLeft,
          top: zoneTop,
          absolutePositioned: true,
        });

        newImg.set({
          left: zoneLeft + offsetX,
          top: zoneTop + offsetY,
          scaleX: uniformScale,
          scaleY: uniformScale,
          strokeWidth: 0,
          stroke: null as any,
          clipPath: clipObj,
          id: selectedObject.id,
          name: selectedObject.name,
          _isPlaceholder: false,
          _placeholderType: selectedObject._placeholderType,
          _zoneBounds: zoneBounds,
          selectable: selectedObject.selectable,
          evented: selectedObject.evented,
          lockMovementX: selectedObject.lockMovementX,
          lockMovementY: selectedObject.lockMovementY,
          lockRotation: selectedObject.lockRotation,
          lockScalingX: selectedObject.lockScalingX,
          lockScalingY: selectedObject.lockScalingY,
          hasControls: selectedObject.hasControls,
          hasBorders: selectedObject.hasBorders,
        });

        const index = canvas.getObjects().indexOf(selectedObject);
        canvas.remove(selectedObject);

        // Remove the placeholder label text if it exists
        const labelId = `${selectedObject.id}-label`;
        const labelObj = canvas.getObjects().find((o: any) => o.id === labelId);
        if (labelObj) {
          canvas.remove(labelObj);
        }
        // Fabric v6: insertAt(index, ...objects)
        if (index >= 0) {
          canvas.insertAt(index, newImg);
        } else {
          canvas.add(newImg);
        }
        canvas.setActiveObject(newImg);
        canvas.renderAll();
        setSelectedObject(newImg);
        buildLayerList(canvas);
        toast.success("Imagem substituída");
      } catch (err) {
        console.error("Failed to replace image:", err);
        toast.error("Erro ao substituir imagem");
      }
    },
    [selectedObject, buildLayerList]
  );

  // Save handler
  const handleSave = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas || !onSave) return;

    // Temporarily remove crop overlay so it's not persisted
    const cropOverlay = cropObjRef.current;
    if (cropOverlay) canvas.remove(cropOverlay);

    const canvasData = canvas.toJSON(CUSTOM_PROPS);
    // Persist logical (unzoomed) canvas dimensions so they restore correctly
    const dims = contentDimsRef.current;
    canvasData._canvasWidth = dims.width;
    canvasData._canvasHeight = dims.height;

    // Generate thumbnail — synchronous, try multiple methods
    let thumbnail: string | undefined;

    // Method 1: Fabric toDataURL (works if canvas is not tainted)
    try {
      canvas.renderAll();
      const zoom = canvas.getZoom() || 1;
      const thumbScale = Math.min(200 / dims.width, 200 / dims.height, 1);
      const result = canvas.toDataURL({
        format: "jpeg",
        quality: 0.6,
        multiplier: thumbScale / zoom,
        enableRetinaScaling: false,
      });
      if (result && result.length > 100) {
        thumbnail = result;
        console.log("[Thumbnail] Method 1 (Fabric toDataURL) OK, size:", result.length);
      }
    } catch (e) {
      console.warn("[Thumbnail] Method 1 (Fabric toDataURL) failed:", e);
    }

    // Method 2: Raw HTML canvas element (Fabric's lower canvas)
    if (!thumbnail) {
      try {
        const el: HTMLCanvasElement | null =
          canvas.lowerCanvasEl ?? canvas.getElement?.() ?? null;
        console.log("[Thumbnail] Method 2 — canvas element:", el ? `${el.width}x${el.height}` : "null");
        if (el) {
          const maxThumb = 200;
          const ratio = Math.min(maxThumb / el.width, maxThumb / el.height, 1);
          const tmp = document.createElement("canvas");
          tmp.width = Math.round(el.width * ratio);
          tmp.height = Math.round(el.height * ratio);
          const ctx = tmp.getContext("2d");
          if (ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, tmp.width, tmp.height);
            ctx.drawImage(el, 0, 0, tmp.width, tmp.height);
            const result = tmp.toDataURL("image/jpeg", 0.6);
            if (result && result.length > 100) {
              thumbnail = result;
              console.log("[Thumbnail] Method 2 (raw canvas) OK, size:", result.length);
            }
          }
        }
      } catch (e) {
        console.warn("[Thumbnail] Method 2 (raw canvas) failed:", e);
      }
    }

    if (!thumbnail) {
      console.warn("[Thumbnail] All methods failed — saving without thumbnail");
    }

    onSave({
      canvasData,
      editableFields: editableFieldsRef.current,
      s3SvgKey: currentSvgKeyRef.current,
      thumbnail,
    });

    // Re-add crop overlay if it existed
    if (cropOverlay) canvas.add(cropOverlay);
  }, [onSave]);

  // ─── Apply zoom: resize canvas element THEN set viewport zoom ───
  const applyZoom = useCallback((canvas: any, newZoom: number) => {
    const dims = contentDimsRef.current;
    // 1. Reset zoom to 1 to avoid compounding transforms
    canvas.setZoom(1);
    // 2. Resize canvas element to zoomed dimensions (single call)
    canvas.setDimensions({
      width: dims.width * newZoom,
      height: dims.height * newZoom,
    });
    // 3. Apply zoom viewport transform
    canvas.setZoom(newZoom);
    canvas.requestRenderAll();
    setZoom(newZoom);
  }, []);

  // Zoom
  const handleZoom = useCallback(
    (direction: "in" | "out") => {
      const canvas = fabricRef.current;
      if (!canvas) return;

      const newZoom = direction === "in" ? zoom * 1.2 : zoom / 1.2;
      const clampedZoom = Math.max(0.3, Math.min(3, newZoom));
      applyZoom(canvas, clampedZoom);
    },
    [zoom, applyZoom]
  );

  // ─── Zoom to fit ───
  const handleZoomToFit = useCallback(() => {
    const canvas = fabricRef.current;
    const container = canvasContainerRef.current;
    if (!canvas || !container) return;

    const dims = contentDimsRef.current;
    // Container has padding of p-8 = 32px each side
    const containerWidth = container.clientWidth - 64;
    const containerHeight = container.clientHeight - 64;
    if (containerWidth <= 0 || containerHeight <= 0) return;

    const fitZoom = Math.min(containerWidth / dims.width, containerHeight / dims.height, 3);
    const clampedZoom = Math.max(0.1, fitZoom);
    applyZoom(canvas, clampedZoom);
  }, [applyZoom]);

  // ─── Export handler ───
  const handleExport = useCallback(async (format: ExportFormat) => {
    const canvas = fabricRef.current;
    if (!canvas) return;

    const fileName = assetName || "template-export";

    // Temporarily hide the crop overlay so it doesn't appear in the export
    const cropOverlay = cropObjRef.current;
    if (cropOverlay) cropOverlay.set("visible", false);

    // Temporarily reset zoom to 1 so export captures content at native resolution
    const prevZoom = canvas.getZoom();
    const dims = contentDimsRef.current;
    canvas.setZoom(1);
    canvas.setDimensions({ width: dims.width, height: dims.height });

    // Use manual crop if defined, otherwise export full logical content
    const exportOpts = cropRect
      ? { left: cropRect.left, top: cropRect.top, width: cropRect.width, height: cropRect.height }
      : { left: 0, top: 0, width: dims.width, height: dims.height };

    const cropW = exportOpts.width;
    const cropH = exportOpts.height;

    if (format === "png") {
      const dataUrl = canvas.toDataURL({
        ...exportOpts,
        format: "png",
        quality: 1,
        multiplier: 2,
      });
      const link = document.createElement("a");
      link.download = `${fileName}.png`;
      link.href = dataUrl;
      link.click();
    } else if (format === "jpg") {
      const dataUrl = canvas.toDataURL({
        ...exportOpts,
        format: "jpeg",
        quality: 0.85,
        multiplier: 2,
      });
      const link = document.createElement("a");
      link.download = `${fileName}.jpg`;
      link.href = dataUrl;
      link.click();
    } else if (format === "pdf-compact" || format === "pdf-print") {
      const multiplier = format === "pdf-compact" ? 1 : 300 / 72; // ~4.17
      const dataUrl = canvas.toDataURL({
        ...exportOpts,
        format: "png",
        quality: 1,
        multiplier,
      });

      const { default: jsPDF } = await import("jspdf");

      // Convert content area to mm at target DPI
      const dpi = format === "pdf-compact" ? 72 : 300;
      const widthMm = (cropW / dpi) * 25.4;
      const heightMm = (cropH / dpi) * 25.4;

      const orientation = widthMm > heightMm ? "landscape" : "portrait";
      const pdf = new jsPDF({
        orientation,
        unit: "mm",
        format: [widthMm, heightMm],
      });

      pdf.addImage(dataUrl, "PNG", 0, 0, widthMm, heightMm);
      pdf.save(
        `${fileName}-${format === "pdf-compact" ? "72dpi" : "300dpi"}.pdf`
      );
    }

    // Restore zoom and crop overlay
    applyZoom(canvas, prevZoom);
    if (cropOverlay) {
      cropOverlay.set("visible", true);
      canvas.requestRenderAll();
    }
  }, [assetName, cropRect, applyZoom]);

  // ─── Crop helpers ───
  const drawCropOverlay = useCallback(
    (bounds: { left: number; top: number; width: number; height: number }) => {
      const canvas = fabricRef.current;
      const fabric = fabricModuleRef.current;
      if (!canvas || !fabric) return;

      // Remove previous crop overlay
      if (cropObjRef.current) {
        canvas.remove(cropObjRef.current);
        cropObjRef.current = null;
      }

      const cropVisual = new fabric.Rect({
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
        fill: "transparent",
        stroke: "#e11d48",
        strokeWidth: 2,
        strokeDashArray: [8, 4],
        selectable: true,
        evented: true,
        hasControls: true,
        hasBorders: true,
        lockRotation: true,
        id: "__crop__",
        name: "__crop__",
        excludeFromExport: true,
      });

      // When user moves/resizes the crop rect, sync state
      cropVisual.on("modified", () => {
        const newBounds = {
          left: Math.round(cropVisual.left || 0),
          top: Math.round(cropVisual.top || 0),
          width: Math.round((cropVisual.width || 0) * (cropVisual.scaleX || 1)),
          height: Math.round((cropVisual.height || 0) * (cropVisual.scaleY || 1)),
        };
        // Reset scale to 1 and apply as width/height
        cropVisual.set({ scaleX: 1, scaleY: 1, width: newBounds.width, height: newBounds.height });
        setCropRect(newBounds);
      });

      canvas.add(cropVisual);
      canvas.setActiveObject(cropVisual);
      canvas.renderAll();
      cropObjRef.current = cropVisual;
    },
    []
  );

  const removeCropOverlay = useCallback(() => {
    const canvas = fabricRef.current;
    if (!canvas) return;
    if (cropObjRef.current) {
      canvas.remove(cropObjRef.current);
      cropObjRef.current = null;
    }
    setCropRect(null);
    canvas.renderAll();
  }, []);

  // ─── Font change handler ───
  const handleFontChange = useCallback(
    async (family: string) => {
      if (!selectedObject) return;

      // Load custom font if needed
      if (!WEB_SAFE_FONTS.includes(family) && !loadedFontsRef.current.has(family)) {
        const fontList = apiFonts?.fonts || apiFonts || [];
        const fontInfo = (fontList as any[]).find(
          (f: any) => f.family === family || f.name === family
        );
        if (fontInfo) {
          try {
            await loadFont({
              id: fontInfo.id,
              family: fontInfo.family || fontInfo.name,
              weight: fontInfo.weight || "400",
              style: fontInfo.style || "normal",
            });
            loadedFontsRef.current.add(family);
          } catch (err) {
            console.warn("Failed to load font:", err);
            toast.error("Erro ao carregar fonte");
            return;
          }
        }
      }

      selectedObject.set("fontFamily", family);
      fabricRef.current?.renderAll();
      forceUpdate((n) => n + 1);

      // Save font in constraints
      if (selectedObject.id && editableFieldsRef.current[selectedObject.id]) {
        setEditableFields((prev) => ({
          ...prev,
          [selectedObject.id]: {
            ...prev[selectedObject.id],
            constraints: {
              ...prev[selectedObject.id]?.constraints,
              fontFamily: family,
            },
          },
        }));
      }
    },
    [selectedObject, apiFonts]
  );

  // Re-apply mode restrictions when mode changes (e.g. "Ver como Usuário" toggle)
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !canvasReady) return;
    applyModeRestrictions(canvas);
    buildLayerList(canvas);
  }, [mode, canvasReady, applyModeRestrictions, buildLayerList]);

  // Auto-fit zoom on initial load
  useEffect(() => {
    if (!canvasReady || !svgLoaded) return;
    // Small delay to let the container layout settle
    const timer = setTimeout(() => handleZoomToFit(), 100);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasReady, svgLoaded]);

  // ─── Constrain image movement & scaling within placeholder zone ───
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !canvasReady || mode !== "user") return;

    const clampToZone = (e: any) => {
      const obj = e.target;
      if (!obj || !obj._zoneBounds || !obj._placeholderType) return;
      const zone = obj._zoneBounds;
      const objW = (obj.width || 0) * (obj.scaleX || 1);
      const objH = (obj.height || 0) * (obj.scaleY || 1);

      // The image must fully cover the zone — clamp so no zone area is exposed
      let left = obj.left;
      let top = obj.top;

      // Image can't move right past zone left (would expose left edge)
      if (left > zone.left) left = zone.left;
      // Image can't move left past zone right (would expose right edge)
      if (left + objW < zone.left + zone.width) left = zone.left + zone.width - objW;
      // Same for vertical
      if (top > zone.top) top = zone.top;
      if (top + objH < zone.top + zone.height) top = zone.top + zone.height - objH;

      obj.set({ left, top });
      obj.setCoords();
    };

    const clampScale = (e: any) => {
      const obj = e.target;
      if (!obj || !obj._zoneBounds || !obj._placeholderType) return;
      const zone = obj._zoneBounds;
      const rawW = obj.width || 1;
      const rawH = obj.height || 1;

      // Minimum scale: image must cover the entire zone
      const minScaleX = zone.width / rawW;
      const minScaleY = zone.height / rawH;
      const minScale = Math.max(minScaleX, minScaleY);

      let sx = obj.scaleX || 1;
      let sy = obj.scaleY || 1;
      // Enforce uniform scale
      const s = Math.max(sx, sy, minScale);
      obj.set({ scaleX: s, scaleY: s });

      // After scaling, re-clamp position
      clampToZone(e);
    };

    canvas.on("object:moving", clampToZone);
    canvas.on("object:scaling", clampScale);

    return () => {
      canvas.off("object:moving", clampToZone);
      canvas.off("object:scaling", clampScale);
    };
  }, [canvasReady, mode]);

  // Listen for canvas text changes to update right panel inputs
  useEffect(() => {
    const canvas = fabricRef.current;
    if (!canvas || !canvasReady) return;

    const handleTextChanged = () => forceUpdate((n) => n + 1);
    const handleObjectModified = () => forceUpdate((n) => n + 1);

    canvas.on("text:changed", handleTextChanged);
    canvas.on("object:modified", handleObjectModified);

    return () => {
      canvas.off("text:changed", handleTextChanged);
      canvas.off("object:modified", handleObjectModified);
    };
  }, [canvasReady]);

  // Rebuild layers when editableFields change
  useEffect(() => {
    if (fabricRef.current && canvasReady) {
      buildLayerList(fabricRef.current);
    }
  }, [editableFields, canvasReady, buildLayerList]);

  const selectedIsImageField =
    selectedObject?.id &&
    editableFields[selectedObject.id]?.type === "image";

  // Build font list for the Select dropdown
  const fontList = apiFonts?.fonts || apiFonts || [];
  const customFonts: { id: string; family: string }[] = Array.isArray(fontList)
    ? (fontList as any[]).map((f: any) => ({
        id: f.id,
        family: f.family || f.name,
      }))
    : [];

  return (
    <div className="flex h-[calc(100vh-120px)] flex-col">
      {/* Toolbar */}
      <div className="flex items-center gap-1 border-b bg-background p-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleZoom("out")}
          title="Diminuir zoom"
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="w-14 text-center text-xs text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleZoom("in")}
          title="Aumentar zoom"
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleZoomToFit}
          title="Ajustar ao container"
        >
          <Maximize2 className="h-4 w-4" />
        </Button>

        <Separator orientation="vertical" className="mx-1 h-6" />

        {/* Drawing tools (admin only) */}
        {mode === "admin" && svgLoaded && (
          <>
            <Button
              variant={activeTool === "select" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTool("select")}
              title="Selecionar"
              className="h-8 px-2"
            >
              <MousePointer className="mr-1 h-3.5 w-3.5" />
              <span className="text-xs">Selecionar</span>
            </Button>
            <Button
              variant={
                activeTool === "text-zone" ? "secondary" : "ghost"
              }
              size="sm"
              onClick={() => setActiveTool("text-zone")}
              title="Desenhar zona de texto"
              className="h-8 px-2"
            >
              <Type className="mr-1 h-3.5 w-3.5" />
              <span className="text-xs">Zona Texto</span>
            </Button>
            <Button
              variant={
                activeTool === "image-zone" ? "secondary" : "ghost"
              }
              size="sm"
              onClick={() => setActiveTool("image-zone")}
              title="Desenhar zona de imagem"
              className="h-8 px-2"
            >
              <ImageIcon className="mr-1 h-3.5 w-3.5" />
              <span className="text-xs">Zona Imagem</span>
            </Button>
            <Button
              variant={activeTool === "crop" ? "secondary" : cropRect ? "outline" : "ghost"}
              size="sm"
              onClick={() => {
                if (cropRect) {
                  removeCropOverlay();
                } else {
                  setActiveTool("crop");
                }
              }}
              title={cropRect ? "Remover recorte" : "Definir área de recorte"}
              className="h-8 px-2"
            >
              <Crop className="mr-1 h-3.5 w-3.5" />
              <span className="text-xs">{cropRect ? "Remover Recorte" : "Recortar"}</span>
            </Button>
            {cropRect && (
              <span className="text-[10px] text-muted-foreground">
                {cropRect.width}×{cropRect.height}
              </span>
            )}

            <Separator orientation="vertical" className="mx-1 h-6" />

            {/* Undo / Redo */}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Desfazer (Ctrl+Z)"
            >
              <Undo2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Refazer (Ctrl+Shift+Z)"
            >
              <Redo2 className="h-4 w-4" />
            </Button>
          </>
        )}

        {mode === "user" && selectedIsImageField && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAssetPickerOpen(true)}
          >
            <ImageIcon className="mr-1 h-4 w-4" />
            Trocar Imagem
          </Button>
        )}

        <div className="flex-1" />

        {/* Swap SVG button (admin only, when SVG loaded) */}
        {mode === "admin" && svgLoaded && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSwapConfirm(true)}
            title="Modificar Arquivo"
            className="h-8 px-2 text-destructive hover:text-destructive"
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            <span className="text-xs">Modificar Arquivo</span>
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setExportDialogOpen(true)}
          title="Exportar"
        >
          <Download className="h-4 w-4" />
        </Button>
        {mode === "admin" && onAllowedFormatsChange && (
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" title="Formatos de exportação permitidos">
                <Settings2 className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64" align="end">
              <div className="space-y-3">
                <p className="text-sm font-medium">Formatos permitidos</p>
                {([
                  { value: "png" as ExportFormat, label: "PNG" },
                  { value: "jpg" as ExportFormat, label: "JPG" },
                  { value: "pdf-compact" as ExportFormat, label: "PDF Compacto (72 DPI)" },
                  { value: "pdf-print" as ExportFormat, label: "PDF Impressão (300 DPI)" },
                ] as const).map((fmt) => {
                  const currentFormats = allowedExportFormats ?? [];
                  const checked = currentFormats.length === 0 || currentFormats.includes(fmt.value);
                  return (
                    <label key={fmt.value} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(val) => {
                          let next: ExportFormat[];
                          if (currentFormats.length === 0) {
                            // First interaction: start from all formats, then toggle off the unchecked one
                            next = (["png", "jpg", "pdf-compact", "pdf-print"] as ExportFormat[]).filter(
                              (f) => f !== fmt.value
                            );
                          } else if (val) {
                            next = [...currentFormats, fmt.value];
                          } else {
                            next = currentFormats.filter((f) => f !== fmt.value);
                          }
                          // Don't allow empty selection
                          if (next.length === 0) return;
                          onAllowedFormatsChange!(next);
                        }}
                      />
                      <span className="text-sm">{fmt.label}</span>
                    </label>
                  );
                })}
                <p className="text-xs text-muted-foreground">
                  Usuários só verão os formatos selecionados ao exportar.
                </p>
              </div>
            </PopoverContent>
          </Popover>
        )}
        {onSave && (
          <Button size="sm" onClick={handleSave}>
            <Save className="mr-1 h-4 w-4" />
            Salvar
          </Button>
        )}
      </div>

      {/* Main area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Layer panel (admin only) */}
        {mode === "admin" && (
          <div className="w-64 shrink-0 h-full overflow-hidden">
            <LayerPanel
              layers={layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={handleSelectLayer}
              onToggleEditable={handleToggleEditable}
              onChangeFieldType={handleChangeFieldType}
              onChangeLabel={handleChangeLabel}
              onToggleVisibility={handleToggleVisibility}
              onToggleGroupVisibility={handleToggleGroupVisibility}
              onReorder={handleReorder}
              onRenameLayer={handleRenameLayer}
              onDuplicate={handleDuplicate}
              onDelete={handleDeleteLayer}
              onSelectAll={handleSelectAll}
              allSelected={allLayersSelected}
            />
          </div>
        )}

        {/* Canvas area */}
        <div
          ref={canvasContainerRef}
          className="flex-1 overflow-auto bg-muted/50 p-8"
        >
          {((!svgLoaded && !initialCanvasData && !initialSvgContent) || svgCleared) && (
            <div className="mx-auto max-w-lg">
              <SvgUpload onUploaded={handleSvgUploaded} />
            </div>
          )}
          <div
            className={`mx-auto w-fit rounded-lg border bg-white shadow-sm ${
              (!svgLoaded && !initialCanvasData && !initialSvgContent) || svgCleared
                ? "hidden"
                : ""
            }`}
          >
            <canvas ref={canvasRef} />
          </div>
        </div>

        {/* Right panel: editable fields for user mode */}
        {mode === "user" && svgLoaded && (
          <div className="w-72 shrink-0 overflow-auto border-l bg-background p-4">
            <h3 className="mb-3 text-sm font-semibold">
              Campos Editáveis
            </h3>
            <div className="space-y-4">
              {Object.entries(editableFields).map(
                ([fieldId, field]) => {
                  const obj = fabricRef.current
                    ?.getObjects()
                    .find((o: any) => o.id === fieldId);
                  if (!obj) return null;

                  return (
                    <div key={fieldId} className="space-y-1.5">
                      <Label className="text-xs font-medium">
                        {field.label || fieldId}
                      </Label>
                      {field.type === "text" ? (
                        <Input
                          value={obj.text || ""}
                          onChange={(e) => {
                            obj.set("text", e.target.value);
                            // Re-apply admin formatting constraints
                            const c = field.constraints;
                            if (c?.fontWeight) obj.set("fontWeight", c.fontWeight);
                            if (c?.fontStyle) obj.set("fontStyle", c.fontStyle);
                            if (c?.underline !== undefined) obj.set("underline", c.underline);
                            fabricRef.current?.renderAll();
                            forceUpdate((n) => n + 1);
                          }}
                          placeholder={`Editar ${field.label || "texto"}`}
                        />
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            if (fabricRef.current) {
                              fabricRef.current.setActiveObject(obj);
                              fabricRef.current.renderAll();
                              setSelectedObject(obj);
                            }
                            setAssetPickerOpen(true);
                          }}
                        >
                          <ImageIcon className="mr-1 h-4 w-4" />
                          Trocar Imagem
                        </Button>
                      )}
                    </div>
                  );
                }
              )}

              {Object.keys(editableFields).length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Nenhum campo editável neste template
                </p>
              )}
            </div>
          </div>
        )}

        {/* Right panel: properties for admin mode — always rendered to prevent layout shift */}
        {mode === "admin" && (() => {
          if (!selectedObject) {
            return (
              <div className="w-64 shrink-0 overflow-auto border-l bg-background p-4">
                <h3 className="mb-3 text-sm font-semibold">Propriedades</h3>
                <p className="text-xs text-muted-foreground py-8 text-center">
                  Selecione um elemento no canvas
                </p>
              </div>
            );
          }
          const objId = selectedObject.id;
          const fieldConfig = objId ? editableFields[objId] : undefined;
          const isImageField = fieldConfig?.type === "image";
          const constraints = fieldConfig?.constraints || {};

          return (
            <div className="w-64 shrink-0 overflow-auto border-l bg-background p-4">
              <h3 className="mb-3 text-sm font-semibold">Propriedades</h3>
              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">ID</Label>
                  <p className="text-xs font-mono">{selectedObject.id || "—"}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Tipo</Label>
                  <p className="text-xs">{selectedObject.type}</p>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px] text-muted-foreground">X</Label>
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={Math.round(selectedObject.left || 0)}
                      onChange={(e) => {
                        selectedObject.set("left", Number(e.target.value));
                        fabricRef.current?.renderAll();
                        forceUpdate((n) => n + 1);
                      }}
                    />
                  </div>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Y</Label>
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={Math.round(selectedObject.top || 0)}
                      onChange={(e) => {
                        selectedObject.set("top", Number(e.target.value));
                        fabricRef.current?.renderAll();
                        forceUpdate((n) => n + 1);
                      }}
                    />
                  </div>
                </div>

                {/* ─── Text properties ─── */}
                {selectedObject.text !== undefined && (
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Texto</Label>
                    <Input
                      className="h-7 text-xs"
                      value={selectedObject.text}
                      onChange={(e) => {
                        selectedObject.set("text", e.target.value);
                        fabricRef.current?.renderAll();
                        forceUpdate((n) => n + 1);
                      }}
                    />
                  </div>
                )}
                {selectedObject.fontSize !== undefined && (
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Tamanho da fonte</Label>
                    <Input
                      type="number"
                      className="h-7 text-xs"
                      value={selectedObject.fontSize}
                      onChange={(e) => {
                        selectedObject.set("fontSize", Number(e.target.value));
                        fabricRef.current?.renderAll();
                        forceUpdate((n) => n + 1);
                      }}
                    />
                  </div>
                )}
                {selectedObject.fontFamily !== undefined && (
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Fonte</Label>
                    <Select
                      value={selectedObject.fontFamily}
                      onValueChange={handleFontChange}
                    >
                      <SelectTrigger className="h-7 text-xs w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          <SelectLabel>Fontes web-safe</SelectLabel>
                          {WEB_SAFE_FONTS.map((font) => (
                            <SelectItem key={font} value={font}>
                              <span style={{ fontFamily: font }}>{font}</span>
                            </SelectItem>
                          ))}
                        </SelectGroup>
                        {customFonts.length > 0 && (
                          <>
                            <SelectSeparator />
                            <SelectGroup>
                              <SelectLabel>Fontes do sistema</SelectLabel>
                              {customFonts.map((font) => (
                                <SelectItem key={font.id} value={font.family}>
                                  {font.family}
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          </>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                {selectedObject.fill !== undefined && (
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Cor</Label>
                    <input
                      type="color"
                      className="h-8 w-full cursor-pointer rounded border"
                      value={
                        typeof selectedObject.fill === "string"
                          ? selectedObject.fill
                          : "#000000"
                      }
                      onChange={(e) => {
                        selectedObject.set("fill", e.target.value);
                        fabricRef.current?.renderAll();
                        forceUpdate((n) => n + 1);
                      }}
                    />
                  </div>
                )}
                {/* ─── Bold / Italic / Underline toggles ─── */}
                {selectedObject.text !== undefined && (
                  <div>
                    <Label className="text-[10px] text-muted-foreground">Formatação</Label>
                    <div className="flex gap-1 mt-1">
                      <button
                        type="button"
                        className={`rounded px-2.5 py-1 text-xs font-bold border transition-colors ${
                          selectedObject.fontWeight === "bold"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground border-transparent hover:border-border"
                        }`}
                        onClick={() => {
                          const next = selectedObject.fontWeight === "bold" ? "normal" : "bold";
                          selectedObject.set("fontWeight", next);
                          fabricRef.current?.renderAll();
                          forceUpdate((n) => n + 1);
                          if (objId && editableFieldsRef.current[objId]) {
                            setEditableFields((prev) => ({
                              ...prev,
                              [objId]: {
                                ...prev[objId],
                                constraints: {
                                  ...prev[objId]?.constraints,
                                  fontWeight: next,
                                },
                              },
                            }));
                          }
                        }}
                      >
                        B
                      </button>
                      <button
                        type="button"
                        className={`rounded px-2.5 py-1 text-xs border transition-colors ${
                          selectedObject.fontStyle === "italic"
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground border-transparent hover:border-border"
                        }`}
                        style={{ fontStyle: "italic" }}
                        onClick={() => {
                          const next = selectedObject.fontStyle === "italic" ? "normal" : "italic";
                          selectedObject.set("fontStyle", next);
                          fabricRef.current?.renderAll();
                          forceUpdate((n) => n + 1);
                          if (objId && editableFieldsRef.current[objId]) {
                            setEditableFields((prev) => ({
                              ...prev,
                              [objId]: {
                                ...prev[objId],
                                constraints: {
                                  ...prev[objId]?.constraints,
                                  fontStyle: next,
                                },
                              },
                            }));
                          }
                        }}
                      >
                        I
                      </button>
                      <button
                        type="button"
                        className={`rounded px-2.5 py-1 text-xs border transition-colors ${
                          selectedObject.underline
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted text-muted-foreground border-transparent hover:border-border"
                        }`}
                        style={{ textDecoration: "underline" }}
                        onClick={() => {
                          const next = !selectedObject.underline;
                          selectedObject.set("underline", next);
                          fabricRef.current?.renderAll();
                          forceUpdate((n) => n + 1);
                          if (objId && editableFieldsRef.current[objId]) {
                            setEditableFields((prev) => ({
                              ...prev,
                              [objId]: {
                                ...prev[objId],
                                constraints: {
                                  ...prev[objId]?.constraints,
                                  underline: next,
                                },
                              },
                            }));
                          }
                        }}
                      >
                        U
                      </button>
                    </div>
                  </div>
                )}

                {/* ─── Image zone constraints (admin config) ─── */}
                {isImageField && (
                  <>
                    <Separator />
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Config. Imagem
                    </p>

                    {/* ─── Image Shape ─── */}
                    <div>
                      <Label className="text-[10px] text-muted-foreground">
                        Forma da imagem
                      </Label>
                      <Select
                        value={constraints.imageShape || "rectangle"}
                        onValueChange={(value: string) => {
                          setEditableFields((prev) => ({
                            ...prev,
                            [objId]: {
                              ...prev[objId],
                              constraints: {
                                ...prev[objId]?.constraints,
                                imageShape: value as ImageShape,
                              },
                            },
                          }));
                          // Update placeholder preview rx/ry
                          if (selectedObject && selectedObject._isPlaceholder) {
                            const w = selectedObject.width * (selectedObject.scaleX || 1);
                            const h = selectedObject.height * (selectedObject.scaleY || 1);
                            let rx = 4, ry = 4;
                            if (value === "rounded") {
                              const r = constraints.borderRadius || 8;
                              rx = r; ry = r;
                            } else if (value === "circle") {
                              rx = Math.min(w, h) / 2;
                              ry = Math.min(w, h) / 2;
                            }
                            selectedObject.set({ rx, ry });
                            selectedObject._imageShape = value;
                            fabricRef.current?.renderAll();
                            forceUpdate((n) => n + 1);
                          }
                        }}
                      >
                        <SelectTrigger className="h-7 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rectangle">Retângulo</SelectItem>
                          <SelectItem value="rounded">Arredondado</SelectItem>
                          <SelectItem value="circle">Círculo</SelectItem>
                          <SelectItem value="polygon">Forma personalizada</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* ─── Border radius (when shape = rounded) ─── */}
                    {constraints.imageShape === "rounded" && (
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            className="rounded"
                            checked={!!constraints.borderRadiusIndependent}
                            onChange={(e) => {
                              setEditableFields((prev) => ({
                                ...prev,
                                [objId]: {
                                  ...prev[objId],
                                  constraints: {
                                    ...prev[objId]?.constraints,
                                    borderRadiusIndependent: e.target.checked,
                                  },
                                },
                              }));
                            }}
                          />
                          Raios independentes
                        </label>
                        {!constraints.borderRadiusIndependent ? (
                          <div>
                            <Label className="text-[10px] text-muted-foreground">
                              Raio de borda (px)
                            </Label>
                            <Input
                              type="number"
                              className="h-7 text-xs"
                              min={0}
                              step={1}
                              value={constraints.borderRadius || 8}
                              onChange={(e) => {
                                const r = Number(e.target.value);
                                setEditableFields((prev) => ({
                                  ...prev,
                                  [objId]: {
                                    ...prev[objId],
                                    constraints: {
                                      ...prev[objId]?.constraints,
                                      borderRadius: r,
                                    },
                                  },
                                }));
                                if (selectedObject && selectedObject._isPlaceholder) {
                                  selectedObject.set({ rx: r, ry: r });
                                  fabricRef.current?.renderAll();
                                }
                              }}
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {([
                              ["borderRadiusTL", "↖ TL"],
                              ["borderRadiusTR", "↗ TR"],
                              ["borderRadiusBL", "↙ BL"],
                              ["borderRadiusBR", "↘ BR"],
                            ] as const).map(([key, label]) => (
                              <div key={key}>
                                <Label className="text-[10px] text-muted-foreground">
                                  {label}
                                </Label>
                                <Input
                                  type="number"
                                  className="h-7 text-xs"
                                  min={0}
                                  step={1}
                                  value={(constraints as any)[key] || 0}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setEditableFields((prev) => ({
                                      ...prev,
                                      [objId]: {
                                        ...prev[objId],
                                        constraints: {
                                          ...prev[objId]?.constraints,
                                          [key]: val,
                                        },
                                      },
                                    }));
                                    // For preview, use the max of all radii
                                    if (selectedObject && selectedObject._isPlaceholder) {
                                      const c = { ...constraints, [key]: val };
                                      const maxR = Math.max(
                                        c.borderRadiusTL || 0,
                                        c.borderRadiusTR || 0,
                                        c.borderRadiusBR || 0,
                                        c.borderRadiusBL || 0
                                      );
                                      selectedObject.set({ rx: maxR, ry: maxR });
                                      fabricRef.current?.renderAll();
                                    }
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* ─── Polygon shape selector (when shape = polygon) ─── */}
                    {constraints.imageShape === "polygon" && (
                      <div>
                        <Label className="text-[10px] text-muted-foreground">
                          Forma predefinida
                        </Label>
                        <Select
                          value={constraints.polygonShape || "triangle"}
                          onValueChange={(value: string) => {
                            setEditableFields((prev) => ({
                              ...prev,
                              [objId]: {
                                ...prev[objId],
                                constraints: {
                                  ...prev[objId]?.constraints,
                                  polygonShape: value,
                                },
                              },
                            }));
                            if (selectedObject && selectedObject._isPlaceholder) {
                              selectedObject._polygonShape = value;
                              fabricRef.current?.renderAll();
                              forceUpdate((n) => n + 1);
                            }
                          }}
                        >
                          <SelectTrigger className="h-7 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(PRESET_POLYGONS).map(([key, val]) => (
                              <SelectItem key={key} value={key}>
                                {val.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div>
                      <Label className="text-[10px] text-muted-foreground">
                        Formatos aceitos
                      </Label>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {["JPG", "PNG", "WebP", "SVG"].map((fmt) => {
                          const current = constraints.acceptedFormats || ["JPG", "PNG", "WebP"];
                          const isActive = current.includes(fmt);
                          return (
                            <button
                              key={fmt}
                              type="button"
                              className={`rounded px-2 py-0.5 text-[10px] font-medium border transition-colors ${
                                isActive
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-muted text-muted-foreground border-transparent hover:border-border"
                              }`}
                              onClick={() => {
                                const next = isActive
                                  ? current.filter((f: string) => f !== fmt)
                                  : [...current, fmt];
                                setEditableFields((prev) => ({
                                  ...prev,
                                  [objId]: {
                                    ...prev[objId],
                                    constraints: {
                                      ...prev[objId]?.constraints,
                                      acceptedFormats: next.length > 0 ? next : ["JPG"],
                                    },
                                  },
                                }));
                              }}
                            >
                              {fmt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <Label className="text-[10px] text-muted-foreground">
                        Tamanho máximo (MB)
                      </Label>
                      <Input
                        type="number"
                        className="h-7 text-xs"
                        min={0.1}
                        step={0.5}
                        value={constraints.maxFileSize || 5}
                        onChange={(e) => {
                          setEditableFields((prev) => ({
                            ...prev,
                            [objId]: {
                              ...prev[objId],
                              constraints: {
                                ...prev[objId]?.constraints,
                                maxFileSize: Number(e.target.value),
                              },
                            },
                          }));
                        }}
                      />
                    </div>
                  </>
                )}

                {/* ─── User permissions ─── */}
                {fieldConfig && (
                  <>
                    <Separator />
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Permissões do Usuário
                    </p>
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        className="rounded"
                        checked={constraints.allowMove !== false}
                        onChange={(e) => {
                          setEditableFields((prev) => ({
                            ...prev,
                            [objId]: {
                              ...prev[objId],
                              constraints: {
                                ...prev[objId]?.constraints,
                                allowMove: e.target.checked,
                              },
                            },
                          }));
                        }}
                      />
                      Permitir mover
                    </label>
                  </>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Asset picker dialog */}
      <AssetPickerDialog
        open={assetPickerOpen}
        onOpenChange={setAssetPickerOpen}
        onSelect={handleImageSelect}
        constraints={
          selectedObject?.id && editableFields[selectedObject.id]?.type === "image"
            ? editableFields[selectedObject.id].constraints
            : undefined
        }
      />

      {/* Export dialog */}
      <ExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        onExport={handleExport}
        allowedFormats={mode === "user" ? allowedExportFormats : undefined}
      />

      {/* Swap SVG confirmation dialog */}
      <AlertDialog open={showSwapConfirm} onOpenChange={setShowSwapConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Modificar Arquivo</AlertDialogTitle>
            <AlertDialogDescription>
              Isso vai remover o SVG e todos os campos editáveis. Essa ação não
              pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleSwapSvg}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
