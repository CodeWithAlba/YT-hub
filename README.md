# YT Hub

Tus vídeos de YouTube: qué toca hoy, y nada más. PWA con React + TypeScript + Supabase, desplegada en Vercel.
Claude organiza (fase 2: por MCP) y tú ejecutas.

## Arrancar en local
```
npm install
npm run dev
```

## Configuración
- `.env.local` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` (ver `.env.example`). En Vercel, las mismas como variables de entorno.
- Base de datos: `supabase/migrations/0001_inicio.sql` (pegar en Supabase › SQL Editor). La versión con los secretos de los avisos no está en el repo.

## Cómo funciona
- **Hoy toca:** el siguiente paso con un check. "Hoy no" con motivo en un toque y el plan se recoloca solo: nunca hay atrasadas.
- **Ritmo:** miércoles tarde larga, viernes cierre en la cafetería ☕ (deadline: dejarlo programado), lunes y jueves un ratito, domingo sale el vídeo. Está en `src/lib/plan.ts` y en `day_cap()` de Supabase (cambiar en los dos).
- **Pasos:** tres flujos (ya grabado, vídeo nuevo, Short) en `src/lib/flows.ts`.
- **Avisos:** miércoles y viernes a las 17:30 y si peligra la fecha de un vídeo. Supabase decide (`push_due`), Vercel cifra y envía (`api/push.js`).

## Fases
- [x] 1 · MVP: Hoy, Calendario, Tablero, Ideas, avisos
- [x] 2 · Conector MCP (`api/mcp.js` + función `mcp()` en Supabase). URL del conector: `https://yt-hub-five.vercel.app/api/mcp?k=CLAVE` (la clave está en `app_secrets.mcp_key`, no en el repo)
- [ ] 3 · Estadísticas (YouTube Data API)
- [ ] 4 · Tendencias y creadoras del nicho
- [ ] 5 · Automatizaciones
