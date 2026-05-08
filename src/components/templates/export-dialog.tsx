"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, Loader2 } from "lucide-react";

export type ExportFormat = "png" | "jpg" | "pdf-compact" | "pdf-print";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (format: ExportFormat) => Promise<void>;
  allowedFormats?: ExportFormat[];
}

const FORMAT_OPTIONS: {
  value: ExportFormat;
  label: string;
  description: string;
}[] = [
  {
    value: "png",
    label: "PNG",
    description: "Imagem com transparência, ideal para web",
  },
  {
    value: "jpg",
    label: "JPG",
    description: "Imagem comprimida, menor tamanho",
  },
  {
    value: "pdf-compact",
    label: "PDF Compacto (72 DPI)",
    description: "Otimizado para tela/email",
  },
  {
    value: "pdf-print",
    label: "PDF Impressão (300 DPI)",
    description: "Alta qualidade para gráfica",
  },
];

export function ExportDialog({
  open,
  onOpenChange,
  onExport,
  allowedFormats,
}: ExportDialogProps) {
  const visibleOptions =
    allowedFormats && allowedFormats.length > 0
      ? FORMAT_OPTIONS.filter((opt) => allowedFormats.includes(opt.value))
      : FORMAT_OPTIONS;

  const [format, setFormat] = useState<ExportFormat>(
    visibleOptions[0]?.value ?? "png"
  );
  const [exporting, setExporting] = useState(false);

  // Reset format when allowed formats change
  useEffect(() => {
    if (visibleOptions.length > 0 && !visibleOptions.some((o) => o.value === format)) {
      setFormat(visibleOptions[0].value);
    }
  }, [allowedFormats]);

  const handleExport = async () => {
    setExporting(true);
    try {
      await onExport(format);
      onOpenChange(false);
    } catch (err) {
      console.error("Export failed:", err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Exportar Template</DialogTitle>
          <DialogDescription>
            Escolha o formato de exportação
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <Select
            value={format}
            onValueChange={(v) => setFormat(v as ExportFormat)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {visibleOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  <div className="flex flex-col">
                    <span className="font-medium">{opt.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {opt.description}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={exporting}
          >
            Cancelar
          </Button>
          <Button onClick={handleExport} disabled={exporting}>
            {exporting ? (
              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-1 h-4 w-4" />
            )}
            Baixar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
