import type { Browser } from "playwright";

export interface RenderedPageResult {
  html: string;
  finalUrl: string;
}

const PLAYWRIGHT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export function isServerlessEnvironment(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT
  );
}

async function launchHeadlessBrowser(): Promise<Browser> {
  if (isServerlessEnvironment()) {
    throw new Error(
      "Playwright local está deshabilitado en entornos Serverless sin binario empaquetado."
    );
  }

  const { chromium } = await import("playwright");

  const commonArgs = [
    "--disable-blink-features=AutomationControlled",
    "--no-sandbox",
  ];

  const launchCandidates: Array<{ channel?: "msedge" | "chrome" }> = [
    {},
    { channel: "msedge" },
    { channel: "chrome" },
  ];

  let lastError: unknown;
  for (const candidate of launchCandidates) {
    try {
      return await chromium.launch({
        headless: true,
        args: commonArgs,
        timeout: 4500,
        ...candidate,
      });
    } catch (error) {
      lastError = error;
    }
  }

  throw (
    lastError ??
    new Error("No se encontró un navegador compatible para Playwright.")
  );
}

/**
 * Fallback local con Playwright con timeouts estrictos (<12s total) para desarrollo
 * o contenedores dedicados. En Vercel Serverless se omite sin bloquear la función.
 */
export async function fetchRenderedHtmlWithPlaywright(
  targetUrl: string
): Promise<RenderedPageResult> {
  if (isServerlessEnvironment()) {
    throw new Error("Entorno Serverless detectado: omitiendo Playwright local.");
  }

  let browser: Browser | null = null;

  try {
    browser = await launchHeadlessBrowser();

    const context = await browser.newContext({
      userAgent: PLAYWRIGHT_USER_AGENT,
      locale: "es-AR",
      viewport: { width: 1366, height: 900 },
      extraHTTPHeaders: {
        "Accept-Language": "es-AR,es;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });

    const page = await context.newPage();

    await page.route("**/*", (route) => {
      const resourceType = route.request().resourceType();
      if (
        resourceType === "image" ||
        resourceType === "font" ||
        resourceType === "media"
      ) {
        return route.abort();
      }
      return route.continue();
    });

    await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: 8500,
    });

    await page
      .waitForFunction(
        () => {
          const ldScripts = Array.from(
            document.querySelectorAll('script[type="application/ld+json"]')
          );
          const hasProductLd = ldScripts.some((s) =>
            (s.textContent || "").includes('"Product"')
          );
          if (hasProductLd) return true;

          const h1Text = document.querySelector("h1")?.textContent?.trim() || "";
          const bodyText = document.body?.innerText || "";
          const hasPriceText = /(?:\$|US\$|U\$S|AR\$|R\$|€|£)\s*\d[\d.,]*/.test(
            bodyText
          );
          return h1Text.length > 3 && hasPriceText;
        },
        undefined,
        { timeout: 3200 }
      )
      .catch(() => {
        // Continuar incluso si el sitio usa otra estructura
      });

    const html = await page.content();
    const finalUrl = page.url() || targetUrl;

    await context.close();
    return { html, finalUrl };
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
