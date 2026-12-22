# Bot de chat (en prueba)

Responde preguntas sobre un club con los datos del dashboard. Por ahora solo funciona en la terminal: no está conectado a ningún chat y no usa IA.

```bash
npm run bot -- último partido
npm run bot -- mejor jugador
npm run bot -- comparar A con B
```

Cualquier otro texto muestra la ayuda. No hace falta instalar nada más que Node.js 22 ni usar claves privadas. El club es el de `BOT_CLUB_NAME` (nombre exacto) o, si no se define, el que trae `consola.mjs`.

| Archivo | Qué hace |
|---|---|
| `datos.js` | Lee los datos y calcula Mejor jugador con `dashboard/api.js`, `refresh-data.js` y `calc.js`. No tiene una fórmula propia. |
| `respuestas.js` | Arma los textos. Sin red. |
| `bot.js` | Entiende la pregunta, atiende de a una y oculta los errores técnicos. |
| `consola.mjs` | Entrada y salida por la terminal. Un chat sería otro archivo como este. |

Usa los filtros con los que abre el dashboard: los tres tipos de partido y todas las fechas. Las respuestas llevan nombres de jugadores, así que no las copies en tareas ni en PR.

Pruebas, con datos inventados y sin red: `npm run test:bot`.
