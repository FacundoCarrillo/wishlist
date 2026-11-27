"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  Share2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  encodeSharedListSnapshot,
  generateShareSlug,
  toSharedItems,
} from "@/lib/share-lists";
import { publishSharedListToCloud } from "@/lib/wishlist-storage";
import { createClient } from "@/lib/supabase/client";
import type { WishlistProduct } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface ShareListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionName: string;
  products: WishlistProduct[];
  userId?: string | null;
}

export function ShareListDialog({
  open,
  onOpenChange,
  collectionName,
  products,
  userId,
}: ShareListDialogProps) {
  const defaultTitle =
    collectionName === "Todas" ? "Mi Wishlist en PrecioRadar" : collectionName;

  const [customTitle, setCustomTitle] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const effectiveTitle = customTitle.trim() || defaultTitle;

  async function handleGenerateLink() {
    if (products.length === 0) {
      toast.error("La lista no tiene productos para compartir.");
      return;
    }

    setIsGenerating(true);
    try {
      const slug = generateShareSlug(effectiveTitle);
      const sharedItems = toSharedItems(products);
      const payload = { t: effectiveTitle, items: sharedItems };

      // Intentar guardar link corto en Supabase (shared_lists)
      let savedInCloud = false;
      try {
        const supabase = createClient();
        savedInCloud = await publishSharedListToCloud(supabase, {
          slug,
          title: effectiveTitle,
          userId: userId ?? null,
          itemsSnapshot: sharedItems,
        });
      } catch {
        savedInCloud = false;
      }

      const origin = window.location.origin;
      const url = savedInCloud
        ? `${origin}/lista/${slug}`
        : `${origin}/lista/${slug}?d=${encodeSharedListSnapshot(payload)}`;

      setShareUrl(url);
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);

      toast.success("Enlace público listo y copiado", {
        description: "Cualquier persona con el link podrá ver la lista en Modo Regalo.",
      });
    } finally {
      setIsGenerating(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success("Enlace copiado al portapapeles");
    window.setTimeout(() => setCopied(false), 2500);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setShareUrl(null);
          setCustomTitle("");
          setCopied(false);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="size-4 text-primary" />
            Compartir lista pública
          </DialogTitle>
          <DialogDescription>
            Creá un enlace público con <strong>Modo Regalo</strong> para enviar
            por WhatsApp o redes ({products.length}{" "}
            {products.length === 1 ? "producto" : "productos"}).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="share-list-title"
              className="text-xs font-medium text-foreground"
            >
              Título público de la lista
            </label>
            <Input
              id="share-list-title"
              value={customTitle || defaultTitle}
              onChange={(e) => {
                setCustomTitle(e.target.value);
                setShareUrl(null);
              }}
              placeholder="Ej: Mi Cumpleaños 2027, Setup Ideal..."
              maxLength={48}
            />
          </div>

          {!shareUrl ? (
            <div className="rounded-xl border bg-muted/40 p-3.5 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <Gift className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Incluye Modo Regalo interactivo
              </p>
              <p className="mt-1 leading-relaxed">
                Tus amigos o familiares podrán ver los precios actualizados,
                reservar qué producto van a regalarte e ir directo a la tienda
                sin necesitar cuenta.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                ¡Tu enlace público ya está activo!
              </p>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={shareUrl}
                  className="h-9 bg-background text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={handleCopy}
                  className="shrink-0"
                >
                  {copied ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cerrar
          </Button>

          {!shareUrl ? (
            <Button onClick={handleGenerateLink} disabled={isGenerating}>
              {isGenerating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Share2 className="size-4" />
              )}
              Generar enlace público
            </Button>
          ) : (
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              Abrir vista pública
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
