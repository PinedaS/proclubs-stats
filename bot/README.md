# Bot de chat (en prueba)

Responde preguntas sobre un club con los datos del dashboard, en la terminal o en un grupo de WhatsApp. No usa IA.

## En la terminal

```bash
npm run bot -- último partido
npm run bot -- mejor jugador
npm run bot -- comparar A con B
```

Cualquier otro texto muestra la ayuda. No hace falta instalar nada más que Node.js 22 ni usar claves privadas. El club es el de `BOT_CLUB_NAME` (nombre exacto) o, si no se define, el que trae `datos.js`.

## En WhatsApp

Usa [Baileys](https://github.com/WhiskeySockets/Baileys), que **no es oficial**: WhatsApp puede bloquear la cuenta que lo usa. Usa una cuenta aparte, nunca la personal.

Necesita Linux o WSL. La primera vez, desde `bot/`:

```bash
npm ci
npm run whatsapp -- grupos          # muestra un QR para vincular la cuenta y lista sus grupos
npm run whatsapp -- autorizar ID    # el ID del grupo, que termina en @g.us
```

Después:

```bash
npm run whatsapp                    # enciende el bot; Ctrl+C lo apaga
npm run whatsapp -- quitar ID       # deja de contestar en un grupo
```

En el grupo, menciona la cuenta y escribe la pregunta: `@bot último partido`. Contesta solo si:

- lo mencionan, en un grupo autorizado, con un texto de hasta 300 caracteres;
- el mensaje llegó con el bot encendido y tiene menos de 2 minutos;
- no pasó de 10 respuestas en el último minuto.

**Privacidad.** WhatsApp le entrega al bot los mensajes del grupo, aunque solo conteste las menciones: avisa al grupo antes de agregarlo. No guarda conversaciones ni escribe mensajes o teléfonos en los registros.

**Sesión.** Queda en `~/.local/state/proclubs-stats/bot-whatsapp`, fuera del repositorio. Quien copie esa carpeta puede usar la cuenta: no la compartas ni la subas. Para desvincular el bot, cierra su sesión en *Dispositivos vinculados* del teléfono y borra la carpeta. El teléfono debe usarse al menos cada 14 días o WhatsApp desvincula los demás dispositivos.

**Si se detiene,** el mensaje dice por qué. Con una cuenta bloqueada no insistas: revisa el aviso en el teléfono. Si deja de conectar sin motivo, puede que WhatsApp exija una versión nueva de Baileys.

## Archivos

| Archivo | Qué hace |
|---|---|
| `datos.js` | Lee los datos y calcula Mejor jugador con `dashboard/api.js`, `refresh-data.js` y `calc.js`. No tiene una fórmula propia. |
| `respuestas.js` | Arma los textos. Sin red. |
| `bot.js` | Entiende la pregunta, atiende de a una y oculta los errores técnicos. |
| `consola.mjs` | Entrada y salida por la terminal. |
| `whatsapp.mjs` | Órdenes de WhatsApp. Es el único archivo que carga Baileys. |
| `filtro.js` | Decide qué mensajes se contestan. |
| `conexion.js` | Mantiene la conexión, reintenta o se detiene, y envía la respuesta. |
| `sesion.js` | Carpeta privada con la sesión y los grupos autorizados. |

Usa los filtros con los que abre el dashboard: los tres tipos de partido y todas las fechas. Las respuestas llevan nombres de jugadores, así que no las copies en tareas ni en PR.

Pruebas, con datos inventados y sin red: `npm run test:bot`.
