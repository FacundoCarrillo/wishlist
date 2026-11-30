import confetti from "canvas-confetti";

function canAnimate(): boolean {
  if (typeof window === "undefined") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Lanza efecto de confeti comercial cuando un producto alcanza su precio objetivo.
 */
export function celebrateTargetReached(): void {
  if (!canAnimate()) return;

  void confetti({
    particleCount: 70,
    spread: 68,
    origin: { y: 0.68 },
    colors: ["#10b981", "#34d399", "#6366f1", "#f59e0b", "#ffffff"],
  });
}

/**
 * Lanza confeti festivo cuando alguien reserva o marca un regalo en una lista compartida.
 */
export function celebrateGiftReserved(): void {
  if (!canAnimate()) return;

  const end = Date.now() + 380;
  const colors = ["#10b981", "#8b5cf6", "#ec4899", "#f59e0b"];

  (function frame() {
    void confetti({
      particleCount: 4,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.7 },
      colors,
    });
    void confetti({
      particleCount: 4,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.7 },
      colors,
    });

    if (Date.now() < end) {
      window.requestAnimationFrame(frame);
    }
  })();
}
