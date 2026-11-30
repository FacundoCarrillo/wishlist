"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Gift,
  HeartHandshake,
  LockOpen,
  Copy,
  Check,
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
import { formatPrice } from "@/lib/wishlist";
import type { SharedWishlistItem } from "@/lib/share-lists";
import type { ItemGiftStatus } from "@/lib/event-lists";
import { buildGoUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

export interface ConfirmGiftClaimInput {
  claimType: "full" | "group";
  guestName: string;
  guestMessage: string;
  contributionAmount: number | null;
  isAnonymous: boolean;
}

interface GiftClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: SharedWishlistItem | null;
  status: ItemGiftStatus | null;
  initialMode: "full" | "group";
  defaultSurpriseMode?: boolean;
  unlockedAddress?: string | null;
  onConfirm: (input: ConfirmGiftClaimInput) => Promise<void>;
}

export function GiftClaimDialog({
  open,
  onOpenChange,
  item,
  status,
  initialMode,
  defaultSurpriseMode = false,
  unlockedAddress,
  onConfirm,
}: GiftClaimDialogProps) {
  const [mode, setMode] = useState<"full" | "group">(initialMode);
  const [guestName, setGuestName] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(defaultSurpriseMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!item || !status) return null;

  const remaining = Math.max(1, status.remainingAmount || item.p);
  const effectiveMode = status.groupClaims.length > 0 ? "group" : mode;

  const groupPresets = [
    {
      label: "25%",
      value: Math.min(remaining, Math.max(1, Math.round(item.p * 0.25))),
    },
    {
      label: "50%",
      value: Math.min(remaining, Math.max(1, Math.round(item.p * 0.5))),
    },
    {
      label: "Cubrir lo que falta",
      value: remaining,
    },
  ];

  const effectiveAmountStr =
    amountInput !== ""
      ? amountInput
      : String(Math.min(remaining, Math.max(1, Math.round(item.p * 0.25))));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = guestName.trim();
    if (cleanName.length < 2) {
      setError("Escribí tu nombre para registrar la reserva.");
      return;
    }

    let parsedContribution: number | null = null;
    if (effectiveMode === "group") {
      const val = Number.parseFloat(effectiveAmountStr.replace(",", "."));
      if (!Number.isFinite(val) || val <= 0) {
        setError("Ingresá un monto de aporte mayor a 0.");
        return;
      }
      parsedContribution = Math.min(val, remaining);
    }

    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm({
        claimType: effectiveMode,
        guestName: cleanName,
        guestMessage: guestMessage.trim(),
        contributionAmount: parsedContribution,
        isAnonymous,
      });
      setCompleted(true);
    } catch {
      setError("No pudimos guardar la reserva. Intentá nuevamente.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyAddress() {
    if (!unlockedAddress) return;
    await navigator.clipboard.writeText(unlockedAddress).catch(() => {});
    setCopiedAddress(true);
    window.setTimeout(() => setCopiedAddress(false), 2200);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setMode(initialMode);
          setIsAnonymous(defaultSurpriseMode);
          setAmountInput("");
          setCompleted(false);
          setError(null);
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-md">
        {completed ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex size-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-6" />
              </div>
              <DialogTitle>
                {effectiveMode === "full"
                  ? "🎉 ¡Regalo reservado a tu nombre!"
                  : "🎉 ¡Tu aporte quedó anotado en la vaquita!"}
              </DialogTitle>
              <DialogDescription>
                Avisamos en la lista para que nadie más repita este regalo.
                Ahora podés comprarlo al mejor precio.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div className="rounded-xl border bg-muted/40 p-3 text-xs">
                <p className="font-semibold text-foreground">{item.n}</p>
                <p className="mt-0.5 text-muted-foreground">
                  Tienda sugerida: <strong>{item.s}</strong> ·{" "}
                  {formatPrice(item.p, item.c)}
                </p>
              </div>

              {unlockedAddress && (
                <div className="space-y-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-900 dark:text-emerald-200">
                      <LockOpen className="size-3.5" />
                      Dirección de envío desbloqueada
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      onClick={handleCopyAddress}
                      className="gap-1"
                    >
                      {copiedAddress ? (
                        <Check className="size-3 text-emerald-600" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      {copiedAddress ? "Copiada" : "Copiar"}
                    </Button>
                  </div>
                  <p className="font-medium text-foreground">{unlockedAddress}</p>
                </div>
              )}
            </div>

            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Volver a la lista
              </Button>
              <a
                href={buildGoUrl(item.i, item.u)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: "default" }), "gap-1.5")}
              >
                Ir a comprar regalo
                <ExternalLink className="size-3.5" />
              </a>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {effectiveMode === "full" ? (
                  <>
                    <Gift className="size-4 text-emerald-600 dark:text-emerald-400" />
                    🎁 Yo le compro esto
                  </>
                ) : (
                  <>
                    <HeartHandshake className="size-4 text-[#FF4F00]" />
                    🤝 Aportar para regalo grupal
                  </>
                )}
              </DialogTitle>
              <DialogDescription className="line-clamp-2">
                {item.n} · <strong>{formatPrice(item.p, item.c)}</strong>
              </DialogDescription>
            </DialogHeader>

            {status.groupClaims.length === 0 && (
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setMode("full")}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-semibold transition-all",
                    effectiveMode === "full"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  🎁 Regalar completo
                </button>
                <button
                  type="button"
                  onClick={() => setMode("group")}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-semibold transition-all",
                    effectiveMode === "group"
                      ? "bg-background text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  🤝 Hacer vaquita
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {effectiveMode === "group" && (
                <div className="space-y-2 rounded-xl border border-border bg-secondary p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">
                      Falta cubrir:
                    </span>
                    <strong className="tabular-nums text-foreground">
                      {formatPrice(remaining, item.c)}
                    </strong>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {groupPresets.map((preset) => (
                      <Button
                        key={preset.label}
                        type="button"
                        variant="secondary"
                        size="xs"
                        onClick={() => {
                          setAmountInput(String(preset.value));
                          setError(null);
                        }}
                        className="tabular-nums"
                      >
                        {preset.label} ({formatPrice(preset.value, item.c)})
                      </Button>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="group-amount-input"
                      className="text-[11px] font-medium text-foreground"
                    >
                      Monto que querés aportar ({item.c})
                    </label>
                    <Input
                      id="group-amount-input"
                      type="number"
                      min="1"
                      max={remaining}
                      step="any"
                      value={effectiveAmountStr}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (error) setError(null);
                      }}
                      className="h-9 bg-background font-semibold tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="guest-name-input"
                  className="text-xs font-medium text-foreground"
                >
                  Tu nombre (o de quiénes participan)
                </label>
                <Input
                  id="guest-name-input"
                  autoFocus
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Ej: Martín, Tía Laura, Los chicos del fútbol..."
                  maxLength={60}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="guest-message-input"
                  className="text-xs font-medium text-foreground"
                >
                  Dedicatoria o nota opcional
                </label>
                <Input
                  id="guest-message-input"
                  value={guestMessage}
                  onChange={(e) => setGuestMessage(e.target.value)}
                  placeholder="Ej: ¡Feliz cumple! Te queremos mucho ❤️"
                  maxLength={180}
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border bg-muted/35 px-3 py-2 text-xs select-none">
                <span className="flex items-center gap-1.5 font-medium">
                  <EyeOff className="size-3.5 text-muted-foreground" />
                  Modo sorpresa (ocultar mi nombre en la lista)
                </span>
                <Switch
                  size="sm"
                  checked={isAnonymous}
                  onCheckedChange={(checked) => setIsAnonymous(checked)}
                />
              </label>

              {error && <p className="text-xs text-destructive">{error}</p>}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {effectiveMode === "full"
                    ? "Confirmar reserva 🎁"
                    : "Sumar mi aporte 🤝"}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
