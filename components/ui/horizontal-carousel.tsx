"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface HorizontalCarouselProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  trackClassName?: string;
  scrollStep?: number;
}

export function HorizontalCarousel({
  title,
  subtitle,
  action,
  children,
  className,
  trackClassName,
  scrollStep = 360,
}: HorizontalCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollPrev(el.scrollLeft > 6);
    setCanScrollNext(el.scrollLeft < maxScrollLeft - 6);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    updateScrollState();
    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, children]);

  function scrollByDirection(direction: -1 | 1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * scrollStep,
      behavior: "smooth",
    });
  }

  return (
    <div
      className={cn("group/carousel relative flex flex-col gap-3", className)}
    >
      {(title || subtitle || action) ? (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {title ? (
              <div className="flex items-center gap-2 text-base font-semibold tracking-tight sm:text-lg">
                {title}
              </div>
            ) : null}
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {subtitle}
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {action}
            <div className="hidden items-center gap-1 sm:flex">
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => scrollByDirection(-1)}
                disabled={!canScrollPrev}
                aria-label="Desplazar a la izquierda"
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon-sm" }),
                  "rounded-lg"
                )}
              >
                <ChevronLeft className="size-4" />
              </motion.button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => scrollByDirection(1)}
                disabled={!canScrollNext}
                aria-label="Desplazar a la derecha"
                className={cn(
                  buttonVariants({ variant: "outline", size: "icon-sm" }),
                  "rounded-lg"
                )}
              >
                <ChevronRight className="size-4" />
              </motion.button>
            </div>
          </div>
        </div>
      ) : null}

      <div
        ref={trackRef}
        className={cn(
          "no-scrollbar -mx-4 flex snap-x snap-mandatory items-stretch gap-3.5 overflow-x-auto scroll-smooth px-4 py-1 sm:mx-0 sm:px-0",
          trackClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}
