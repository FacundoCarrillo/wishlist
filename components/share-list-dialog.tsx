"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Gift,
  Loader2,
  Lock,
  MessageCircle,
  Settings2,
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
import { Badge } from "@/components/ui/badge";
import {
  encodeSharedListSnapshot,
  generateShareSlug,
  toSharedItems,
  type SharedWishlistPayload,
} from "@/lib/share-lists";
import {
  buildWhatsAppShareUrl,
  getCoverThemeMeta,
  getEventCountdownInfo,
  getEventTypeMeta,
  type CollectionEventConfig,
} from "@/lib/event-lists";
import { publishSharedListToCloud } from "@/lib/wishlist-storage";
import { createClient } from "@/lib/supabase/client";
import type { WishlistProduct } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface ShareListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionName: string;
  eventConfig?: CollectionEventConfig;
  products: WishlistProduct[];
  userId?: string | null;
  onOpenCustomizeEvent?: () => void;
}

export function ShareListDialog({
  open,
  onOpenChange,
  collectionName,
  eventConfig,
  products,
  userId,
  onOpenCustomizeEvent,
}: ShareListDialogProps) {
  const defaultTitle =
    collectionName === "Todas" ? "Mi Lista de Regalos" : collectionName;

  const [customTitle, setCustomTitle] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const effectiveTitle = customTitle.trim() || defaultTitle;
  const eventMeta = getEventTypeMeta(eventConfig?.eventType);
  const themeMeta = getCoverThemeMeta(eventConfig?.coverTheme);
  const countdown = getEventCountdownInfo(eventConfig?.eventDate);

  async function handleGenerateLink() {
    if (products.length === 0) {
      toast.error("La lista no tiene productos para compartir.");
      return;
    }

    setIsGenerating(true);
    try {
      const slug = generateShareSlug(effectiveTitle);
      const sharedItems = toSharedItems(products);
      const cleanAddress = eventConfig?.shippingAddress?.trim() || "";

      const payload: SharedWishlistPayload = {
        t: effectiveTitle,
        et: eventConfig?.eventType ?? "personal",
        ed: eventConfig?.eventDate,
        ct: eventConfig?.coverTheme ?? "aurora",
        cb: eventConfig?.customBannerUrl,
        wm: eventConfig?.welcomeMessage ?? eventMeta.defaultWelcome,
        ha: Boolean(cleanAddress),
        sm: Boolean(eventConfig?.surpriseMode),
        items: sharedItems,
      };

      let savedInCloud = false;
      try {
        const supabase = createClient();
        savedInCloud = await publishSharedListToCloud(supabase, {
          slug,
          title: effectiveTitle,
          userId: userId ?? null,
          eventType: payload.et,
          eventDate: payload.ed ?? null,
          coverTheme: payload.ct,
          welcomeMessage: payload.wm ?? null,
          shippingAddress: cleanAddress || null,
          surpriseMode: payload.sm,
          itemsSnapshot: sharedItems,
        });
      } catch {
        savedInCloud = false;
      }

      if (!savedInCloud && cleanAddress) {
        payload.sa = cleanAddress;
      }

      const origin = window.location.origin;
      const url = savedInCloud
        ? `${origin}/lista/${slug}`
        : `${origin}/lista/${slug}?d=${encodeSharedListSnapshot(payload)}`;

      setShareUrl(url);
      await navigator.clipboard.writeText(url).catch(() => {});
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);

      toast.success("¡Link colaborativo listo y copiado!", {
        description:
          "Tus invitados pueden reservar regalos y armar vaquitas sin crear cuenta.",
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

  const whatsAppHref = shareUrl
    ? buildWhatsAppShareUrl({
        title: effectiveTitle,
        shareUrl,
        eventType: eventConfig?.eventType,
        welcomeMessage: eventConfig?.welcomeMessage,
        itemCount: products.length,
      })
    : "#";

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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="size-4 text-primary" />
            Compartir lista colaborativa de regalos
          </DialogTitle>
          <DialogDescription>
            Tus amigos y familiares podrán ver los {products.length}{" "}
            {products.length === 1 ? "regalo" : "regalos"}, comparar tiendas,
            marcar «🎁 Yo le compro esto» o aportar en vaquita sin registrarse.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Event Preview Card */}
          <div
            className={cn(
              "rounded-xl border border-border p-3.5",
              themeMeta.gradientClass
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="secondary"
                  className={cn("border text-[11px]", themeMeta.badgeClass)}
                >
                  {eventMeta.emoji} {eventMeta.label}
                </Badge>
                {countdown && (
                  <Badge variant="secondary" className="bg-background/85 text-[11px]">
                    <Calendar className="size-3" />
                    {countdown.badgeText}
                  </Badge>
                )}
                {eventConfig?.shippingAddress && (
                  <Badge variant="secondary" className="bg-background/85 text-[11px]">
                    <Lock className="size-3 text-emerald-600" />
                    Dirección protegida
                  </Badge>
                )}
              </div>

              {onOpenCustomizeEvent && collectionName !== "Todas" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenCustomizeEvent();
                  }}
                  className="gap-1 bg-background/70 text-[11px]"
                >
                  <Settings2 className="size-3" />
                  Editar evento
                </Button>
              )}
            </div>

            <p className="mt-2 line-clamp-2 text-xs text-foreground/85">
              {eventConfig?.welcomeMessage || eventMeta.defaultWelcome}
            </p>
          </div>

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
              placeholder="Ej: Cumple de Facu, Casamiento Sofi & Nico..."
              maxLength={48}
            />
          </div>

          {!shareUrl ? (
            <div className="rounded-xl border bg-muted/40 p-3.5 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <Gift className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                 Incluye Reservas en Vivo + Vaquita Grupal
              </p>
              <p className="mt-1 leading-relaxed">
                Cada regalo reservado se actualiza al instante para todos los
                invitados evitando regalos repetidos, con barra de progreso y
                comparador de precios integrado.
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5">
              <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                ¡Tu link público compartible ya está activo!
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
                  className="shrink-0 gap-1"
                >
                  {copied ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  {copied ? "Copiado" : "Copiar link"}
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href={whatsAppHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "w-full gap-1.5 bg-emerald-600 text-white hover:bg-emerald-600/90"
                  )}
                >
                  <MessageCircle className="size-4" />
                  Compartir por WhatsApp
                </a>

                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "w-full gap-1.5 bg-background"
                  )}
                >
                  Abrir vista de invitado
                  <ExternalLink className="size-3.5" />
                </a>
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

          {!shareUrl && (
            <Button onClick={handleGenerateLink} disabled={isGenerating}>
              {isGenerating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Share2 className="size-4" />
              )}
              Generar link compartible
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
