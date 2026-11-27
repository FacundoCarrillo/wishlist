"use client";

import { useId, useMemo, useState } from "react";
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
      ? "stroke-emerald-500 dark:stroke-emerald-400"
      : kind === "inflated"
        ? "stroke-amber-500 dark:stroke-amber-400"
        : "stroke-muted-foreground/60";

  const dotClass =
    kind === "historic_low" || kind === "good_moment"
      ? "fill-emerald-500 dark:fill-emerald-400"
      : kind === "inflated"
        ? "fill-amber-500 dark:fill-amber-400"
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
    const x =
      padX + (index / (history.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((point.price - min) / span) * (height - padY * 2);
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
  const gradientId = useId();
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
    ? "#10b981"
    : isInflated
      ? "#f59e0b"
      : "#6366f1";

  if (visibleHistory.length <= 1) {
    const onlyPoint = visibleHistory[0];
    return (
      <div className="rounded-xl border bg-muted/25 p-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Primer registro capturado</span>
          <span className="font-medium text-foreground tabular-nums">
            {onlyPoint ? formatPrice(onlyPoint.price, currency) : "—"}
          </span>
        </div>
        <div className="my-5 flex flex-col items-center justify-center gap-2 py-4 text-center">
          <div className="flex items-center gap-2">
            <span className="size-2.5 animate-pulse rounded-full bg-primary" />
            <span className="text-sm font-medium">
              Monitoreo activo iniciado hoy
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
    const x =
      padLeft +
      (idx / (visibleHistory.length - 1)) * innerWidth;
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
    <div className="space-y-3 rounded-xl border bg-card/60 p-4">
      {/* Header readout + period pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {hoveredIndex !== null
              ? `Registro · ${activePoint.date}`
              : `Precio actual · ${lastPt.date}`}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight tabular-nums">
              {formatPrice(activePoint.price, currency)}
            </span>
            {stats.average > 0 && (
              <span className="text-xs text-muted-foreground tabular-nums">
                Prom: {formatPrice(stats.average, currency)}
              </span>
            )}
          </div>
        </div>

        {history.length > 3 && (
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5 text-xs">
            {(
              [
                { id: "30d", label: "Reciente" },
                { id: "90d", label: "6 reg." },
                { id: "all", label: "Todo" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRangeFilter(tab.id);
                  setHoveredIndex(null);
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  rangeFilter === tab.id
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Responsive SVG Area Chart */}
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
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.26} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {/* Average dashed reference line */}
          <line
            x1={padLeft}
            y1={avgY}
            x2={width - padRight}
            y2={avgY}
            strokeDasharray="4 4"
            strokeWidth={1}
            className="stroke-muted-foreground/35"
          />

          {/* Area under curve */}
          <path d={areaPath} fill={`url(#${gradientId})`} />

          {/* Smooth trend line */}
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Active vertical guide */}
          {hoveredIndex !== null && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + innerHeight}
              strokeWidth={1}
              strokeDasharray="2 2"
              className="stroke-foreground/30"
            />
          )}

          {/* Data points & X-axis labels */}
          {points.map((pt) => {
            const isLowest = pt.price === stats.lowest;
            const isActive = pt.idx === activePoint.idx;
            const sliceWidth = innerWidth / points.length;

            return (
              <g key={`${pt.date}-${pt.idx}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isActive ? 5 : isLowest ? 4 : 3}
                  fill={isActive ? strokeColor : "var(--background)"}
                  stroke={strokeColor}
                  strokeWidth={isActive ? 2.5 : 2}
                  className="transition-all duration-150"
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
                    "fill-muted-foreground text-[11px]",
                    isActive && "fill-foreground font-medium"
                  )}
                >
                  {pt.date}
                </text>

                {/* Invisible hit zone for smooth hover/tap */}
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
