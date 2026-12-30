# Timeline Hits

Aplicación web progresiva (PWA) mobile-first estilo Hitster para jugar en familia en modo pass-and-play desde un único móvil.

## Características

- **3 packs musicales** (45 canciones con años originales de lanzamiento): Mix Familiar, Pop Español & Verbenas y Bandas Sonoras.
- **2 a 8 jugadores** con metas de 7 (Rápido) o 10 (Clásico) canciones.
- **Reproductor misterioso** con vinilo animado y previsualizaciones de 30s vía API pública de iTunes (sin login).
- **Línea temporal táctil** con botones `[ + ]`, opción de **Robo con ficha** y botón de bonificación `+1 ficha` por acertar artista y título.
- **Persistencia automática** en `localStorage` para no perder la partida al recargar.

## Desarrollo

```bash
npm install
npm run dev
```

## Configurar Spotify (opcional)

1. Copia `.env.example` a `.env` y rellena `VITE_SPOTIFY_CLIENT_ID` con el Client ID de tu app en el [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).
2. En tu app del Dashboard → **Settings** → **Redirect URIs**, añade la URL exacta donde abres la app (por ejemplo `http://127.0.0.1:5173/` en local y tu dominio `https://.../` en producción) y guarda.
3. En la pantalla de inicio pulsa **Conectar con Spotify** (requiere cuenta **Spotify Premium**). Si no quieres iniciar sesión, usa el modo **Solo iTunes (sin login)**.

## Configurar Modo Online (opcional, Neon PostgreSQL)

1. Crea una base de datos gratuita en [Neon](https://neon.tech) y ejecuta el esquema de [db/schema.sql](db/schema.sql) en el SQL Editor.
2. Añade `DATABASE_URL` (preferiblemente la cadena **pooled** de Neon) en las variables de entorno de Vercel (o en `.env` si usas `vercel dev`).
3. En la pantalla de inicio elige **Online (Sala)**: un dispositivo crea la sala (**Host**) y reproduce la música; los demás entran con el código de 4 letras como **Mandos** (sincronizados vía `/api/rooms` con polling ligero de ~1s).

## Producción

```bash
npm run build
npm run preview
```
