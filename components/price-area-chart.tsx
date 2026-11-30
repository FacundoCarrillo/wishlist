"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { AnimatedPrice } from "@/components/animated-price";
import {
  formatPrice,
  getPriceStats,
  type BuyingSignalKind,
  type PricePoint,
} from "@/lib/wishlist";
import { cn } from "@/lib/utils";

interface PriceSparklineProps {
  history: PricePoint[];
  kind: BuyingSignalKind;
  className?: string;
}

export function PriceSparkline({
  history,
  kind,
  className,
}: PriceSparklineProps) {
  const width = 76;
  const height = 26;
  const padX = 3;
  const padY = 4;

  const strokeClass =
    kind === "historic_low" || kind === "good_moment"
      ? "stroke-[#16A34A]"
      : kind === "inflated"
        ? "stroke-[#FF4F00]"
        : "stroke-muted-foreground/70";

  const dotClass =
    kind === "historic_low" || kind === "good_moment"
      ? "fill-[#16A34A]"
      : kind === "inflated"
        ? "fill-[#FF4F00]"
        : "fill-muted-foreground";

  if (history.length <= 1) {
    const midY = height / 2;
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={cn("h-6 w-[76px] shrink-0 overflow-visible", className)}
        aria-hidden="true"
      >
        <line
          x1={padX}
          y1={midY}
          x2={width - padX - 4}
          y2={midY}
          strokeDasharray="3 3"
          strokeWidth={1.5}
          className="stroke-muted-foreground/40"
        />
        <circle
          cx={width - padX - 2}
          cy={midY}
          r={2.75}
          className={dotClass}
        />
      </svg>
    );
  }

  const prices = history.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = Math.max(max - min, 1);

  const coords = history.map((point, index) => {
    const x = padX + (index / (history.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((point.price - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const pathD = coords
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
    )
    .join(" ");

  const last = coords[coords.length - 1]!;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-6 w-[76px] shrink-0 overflow-visible", className)}
      aria-hidden="true"
    >
      <path
        d={pathD}
        fill="none"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={strokeClass}
      />
      <circle cx={last.x} cy={last.y} r={2.75} className={dotClass} />
    </svg>
  );
}

type RangeFilter = "30d" | "90d" | "all";

interface InteractivePriceChartProps {
  history: PricePoint[];
  currency: string;
  kind: BuyingSignalKind;
}

export function InteractivePriceChart({
  history,
  currency,
  kind,
}: InteractivePriceChartProps) {
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>("all");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const visibleHistory = useMemo(() => {
    if (history.length <= 3 || rangeFilter === "all") return history;
    if (rangeFilter === "30d") return history.slice(-4);
    return history.slice(-6);
  }, [history, rangeFilter]);

  const stats = useMemo(
    () => getPriceStats(visibleHistory),
    [visibleHistory]
  );

  const width = 480;
  const height = 176;
  const padLeft = 14;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const innerWidth = width - padLeft - padRight;
  const innerHeight = height - padTop - padBottom;

  const isPositiveSignal =
    kind === "historic_low" || kind === "good_moment";
  const isInflated = kind === "inflated";

  const strokeColor = isPositiveSignal
    ? "#16A34A"
    : isInflated
      ? "#FF4F00"
      : "#71717A";

  if (visibleHistory.length <= 1) {
    const onlyPoint = visibleHistory[0];
    return (
      <div className="rounded-xl border border-border bg-secondary/40 p-4">
        <div className="flex items-center justify-between font-mono text-xs text-muted-foreground uppercase">
          <span>PRIMER REGISTRO CAPTURADO</span>
          <span className="font-semibold text-foreground tabular-nums">
            {onlyPoint ? formatPrice(onlyPoint.price, currency) : "—"}
          </span>
        </div>
        <div className="my-5 flex flex-col items-center justify-center gap-2 py-4 text-center">
          <div className="flex items-center gap-2">
            <span className="size-2 animate-pulse rounded-full bg-[#FF4F00]" />
            <span className="font-mono text-xs font-semibold tracking-wider uppercase">
              MONITOREO ACTIVO INICIADO HOY
            </span>
          </div>
          <p className="max-w-xs text-xs text-muted-foreground">
            A medida que verifiquemos el precio en próximas revisiones, verás
            aquí la curva completa de variación.
          </p>
        </div>
      </div>
    );
  }

  const minVal = stats.lowest;
  const maxVal = stats.highest;
  const rawSpan = maxVal - minVal;
  const paddedMin = rawSpan === 0 ? minVal * 0.95 : minVal - rawSpan * 0.12;
  const paddedMax = rawSpan === 0 ? maxVal * 1.05 : maxVal + rawSpan * 0.12;
  const effectiveSpan = Math.max(paddedMax - paddedMin, 1);

  const toY = (price: number) =>
    padTop +
    innerHeight -
    ((price - paddedMin) / effectiveSpan) * innerHeight;

  const points = visibleHistory.map((item, idx) => {
    const x = padLeft + (idx / (visibleHistory.length - 1)) * innerWidth;
    const y = toY(item.price);
    return { ...item, x, y, idx };
  });

  const linePath = points
    .map(
      (pt, idx) =>
        `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
    )
    .join(" ");

  const firstPt = points[0]!;
  const lastPt = points[points.length - 1]!;
  const areaPath = `${linePath} L ${lastPt.x.toFixed(1)} ${(padTop + innerHeight).toFixed(1)} L ${firstPt.x.toFixed(1)} ${(padTop + innerHeight).toFixed(1)} Z`;

  const avgY = toY(stats.average);
  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]!
      : lastPt;

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      {/* Header readout con Odómetro + Selector con layoutId */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase tabular-nums">
            {hoveredIndex !== null
              ? `REGISTRO · ${activePoint.date}`
              : `PRECIO ACTUAL · ${lastPt.date}`}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <AnimatedPrice
              value={activePoint.price}
              currency={currency}
              className="text-lg font-bold tracking-tight"
            />
            {stats.average > 0 && (
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                PROM: {formatPrice(stats.average, currency)}
              </span>
            )}
          </div>
        </div>

        {history.length > 3 && (
          <div className="inline-flex rounded-lg border border-border bg-secondary p-0.5 font-mono text-[11px]">
            {(
              [
                { id: "30d", label: "RECIENTE" },
                { id: "90d", label: "6 REG." },
                { id: "all", label: "TODO" },
              ] as const
            ).map((tab) => {
              const isSelected = rangeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRangeFilter(tab.id);
                    setHoveredIndex(null);
                  }}
                  className={cn(
                    "relative rounded-md px-2.5 py-1 font-semibold transition-colors",
                    isSelected
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="chart-range-indicator"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 30,
                      }}
                      className="pointer-events-none absolute inset-0 rounded-md border border-border bg-card"
                    />
                  ) : null}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Gráfico técnico de línea + relleno sólido sutil sin degradados */}
      <div
        className="relative select-none"
        onMouseLeave={() => setHoveredIndex(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full overflow-visible"
          role="img"
          aria-label="Gráfico de evolución de precios"
        >
          <line
            x1={padLeft}
            y1={avgY}
            x2={width - padRight}
            y2={avgY}
            strokeDasharray="4 4"
            strokeWidth={1}
            className="stroke-border"
          />

          <path d={areaPath} fill={strokeColor} fillOpacity={0.07} />

          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {hoveredIndex !== null && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + innerHeight}
              strokeWidth={1}
              strokeDasharray="2 2"
              className="stroke-foreground/40"
            />
          )}

          {points.map((pt) => {
            const isLowest = pt.price === stats.lowest;
            const isActive = pt.idx === activePoint.idx;
            const sliceWidth = innerWidth / points.length;

            return (
              <g key={`${pt.date}-${pt.idx}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 4.5 : isLowest ? 3.5 : 2.75}
                  fill={isActive ? strokeColor : "var(--card)"}
                  stroke={strokeColor}
                  strokeWidth={2}
                />

                <text
                  x={pt.x}
                  y={height - 6}
                  textAnchor={
                    pt.idx === 0
                      ? "start"
                      : pt.idx === points.length - 1
                        ? "end"
                        : "middle"
                  }
                  className={cn(
                    "fill-muted-foreground font-mono text-[10px] tabular-nums",
                    isActive && "fill-foreground font-semibold"
                  )}
                >
                  {pt.date}
                </text>

                <rect
                  x={pt.x - sliceWidth / 2}
                  y={0}
                  width={sliceWidth}
                  height={height}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(pt.idx)}
                  onClick={() => setHoveredIndex(pt.idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
