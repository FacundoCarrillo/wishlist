"use client";

import { motion } from "framer-motion";
import { formatPrice } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

interface AnimatedPriceProps {
  value: number;
  currency?: string;
  prefix?: string;
  className?: string;
}

/**
 * Odómetro mecánico de alta precisión: cada dígito numérico rueda verticalmente
 * sobre una cinta [0..9] con física de resorte cuando cambia el precio.
 */
export function AnimatedPrice({
  value,
  currency = "ARS",
  prefix = "",
  className,
}: AnimatedPriceProps) {
  const formatted = `${prefix}${formatPrice(value, currency)}`;
  const chars = Array.from(formatted);

  // Alinear la clave de los dígitos desde la derecha (unidades, decenas, centenas...)
  // para que al cambiar la magnitud del número cada columna mantenga continuidad mecánica.
  const totalLen = chars.length;

  return (
    <span
      aria-label={formatted}
      className={cn(
        "inline-flex items-baseline whitespace-nowrap tabular-nums",
        className
      )}
    >
      <span aria-hidden="true" className="inline-flex items-baseline">
        {chars.map((char, index) => {
          const placeFromRight = totalLen - index;
          const isDigit = char >= "0" && char <= "9";

          if (!isDigit) {
            return (
              <span
                key={`sep-${placeFromRight}-${char}`}
                className="inline-block select-none"
              >
                {char === "\u00A0" ? "\u00A0" : char}
              </span>
            );
          }

          return (
            <MechanicalDigitColumn
              key={`digit-col-${placeFromRight}`}
              digit={Number(char)}
            />
          );
        })}
      </span>
    </span>
  );
}

function MechanicalDigitColumn({ digit }: { digit: number }) {
  return (
    <span className="relative inline-flex h-[1.12em] overflow-hidden align-baseline leading-[1.12em]">
      <motion.span
        initial={false}
        animate={{ y: `-${digit * 10}%` }}
        transition={{
          type: "spring",
          stiffness: 420,
          damping: 34,
          mass: 0.75,
        }}
        className="flex flex-col will-change-transform"
      >
        {DIGITS.map((num) => (
          <span
            key={num}
            className="flex h-[1.12em] items-center justify-center leading-[1.12em] tabular-nums select-none"
          >
            {num}
          </span>
        ))}
      </motion.span>
    </span>
  );
}
