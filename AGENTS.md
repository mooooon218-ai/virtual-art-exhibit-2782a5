# Agent notes
- `index.html` + `src/main.ts`: welcome page, gallery UI (index, viewer, help, touch pad). `src/gallery.ts`: Three.js hall (procedural textures, arches, spotlights, movement, raycast selection).
- `admin.html` + `src/admin.ts`: admin panel; images are resized in the browser before upload.
- `netlify/server/index.ts`: all API routes. Auth is an HMAC-signed cookie derived from the `ADMIN_PASSWORD` env var.
- `db/schema.ts`: `settings` (a single row, id=1) and `artworks`. Migrations live in `netlify/database/migrations` (the seed migration inserts the 10 demo works; images are in `public/img`). Always generate a migration for schema changes (`drizzle-kit@beta`).
- `src/demo.ts` mirrors the seed data as an offline fallback.
- All UI text is Arabic; keep `dir="rtl"`.
