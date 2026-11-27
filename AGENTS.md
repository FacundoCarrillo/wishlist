# Reglas Estrictas de Arquitectura

Este proyecto sigue reglas estrictas de arquitectura que deben respetarse en todo momento:

- **Framework:** Next.js (App Router) con TypeScript estricto.
- **Estilos y UI:** Tailwind CSS y Shadcn/UI (usar componentes limpios y responsivos).
- **Base de datos y Auth:** Supabase (`@supabase/ssr`).
- **Scraping:** Cheerio para metadatos (JSON-LD y OpenGraph) con fallback a Playwright.
- **Emails:** Resend.
- **Regla general:** Mantener la lógica de negocio separada en `/lib` y no instalar librerías duplicadas para una misma función.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
