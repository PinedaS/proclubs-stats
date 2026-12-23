# Bot de chat (en prueba)

Responde preguntas sobre un club (cada grupo, el suyo) con los datos del dashboard, en la terminal o en un grupo de WhatsApp. Las respuestas las calcula el código; un agente opcional ayuda a entender la pregunta.

## En la terminal

```bash
npm run bot -- último partido
npm run bot -- últimos 5 partidos
npm run bot -- mejor jugador
npm run bot -- goleadores
npm run bot -- más asistencias
npm run bot -- peor precisión de pase
npm run bot -- datos de A
npm run bot -- datos de A en los últimos 5 partidos
npm run bot -- comparar A con B
```

Las fechas (`bot/fechas.js`) son días de Colombia: hoy, ayer, esta semana, un día, un mes, una temporada o «desde» una fecha. También acepta comandos con `/` (`bot/comandos.js`; la lista sale con `/ayuda`): nunca usan el agente y, si están mal escritos, contestan cómo se usan. «¿Quién es el MVP?» da la clasificación de Mejor jugador; el MVP del último partido es el de EA. «Los últimos» sin número son 5. Se revisan hasta 100. El resumen incluye todos los partidos del recorte y detalla los 10 más recientes. Las clasificaciones usan los datos del ranking; con porcentajes y promedios, o de menos a más, exigen un mínimo de partidos. Con 10 partidos o menos, o hasta 3 de diferencia entre quien más y quien menos jugó, no hay mínimo: todos salen en la misma tabla. Las respuestas con datos llevan un enlace al dashboard (`dashboard/links.js`). Los saludos, los periodos y filtros no admitidos, los datos que no existen y los demás casos sin consulta tienen su propia respuesta (`AVISOS`); cualquier otro texto muestra la ayuda. Si la respuesta tarda más de 45 segundos, lo avisa. No hace falta instalar nada más que Node.js 22 ni usar claves privadas. El club es el de `BOT_CLUB_NAME` (nombre exacto) o, si no se define, el que trae `datos.js`.

Puedes pedir el mejor jugador de los últimos 8 partidos o escribir `comparar A con B en goles en los últimos 8 partidos`. El enlace de esa comparación abre los mismos últimos partidos, con todos los datos. Si preguntas por fechas que no llegan hasta hoy, abre todos y lo avisa. Si el bot no puede aplicar un filtro, avisa. Puedes filtrar por fechas, temporadas o tipo de partido desde el dashboard.

## En WhatsApp

Usa [Baileys](https://github.com/WhiskeySockets/Baileys), que **no es oficial**: WhatsApp puede bloquear la cuenta que lo usa. Usa una cuenta aparte, nunca la personal.

Necesita Linux o WSL. La primera vez, desde `bot/`:

```bash
npm ci
npm run whatsapp -- grupos          # muestra un QR para vincular la cuenta y lista sus grupos
npm run whatsapp -- autorizar ID "Nombre exacto del club"    # el ID del grupo termina en @g.us
```

Después:

```bash
npm run whatsapp                    # enciende el bot; Ctrl+C lo apaga
npm run whatsapp -- quitar ID       # deja de contestar en un grupo
```

Un grupo solo recibe los datos de su club; sin nombre, usa el club por defecto.

En el grupo, menciona la cuenta y escribe la pregunta: `@bot último partido`. Contesta solo si:

- lo mencionan, en un grupo autorizado, con un texto (si pasa de 300 caracteres, pide acortarlo);
- el mensaje tiene menos de 2 minutos; si llegó con el bot apagado, menos de 2 horas, y al volver contesta las 3 últimas preguntas de cada grupo;
- no pasó de 10 respuestas en el último minuto.

**Etiquetas.** El administrador vincula a cada jugador desde `bot/`, incluso con el bot encendido.

```bash
npm run whatsapp -- vincular CUENTA "Nombre del jugador"  # CUENTA es el identificador de WhatsApp terminado en @lid
npm run whatsapp -- desvincular "Nombre del jugador"
```

El nombre debe identificar a un único jugador de los clubes autorizados. Para cambiar la cuenta de un jugador ya vinculado, primero usa `desvincular`. El bot entiende `quién soy`, `mis datos`, `comparar A conmigo` y `datos de @persona`. Etiqueta a los vinculados presentes en el grupo cuando salen en una respuesta con datos. WhatsApp les avisa. Los vínculos se guardan en `jugadores.json`, en la carpeta privada.

## Control contra el spam

Los topes están en `LIMITES` (`bot/filtro.js`): 10 respuestas por minuto entre todos los grupos y 4 por persona en cada grupo. A quien se pasa no se le contesta, ni se le avisa, hasta que pase el minuto. La misma pregunta de la misma persona se contesta una vez por minuto.

Si la conexión se corta al enviar, la respuesta se guarda en memoria y se reintenta una sola vez al volver, con 5 segundos de pausa: hasta 3 por grupo y durante 10 minutos. Nunca salen más mensajes que preguntas aceptadas.

## Versión y novedades

El bot tiene su propia versión semántica, actualmente `0.5.0`. La primera entrada de `novedades.js` coincide con `bot/package.json` y `bot/package-lock.json`. Al encenderse, anuncia las novedades pendientes en el grupo autorizado que elijas. La primera vez solo considera la versión actual. Incluye las funciones nuevas (`changes`) y los errores corregidos que se notaban (`fixes`). Las entradas con `internal: true` se omiten.

```bash
npm run whatsapp -- novedades       # muestra el aviso pendiente
npm run whatsapp -- novedades ID    # elige el grupo del aviso
npm run whatsapp -- novedades no    # desactiva el aviso
```

**Privacidad.** WhatsApp le entrega al bot los mensajes del grupo, aunque solo conteste las menciones: avisa al grupo antes de agregarlo. No guarda conversaciones ni escribe mensajes o teléfonos en los registros.

**Sesión.** Queda en `~/.local/state/proclubs-stats/bot-whatsapp`, fuera del repositorio. Quien copie esa carpeta puede usar la cuenta: no la compartas ni la subas. Para desvincular el bot, cierra su sesión en _Dispositivos vinculados_ del teléfono y borra la carpeta. El teléfono debe usarse al menos cada 14 días o WhatsApp desvincula los demás dispositivos.

**Si se detiene,** el mensaje dice por qué. Con una cuenta bloqueada no insistas: revisa el aviso en el teléfono. Si deja de conectar sin motivo, puede que WhatsApp exija una versión nueva de Baileys.

## El agente (opcional)

Sirve para preguntas con otras palabras, como «¿quién la mete más?». Un modelo de [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/) elige una de las consultas de arriba. **No redacta la respuesta ni recibe datos del club.** Las frases fijas no lo usan. Si no está configurado, falla, tarda más de 8 segundos o la pregunta no corresponde a ninguna consulta, el bot muestra la ayuda.

**Qué se envía.** Solo el texto de la pregunta, que puede llevar nombres. No van el teléfono ni el nombre de quien pregunta, ni otros mensajes; los números largos se borran. Cloudflare dice que [no entrena modelos con ese contenido ni lo conserva](https://developers.cloudflare.com/workers-ai/platform/data-usage/) después de procesarlo. Avisa al grupo antes de activarlo.

**Costo.** Usa el plan gratuito y no registres una tarjeta: al agotar la [cuota diaria](https://developers.cloudflare.com/workers-ai/platform/pricing/), Cloudflare devuelve un error en vez de cobrar.

**Activarlo.** En el panel de Cloudflare, _Workers AI > Use REST API_ muestra el Account ID y permite crear el token. Después, desde `bot/`:

```bash
npm run clave                       # pide los dos valores, prueba el acceso y lo guarda
npm run evaluar -- MODELO           # cuántas preguntas inventadas entiende un modelo; gasta cuota
```

El token no se ve al pegarlo y queda en `cloudflare.json`, en la carpeta privada de la sesión. No lo compartas ni lo subas. Para desactivar el agente, borra ese archivo y reinicia el bot.

## Archivos

| Archivo           | Qué hace                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `datos.js`        | Lee los datos y calcula Mejor jugador con `dashboard/api.js`, `refresh-data.js` y `calc.js`. No tiene una fórmula propia. |
| `solo-lectura.js` | Limita las peticiones a Supabase a lecturas REST y funciones de lectura permitidas.                                       |
| `respuestas.js`   | Arma los textos. Sin red.                                                                                                 |
| `bot.js`          | Entiende la pregunta, atiende de a una y oculta los errores técnicos.                                                     |
| `interprete.js`   | Agente: consulta a Cloudflare, comprueba lo que devuelve y guarda el acceso.                                              |
| `clave.mjs`       | Pide el acceso a Cloudflare sin mostrar el token.                                                                         |
| `evaluar.mjs`     | Mide cuántas preguntas entiende cada modelo.                                                                              |
| `consola.mjs`     | Entrada y salida por la terminal.                                                                                         |
| `whatsapp.mjs`    | Órdenes de WhatsApp. Es el único archivo que carga Baileys.                                                               |
| `filtro.js`       | Decide qué mensajes se contestan.                                                                                         |
| `novedades.js`    | Guarda las versiones y marca el aviso antes de enviarlo para evitar duplicados.                                           |
| `vinculos.js`     | Guarda los vínculos en la carpeta privada y etiqueta a quienes siguen en el grupo.                                        |
| `conexion.js`     | Mantiene la conexión, reintenta o se detiene, y envía la respuesta.                                                       |
| `sesion.js`       | Carpeta privada con la sesión y los grupos autorizados.                                                                   |

Sin recorte, consulta los tres tipos de partido y todas las fechas. Las respuestas llevan nombres de jugadores, así que no las copies en tareas ni en PR.

Pruebas, con datos inventados y sin red: `npm run test:bot`.
