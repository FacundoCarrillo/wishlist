"use client";

import { useState, type FormEvent } from "react";
import {
  Calendar,
  EyeOff,
  FolderPlus,
  Image as ImageIcon,
  Lock,
  MessageSquareHeart,
  Palette,
  Sparkles,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  COVER_THEMES_CATALOG,
  EVENT_TYPES_CATALOG,
  getEventCountdownInfo,
  getEventTypeMeta,
  type CollectionEventConfig,
  type CoverThemeId,
  type WishlistEventType,
} from "@/lib/event-lists";
import { cn } from "@/lib/utils";

interface NewCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingCollections: string[];
  mode?: "create" | "edit";
  initialName?: string;
  initialConfig?: CollectionEventConfig;
  onCreate: (name: string, config: CollectionEventConfig) => void;
  onUpdateConfig?: (name: string, config: CollectionEventConfig) => void;
}

export function NewCollectionDialog({
  open,
  onOpenChange,
  existingCollections,
  mode = "create",
  initialName = "",
  initialConfig,
  onCreate,
  onUpdateConfig,
}: NewCollectionDialogProps) {
  const [name, setName] = useState(initialName);
  const [eventType, setEventType] = useState<WishlistEventType>(
    initialConfig?.eventType ?? "cumpleanos"
  );
  const [coverTheme, setCoverTheme] = useState<CoverThemeId>(
    initialConfig?.coverTheme ?? "celebration"
  );
  const [customBannerUrl, setCustomBannerUrl] = useState(
    initialConfig?.customBannerUrl ?? ""
  );
  const [eventDate, setEventDate] = useState(initialConfig?.eventDate ?? "");
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialConfig?.welcomeMessage ??
      getEventTypeMeta(initialConfig?.eventType ?? "cumpleanos").defaultWelcome
  );
  const [shippingAddress, setShippingAddress] = useState(
    initialConfig?.shippingAddress ?? ""
  );
  const [surpriseMode, setSurpriseMode] = useState(
    Boolean(initialConfig?.surpriseMode)
  );
  const [error, setError] = useState<string | null>(null);

  const activeTheme =
    COVER_THEMES_CATALOG.find((t) => t.id === coverTheme) ??
    COVER_THEMES_CATALOG[0]!;
  const activeEventMeta = getEventTypeMeta(eventType);
  const countdownPreview = getEventCountdownInfo(eventDate || null);

  function handleSelectEventType(nextType: WishlistEventType) {
    const prevDefault = getEventTypeMeta(eventType).defaultWelcome;
    const nextMeta = getEventTypeMeta(nextType);
    setEventType(nextType);
    setCoverTheme(nextMeta.defaultCover);
    if (!welcomeMessage.trim() || welcomeMessage === prevDefault) {
      setWelcomeMessage(nextMeta.defaultWelcome);
    }
    if (nextType === "amigo_invisible") {
      setSurpriseMode(true);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = mode === "edit" ? initialName : name.trim();

    if (mode === "create") {
      if (cleanedName.length < 2) {
        setError("El nombre debe tener al menos 2 caracteres.");
        return;
      }

      if (cleanedName.length > 34) {
        setError("Usá un nombre corto (máximo 34 caracteres).");
        return;
      }

      const duplicate = ["Todas", ...existingCollections].some(
        (col) => col.toLowerCase() === cleanedName.toLowerCase()
      );
      if (duplicate) {
        setError("Ya tenés una lista con ese nombre.");
        return;
      }
    }

    const config: CollectionEventConfig = {
      eventType,
      coverTheme,
      customBannerUrl: customBannerUrl.trim() || undefined,
      eventDate: eventDate || undefined,
      welcomeMessage: welcomeMessage.trim() || undefined,
      shippingAddress: shippingAddress.trim() || undefined,
      surpriseMode,
    };

    if (mode === "edit" && onUpdateConfig) {
      onUpdateConfig(cleanedName, config);
    } else {
      onCreate(cleanedName, config);
    }

    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setName(mode === "edit" ? initialName : "");
          const startType = initialConfig?.eventType ?? "cumpleanos";
          setEventType(startType);
          setCoverTheme(
            initialConfig?.coverTheme ?? getEventTypeMeta(startType).defaultCover
          );
          setCustomBannerUrl(initialConfig?.customBannerUrl ?? "");
          setEventDate(initialConfig?.eventDate ?? "");
          setWelcomeMessage(
            initialConfig?.welcomeMessage ??
              getEventTypeMeta(startType).defaultWelcome
          );
          setShippingAddress(initialConfig?.shippingAddress ?? "");
          setSurpriseMode(Boolean(initialConfig?.surpriseMode));
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "edit" ? (
              <Sparkles className="size-4 text-primary" />
            ) : (
              <FolderPlus className="size-4 text-primary" />
            )}
            {mode === "edit"
              ? `Personalizar evento «${initialName}»`
              : "Crear nueva lista o evento colaborativo"}
          </DialogTitle>
          <DialogDescription>
            Elegí el tipo de ocasión, personalizá la portada con cuenta
            regresiva y compartila para que tus invitados reserven sin repetir
            regalos.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Live Thematic Cover Preview */}
          <div
            className={cn(
              "relative overflow-hidden rounded-xl border border-border p-4 transition-all",
              activeTheme.gradientClass
            )}
          >
            {customBannerUrl.trim() && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={customBannerUrl.trim()}
                alt=""
                className="pointer-events-none absolute inset-0 size-full object-cover opacity-25"
              />
            )}
            <div className="relative space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="secondary"
                  className={cn("border text-[11px]", activeTheme.badgeClass)}
                >
                  {activeEventMeta.emoji} {activeEventMeta.label}
                </Badge>
                {countdownPreview && (
                  <Badge variant="secondary" className="bg-background/85 text-[11px]">
                    {countdownPreview.badgeText}
                  </Badge>
                )}
              </div>
              <p className="text-base font-bold tracking-tight">
                {(mode === "edit" ? initialName : name.trim()) ||
                  `Mi ${activeEventMeta.shortLabel} 2026`}
              </p>
              {welcomeMessage.trim() && (
                <p className="line-clamp-2 text-xs text-foreground/80">
                  {welcomeMessage.trim()}
                </p>
              )}
            </div>
          </div>

          {/* 1. List Name (only on create) */}
          {mode === "create" && (
            <div className="space-y-1.5">
              <label
                htmlFor="event-list-name"
                className="text-xs font-medium text-foreground"
              >
                Nombre de la lista
              </label>
              <Input
                id="event-list-name"
                autoFocus
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={`Ej: Mi ${activeEventMeta.shortLabel}, Lista de Bodas Sofi & Nico...`}
                maxLength={34}
              />
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>
          )}

          {/* 2. Event Type Selector (7 Event Types) */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-foreground">
              Tipo de evento
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {EVENT_TYPES_CATALOG.map((item) => {
                const selected = eventType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectEventType(item.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-all",
                      selected
                        ? "border-primary bg-primary/10 font-semibold text-foreground ring-1 ring-primary/30"
                        : "bg-background hover:bg-muted/60"
                    )}
                  >
                    <span className="text-base leading-none">{item.emoji}</span>
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Cover Banner Theme + Event Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="event-date-input"
                className="flex items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <Calendar className="size-3.5 text-muted-foreground" />
                Fecha del evento (opcional)
              </label>
              <Input
                id="event-date-input"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Palette className="size-3.5 text-muted-foreground" />
                Portada temática
              </span>
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {COVER_THEMES_CATALOG.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    title={theme.name}
                    onClick={() => setCoverTheme(theme.id)}
                    className={cn(
                      "h-7 flex-1 rounded-lg border border-border transition-all",
                      theme.gradientClass,
                      coverTheme === theme.id
                        ? "ring-2 ring-foreground scale-105"
                        : "opacity-75 hover:opacity-100"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Optional Custom Cover Image URL */}
          <div className="space-y-1.5">
            <label
              htmlFor="custom-banner-url"
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
            >
              <ImageIcon className="size-3.5" />
              URL de foto de portada personalizada (opcional)
            </label>
            <Input
              id="custom-banner-url"
              type="url"
              value={customBannerUrl}
              onChange={(e) => setCustomBannerUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="h-8 text-xs"
            />
          </div>

          {/* 4. Welcome Message */}
          <div className="space-y-1.5">
            <label
              htmlFor="welcome-message-input"
              className="flex items-center gap-1.5 text-xs font-medium text-foreground"
            >
              <MessageSquareHeart className="size-3.5 text-muted-foreground" />
              Mensaje de bienvenida para tus invitados
            </label>
            <textarea
              id="welcome-message-input"
              rows={2}
              maxLength={240}
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              placeholder="¡Hola! Si querés regalarme algo para mi cumple, acá tenés ideas de todos los precios..."
              className="w-full rounded-xl border border-input bg-transparent px-3 py-2 text-xs leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>

          {/* 5. Protected Shipping Address + Surprise Mode */}
          <div className="space-y-2.5 rounded-xl border bg-muted/35 p-3">
            <div className="space-y-1.5">
              <label
                htmlFor="shipping-address-input"
                className="flex items-center gap-1.5 text-xs font-medium text-foreground"
              >
                <Lock className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Dirección de envío opcional (oculta hasta que alguien reserve)
              </label>
              <Input
                id="shipping-address-input"
                value={shippingAddress}
                onChange={(e) => setShippingAddress(e.target.value)}
                placeholder="Ej: Av. Libertador 1234 Piso 5B, CABA (Recibe Facundo)"
                maxLength={200}
                className="h-8 bg-background text-xs"
              />
              <p className="text-[11px] text-muted-foreground">
                Protegida por privacidad: solo se revela cuando un invitado
                confirma «🎁 Yo le compro esto» o suma un aporte grupal.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 border-t pt-2.5 text-xs select-none">
              <span className="flex items-center gap-1.5 font-medium">
                <EyeOff className="size-3.5 text-muted-foreground" />
                Modo Sorpresa (ocultar nombres públicamente)
              </span>
              <Switch
                size="sm"
                checked={surpriseMode}
                onCheckedChange={(checked) => setSurpriseMode(checked)}
              />
            </label>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">
              {mode === "edit" ? "Guardar personalización" : "Crear lista"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
