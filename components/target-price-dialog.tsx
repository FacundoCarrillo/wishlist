"use client";

import { useState, type FormEvent } from "react";
import { BellRing, Target, Trash2 } from "lucide-react";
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
import {
  formatPrice,
  getPriceStats,
  type WishlistProduct,
} from "@/lib/wishlist";

interface TargetPriceDialogProps {
  product: WishlistProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaveTarget: (product: WishlistProduct, targetPrice: number | null) => void;
}

export function TargetPriceDialog({
  product,
  open,
  onOpenChange,
  onSaveTarget,
}: TargetPriceDialogProps) {
  const [rawValue, setRawValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const stats = getPriceStats(product.priceHistory);
  const current = product.currentPrice;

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

    onSaveTarget(product, parsed);
    setRawValue("");
    setError(null);
    onOpenChange(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setRawValue("");
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="size-4 text-emerald-600 dark:text-emerald-400" />
            Configurar precio objetivo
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
              Sugerencias rápidas ({product.currency})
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
              Avisame cuando cueste igual o menos de ({product.currency}):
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
            <p className="text-[11px] text-muted-foreground">
              Cuando el Cron Job diario detecte que el precio alcanzó tu meta,
              disparará una alerta vía Resend con el link directo de compra.
            </p>
          </div>

          <DialogFooter className="gap-2">
            {product.targetPrice && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  onSaveTarget(product, null);
                  setRawValue("");
                  onOpenChange(false);
                }}
                className="text-destructive hover:text-destructive sm:mr-auto"
              >
                <Trash2 className="size-4" />
                Quitar meta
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
