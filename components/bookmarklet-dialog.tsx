"use client";

import { useCallback, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { BookmarkPlus, Check, Copy, Sparkles, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { buildBookmarkletCode } from "@/lib/share-lists";

interface BookmarkletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BookmarkletDialog({
  open,
  onOpenChange,
}: BookmarkletDialogProps) {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "http://localhost:3000";
  const bookmarkletCode = buildBookmarkletCode(origin);

  // Callback ref: se ejecuta exactamente cuando el <a> se monta dentro del DialogPortal
  const setAnchorRef = useCallback(
    (node: HTMLAnchorElement | null) => {
      if (node) {
        node.setAttribute("href", bookmarkletCode);
        node.setAttribute("draggable", "true");
      }
    },
    [bookmarkletCode]
  );

  function handleDragStart(event: DragEvent<HTMLAnchorElement>) {
    event.dataTransfer.effectAllowed = "copyLink";
    event.dataTransfer.setData("text/uri-list", bookmarkletCode);
    event.dataTransfer.setData("text/plain", bookmarkletCode);
  }

  async function handleCopySnippet() {
    await navigator.clipboard.writeText(bookmarkletCode);
    setCopied(true);
    toast.success("Código del marcador copiado", {
      description:
        "Creá un marcador nuevo en Brave (Ctrl+D → Más) y pegá este código en el campo URL.",
    });
    window.setTimeout(() => setCopied(false), 2500);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="size-4 text-amber-500" />
            Botón «Guardar en 1 Clic»
          </DialogTitle>
          <DialogDescription>
            Agregá productos a PrecioRadar mientras navegás cualquier tienda
            online sin copiar ni pegar enlaces.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Draggable Bookmarklet Pill */}
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/40 p-6 text-center">
            <a
              ref={setAnchorRef}
              draggable
              onDragStart={handleDragStart}
              onClick={(e) => {
                e.preventDefault();
                toast.info("Arrastrá este botón hacia tu barra de marcadores", {
                  description:
                    "Mantené presionado el botón y soltalo arriba en la barra de favoritos de Brave.",
                });
              }}
              className="inline-flex cursor-grab select-none items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform hover:scale-105 active:cursor-grabbing"
            >
              <Sparkles className="pointer-events-none size-4" />
              Guardar en PrecioRadar
            </a>
            <p className="text-xs text-muted-foreground">
              Arrastrá este botón directamente hasta la{" "}
              <strong>barra de marcadores</strong> de Brave, Chrome, Edge o Arc
              (<kbd className="rounded border px-1 py-0.5 text-[10px]">Ctrl+Shift+B</kbd>{" "}
              para mostrarla).
            </p>
          </div>

          <div className="space-y-2 text-xs text-muted-foreground">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <BookmarkPlus className="size-3.5" />
              ¿Cómo funciona?
            </p>
            <ol className="list-inside list-decimal space-y-1 leading-relaxed">
              <li>Entrás a cualquier producto en Amazon, Frávega, Mercado Libre, etc.</li>
              <li>Hacés clic en <strong>Guardar en PrecioRadar</strong> en tus marcadores.</li>
              <li>Se abre tu radar y extrae el precio e historial automáticamente.</li>
            </ol>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            onClick={handleCopySnippet}
            className="sm:mr-auto"
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5" />
            )}
            {copied ? "Código copiado" : "Copiar código manual"}
          </Button>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Listo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
