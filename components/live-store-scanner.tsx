"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Store } from "lucide-react";
import { getStoreFaviconByDomain } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

const SCANNER_STORES = [
  { id: "meli", name: "Mercado Libre", domain: "mercadolibre.com.ar" },
  { id: "fravega", name: "Frávega", domain: "fravega.com" },
  { id: "cetrogar", name: "Cetrogar", domain: "cetrogar.com.ar" },
  { id: "compragamer", name: "Compra Gamer", domain: "compragamer.com" },
  { id: "nike", name: "Nike", domain: "nike.com.ar" },
  { id: "amazon", name: "Amazon", domain: "amazon.com" },
] as const;

interface LiveStoreScannerProps {
  active: boolean;
  mode: "scrape" | "search";
  query?: string;
}

export function LiveStoreScanner({
  active,
  mode,
  query,
}: LiveStoreScannerProps) {
  return (
    <AnimatePresence initial={false}>
      {active ? (
        <ActiveScannerPanel
          key={`scanner-${mode}-${query ?? ""}`}
          mode={mode}
          query={query}
        />
      ) : null}
    </AnimatePresence>
  );
}

function ActiveScannerPanel({
  mode,
  query,
}: {
  mode: "scrape" | "search";
  query?: string;
}) {
  const [completedCount, setCompletedCount] = useState(1);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCompletedCount((prev) =>
        prev < SCANNER_STORES.length ? prev + 1 : prev
      );
    }, 150);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="mt-5 w-full max-w-2xl rounded-xl border border-border bg-card p-3.5 text-left"
    >
      {/* Barra superior técnica de estado */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-2 shrink-0 animate-pulse rounded-xs bg-[#FF4F00]" />
          <span className="truncate font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase">
            {mode === "scrape"
              ? "EXTRAYENDO PRECIO Y METADATOS EN TIEMPO REAL"
              : `ESCANEANDO PRECIOS EN TIENDAS${query ? ` · ${query}` : ""}`}
          </span>
        </div>

        <span className="shrink-0 font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
          [{String(completedCount).padStart(2, "0")}/
          {String(SCANNER_STORES.length).padStart(2, "0")}]
        </span>
      </div>

      {/* Nodos de tiendas iluminándose secuencialmente */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SCANNER_STORES.map((store, index) => {
          const isChecked = index < completedCount;
          const isCurrent = index === completedCount;

          return (
            <ScannerStoreNode
              key={store.id}
              name={store.name}
              domain={store.domain}
              isChecked={isChecked}
              isCurrent={isCurrent}
            />
          );
        })}
      </div>
    </motion.div>
  );
}

function ScannerStoreNode({
  name,
  domain,
  isChecked,
  isCurrent,
}: {
  name: string;
  domain: string;
  isChecked: boolean;
  isCurrent: boolean;
}) {
  const [iconErr, setIconErr] = useState(false);

  return (
    <motion.div
      initial={false}
      animate={{
        opacity: isChecked || isCurrent ? 1 : 0.45,
        scale: isCurrent ? 1.01 : 1,
      }}
      transition={{ duration: 0.16 }}
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-colors",
        isChecked
          ? "border-[#16A34A]/50 bg-[#16A34A]/[0.06]"
          : isCurrent
            ? "border-[#FF4F00] bg-secondary"
            : "border-border bg-background"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <div className="flex size-5 shrink-0 items-center justify-center rounded-sm border border-border bg-card">
          {!iconErr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getStoreFaviconByDomain(domain)}
              alt=""
              className="size-3.5 rounded-xs"
              onError={() => setIconErr(true)}
            />
          ) : (
            <Store className="size-3 text-muted-foreground" />
          )}
        </div>
        <span className="truncate font-mono text-[11px] font-medium text-foreground">
          {name}
        </span>
      </div>

      <div className="flex size-4 shrink-0 items-center justify-center">
        {isChecked ? (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 26 }}
            className="flex size-4 items-center justify-center rounded-full bg-[#16A34A] text-white"
          >
            <Check className="size-2.5 stroke-[3]" />
          </motion.span>
        ) : isCurrent ? (
          <Loader2 className="size-3.5 animate-spin text-[#FF4F00]" />
        ) : (
          <span className="size-1.5 rounded-full bg-border" />
        )}
      </div>
    </motion.div>
  );
}
