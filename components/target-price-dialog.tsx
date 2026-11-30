"use client";

import { useState, type FormEvent } from "react";
import {
  BellRing,
  CreditCard,
  Mail,
  MessageCircle,
  Target,
  Trash2,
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
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  formatPrice,
  getPriceStats,
  type WishlistProduct,
} from "@/lib/wishlist";
import {
  buildWhatsAppPriceAlertUrl,
  detectInstallmentsBadge,
} from "@/lib/event-lists";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

export interface AlertPreferencesPayload {
  targetPrice: number | null;
  notifyInstallments: boolean;
  alertWhatsapp: string | null;
}

interface TargetPriceDialogProps {
  product: WishlistProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string | null;
  onSaveAlert: (
    product: WishlistProduct,
    prefs: AlertPreferencesPayload
  ) => void;
}

export function TargetPriceDialog({
  product,
  open,
  onOpenChange,
  userEmail,
  onSaveAlert,
}: TargetPriceDialogProps) {
  const [rawValue, setRawValue] = useState("");
  const [notifyInstallments, setNotifyInstallments] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const stats = getPriceStats(product.priceHistory);
  const current = product.currentPrice;
  const detectedCuotas = detectInstallmentsBadge(product);

  const presets = [
    { label: "-5%", value: Math.max(1, Math.round(current * 0.95)) },
    { label: "-10%", value: Math.max(1, Math.round(current * 0.9)) },
    { label: "-15%", value: Math.max(1, Math.round(current * 0.85)) },
    ...(stats.lowest > 0 && stats.lowest < current
      ? [{ label: "Mín. histórico", value: stats.lowest }]
      : []),
  ];

  const effectiveInput =
    rawValue !== ""
      ? rawValue
      : product.targetPrice
        ? String(product.targetPrice)
        : String(Math.max(1, Math.round(current * 0.9)));

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product) return;

    const parsed = Number.parseFloat(effectiveInput.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Ingresá un monto numérico mayor a 0.");
      return;
    }

    onSaveAlert(product, {
      targetPrice: parsed,
      notifyInstallments,
      alertWhatsapp: whatsappPhone.trim() || null,
    });
    setRawValue("");
    setError(null);
    onOpenChange(false);
  }

  const parsedPreviewTarget = Number.parseFloat(
    effectiveInput.replace(",", ".")
  );
  const whatsAppAlertHref = buildWhatsAppPriceAlertUrl({
    phone: whatsappPhone || product.alertWhatsapp,
    productName: product.name,
    currentPriceFormatted: formatPrice(current, product.currency),
    targetPriceFormatted:
      Number.isFinite(parsedPreviewTarget) && parsedPreviewTarget > 0
        ? formatPrice(parsedPreviewTarget, product.currency)
        : null,
    installmentsBadge: detectedCuotas,
    goUrl:
      typeof window !== "undefined"
        ? `${window.location.origin}${buildGoUrl(product.id, product.productUrl)}`
        : product.productUrl,
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen && product) {
          setRawValue(product.targetPrice ? String(product.targetPrice) : "");
          setNotifyInstallments(Boolean(product.notifyInstallments));
          setWhatsappPhone(product.alertWhatsapp ?? "");
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="gap-1 text-[11px]">
              <Target className="size-3 text-emerald-600 dark:text-emerald-400" />
              Bajada de precio + Cuotas
            </Badge>
            {detectedCuotas && (
              <Badge
                variant="secondary"
                className="gap-1 border border-border bg-secondary font-mono text-[10px] text-foreground uppercase"
              >
                <CreditCard className="size-3" />
                {detectedCuotas}
              </Badge>
            )}
          </div>
          <DialogTitle className="mt-1">
            Alertas inteligentes de precio y cuotas
          </DialogTitle>
          <DialogDescription className="line-clamp-2">
            {product.name} · Precio actual:{" "}
            <strong>{formatPrice(current, product.currency)}</strong>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Presets */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-muted-foreground">
              Meta rápida de bajada ({product.currency})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <Button
                  key={preset.label}
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => {
                    setRawValue(String(preset.value));
                    setError(null);
                  }}
                  className="tabular-nums"
                >
                  {preset.label} ({formatPrice(preset.value, product.currency)})
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="target-price-input"
              className="text-xs font-medium text-foreground"
            >
              Avisame cuando baje a ({product.currency}):
            </label>
            <Input
              id="target-price-input"
              type="number"
              step="any"
              min="1"
              value={effectiveInput}
              onChange={(e) => {
                setRawValue(e.target.value);
                if (error) setError(null);
              }}
              className="h-10 text-base font-semibold tabular-nums"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
          </div>

          {/* Installments Alert Toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border bg-muted/35 p-3 text-xs select-none">
            <div className="space-y-0.5">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <CreditCard className="size-3.5 text-[#FF4F00]" />
                Alerta de Cuotas sin Interés
              </span>
              <p className="text-[11px] text-muted-foreground">
                Avisame también si aparece financiación en 6, 9 o 12 cuotas sin
                interés.
              </p>
            </div>
            <Switch
              size="sm"
              checked={notifyInstallments}
              onCheckedChange={(checked) => setNotifyInstallments(checked)}
            />
          </label>

          {/* Notification Channels: Email + WhatsApp */}
          <div className="space-y-2.5 rounded-xl border bg-card p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Mail className="size-3.5 text-muted-foreground" />
                Aviso por Email
              </span>
              <span className="truncate text-[11px] text-muted-foreground">
                {userEmail || "Iniciá sesión para email automático"}
              </span>
            </div>

            <div className="space-y-1.5 border-t pt-2.5">
              <label
                htmlFor="alert-whatsapp-input"
                className="flex items-center gap-1.5 font-medium text-foreground"
              >
                <MessageCircle className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                Número de WhatsApp (opcional)
              </label>
              <div className="flex items-center gap-2">
                <Input
                  id="alert-whatsapp-input"
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="Ej: +54 9 11 2345 6789"
                  className="h-8 text-xs"
                />
                <a
                  href={whatsAppAlertHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "xs" }),
                    "shrink-0 gap-1 text-emerald-700 dark:text-emerald-300"
                  )}
                >
                  <MessageCircle className="size-3" />
                  Enviar a mi WA
                </a>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            {(product.targetPrice || product.notifyInstallments) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onSaveAlert(product, {
                    targetPrice: null,
                    notifyInstallments: false,
                    alertWhatsapp: null,
                  });
                  setRawValue("");
                  onOpenChange(false);
                }}
                className="text-destructive hover:text-destructive sm:mr-auto"
              >
                <Trash2 className="size-4" />
                Quitar alerta
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit">
              <BellRing className="size-4" />
              Guardar alerta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
