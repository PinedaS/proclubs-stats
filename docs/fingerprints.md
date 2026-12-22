# Huellas: cómo se calculan y cómo se comparan

Este es el procedimiento estándar para calcular y comparar huellas. Lo usan los workflows, el script de auditoría y cualquier persona o agente (Claude Code, Codex) que verifique los datos, para que todos obtengan **los mismos números**.

Hay dos familias de huellas:

1. **Huellas de partido** (públicas): una por partido, calculadas del JSON que mandó EA. Sirven para detectar si un partido cambió después de publicarse su huella.
2. **Huellas de tablas** (operativas): una por tabla, para comprobar que una operación sobre la base (una migración, una corrección) no cambió datos que no debía tocar.

## 1. Huellas de partido

El JSON de cada partido se guarda **tal cual llega de EA** en `match_raw.payload`, y ninguna huella lo modifica. De él se calculan cuatro huellas:

| Método | Qué se hashea | Dónde se publica | Para qué |
|---|---|---|---|
| `original-v1` | El JSON completo | `huellas.csv` (desde el 2-dic-2026) | Trazabilidad del JSON tal como estaba al publicarse |
| `contenido-v1` | El JSON sin los campos volátiles | `huellas-contenido-v1.csv` | Comprobar los partidos que todavía no tienen v2 y conservar la referencia histórica |
| `contenido-v2` | El contenido v1 sin `players.<club>.<jugador>.playername` | `huellas-contenido-v2.csv` | Detectar cambios desde la fecha de cada línea. Un cambio hace **fallar** el workflow |
| `perfil-v1` | Solo el perfil de cada club (`clubs.<id>.details`: nombre, equipación, escudo, estadio) | `huellas-perfil-v1.csv` | **Informativa**: avisa cuando un club cambia de nombre, equipación o escudo, sin hacer fallar nada. Un partido puede tener varias líneas; la última es la vigente |

Las cuatro se publican en la rama [`huellas`](https://github.com/PinedaS/proclubs-stats/tree/huellas), que no se puede borrar ni reescribir. Una línea publicada no se cambia nunca.

Las cuatro huellas de un partido salen de **la misma versión** del JSON: la RPC pública `raw_match_capture_hashes_v2_page` las calcula en una sola consulta sobre la misma fila. La auditoría independiente demostró que con dos consultas separadas el colector podía recapturar el partido entre una y otra, y se anclaba una original vieja a un contenido nuevo.

Las cuatro son SHA-256, en hexadecimal, del texto UTF-8 del JSON tal como lo escribe Postgres para `jsonb` (`payload::text`):

- las claves de cada objeto se ordenan **por longitud en bytes** (UTF-8) y, a igual longitud, **byte a byte**;
- los separadores son `": "` entre clave y valor y `", "` entre elementos;
- los arrays se escriben como `[a, b]`; los textos, `true`, `false` y `null`, como en JSON estándar;
- los números se escriben **sin notación exponencial** (`1000000000000000000000`, `0.00000015`).

### Qué guarda el colector de cada partido

EA devuelve los últimos 10 partidos de cada tipo en cada consulta. El colector guarda el JSON con *upsert* (insertar o actualizar) por `match_id` (`collector/src/repository.ts`). Por eso **cada recaptura sobrescribe el JSON anterior**: en la base solo queda la última captura. Las anteriores solo sobreviven en:

- las huellas publicadas;
- los respaldos cifrados (rama `backups`).

Antes de llegar a Postgres, el JSON pasa por JavaScript: el SDK lo interpreta y supabase-js lo vuelve a escribir con `JSON.stringify`. Por eso los números guardados ya tienen la forma que les da JavaScript; por ejemplo, un `7.40` numérico se guarda como `7.4`. EA manda como texto los datos con decimales relevantes (por ejemplo, `"rating": "7.40"`).

### Campos volátiles (excluidos de `contenido-v1`)

Dos partes del JSON describen **el momento de la consulta**, no el partido:

| Campo | Qué es | Evidencia (3-dic-2026) |
|---|---|---|
| `timeAgo` (raíz) | Hace cuánto se jugó ("hace 3 días") | 28 de las 32 huellas originales distintas se reconstruyen exactamente cambiando solo este campo |
| `clubs.<id>.details` | Perfil **actual** del club: nombre, equipación, escudo, estadio | 3 más se reconstruyen exactamente con `timeAgo` y el `details` que tenía el rival el día del partido. El `details` de nuestros clubes también cambia con la fecha de captura, no con el partido |

**Dónde se usan estos campos:**
- `timeAgo` no se usa en ninguna parte.
- De `details` solo se usa `details.name` del rival, que se guarda como `matches.opponent_name`. Tiene dos usos:
  - es el nombre del rival que se muestra en el dashboard;
  - el colector lo usa para buscar en EA a los rivales recientes que sirven de **testigos del cambio de temporada** (`readSeasonWitnesses` en `collector/src/collect.ts`).

  No entra en ninguna estadística ni en la fórmula del mejor jugador.
- Los partidos se identifican por `matchId`, y el rival por su ID (la clave dentro de `clubs`). Los dos sí están en la huella de contenido, y el chequeo de integridad compara el ID del rival.

Todo lo demás está en la huella `contenido-v1`: identificador, fecha y hora, marcador y resultado de cada club, `TEAM`, cada dato de cada jugador, los contadores (`aggregate`) y las etiquetas que agrega el SDK (`derivedLabels`).

**Límite:** un cambio dentro de `clubs.<id>.details` no hace fallar la huella de contenido. Lo registra la huella de perfil, como aviso. El chequeo de integridad todavía no compara `matches.opponent_name` con el JSON. La [propuesta para comprobarlo](data-audit.md#propuesta-independiente-para-comprobar-el-nombre-del-rival) se puede evaluar por separado.

### Nombre de usuario en `contenido-v2`

EA puede actualizar el nombre de usuario de un jugador al volver a entregar un partido. `contenido-v2` toma el resultado de v1 y quita `playername` de cada objeto de jugador en `players.<club>.<jugador>`, incluso si el valor del campo es nulo. Conserva el ID de cuenta (la clave del jugador) y sus datos de juego. Si falta `players` o algún nivel tiene otro tipo de valor, se conserva la estructura recibida. Los objetos que quedan vacíos conservan su clave.

### Versionado del método

- Cada método tiene nombre y versión (`contenido-v1`, `contenido-v2`, `perfil-v1`) y su propia implementación, que **no se modifica nunca**:
  - en SQL, `public.match_payload_content_v1(jsonb)`, `public.match_payload_content_v2(jsonb)` y `public.match_payload_profile_v1(jsonb)`;
  - en JavaScript, las entradas de `CONTENT_METHODS` y `PROFILE_METHODS` en [`.github/scripts/fingerprint.mjs`](../.github/scripts/fingerprint.mjs).
- La RPC pública `raw_match_capture_hashes_v2_page(p_despues, p_limite)` devuelve las cuatro huellas de cada captura en páginas de hasta 100 partidos, ordenadas por `match_id`. Se pide la siguiente con el último `match_id` recibido, hasta que llega una página vacía. Así el tiempo de cada consulta no crece con el total de partidos: la clave pública tiene un límite de 3 s. Un partido guardado mientras se leen las páginas puede quedar para la siguiente ejecución, sin falla ni pérdida. La RPC de la 041, `raw_match_capture_hashes_v2(p_club_id)`, da lo mismo en una sola consulta y ya no se usa. La RPC de la 037 sigue disponible para pedir métodos explícitos. Si se le pide un método desconocido, da error aunque no haya partidos.
- Cada método publica en su propio archivo (`huellas-<método>.csv`).
- **Para cambiar el método** (por ejemplo, para excluir otro campo) hace falta:
  1. evidencia como la de la tabla anterior;
  2. la aprobación del dueño;
  3. una función nueva (`_v2`), una entrada nueva en JavaScript y un archivo nuevo (`huellas-contenido-v2.csv`).

  Las huellas `v1` publicadas siguen siendo verificables con su método.

### Implementaciones de referencia y pruebas comunes

- **SQL:** migraciones 037 (métodos v1) y [041](../supabase/migrations/20261221000041_content_hash_v2.sql) (v2) y [042](../supabase/migrations/20261221000042_content_hash_pages.sql) (RPC por páginas). La 032 (`raw_match_hashes`) sigue disponible. Las RPC de huellas devuelven IDs y huellas. El JSON queda en `match_raw`.
- **JavaScript (sin dependencias):** [`.github/scripts/fingerprint.mjs`](../.github/scripts/fingerprint.mjs) (`jsonbText`, `contentOf`, `profileOf`, `originalHash`, `contentHash`, `profileHash`).
- **Pruebas comunes:**
  - Las pruebas SQL y las de JavaScript calculan las cuatro huellas del mismo JSON de prueba (`2b1393d7…` original, `1a9a0963…` contenido-v1, `729e145e…` contenido-v2 y `ad0820da…` perfil). También cubren claves ausentes y tipos inesperados dentro de `players`.
  - Además se prueban 35 casos límite de escritura, verificados contra Postgres 17 en Supabase: números grandes y pequeños, `-0`, `NaN`, `Infinity`, caracteres de control, emojis, claves vacías, numéricas o multibyte, `__proto__` y orden por bytes. Están en [`.github/scripts/test/jsonb-cases.json`](../.github/scripts/test/jsonb-cases.json).
  - Contra EA real: en 40 partidos, la huella calculada en JavaScript sobre el JSON de EA coincidió con la de la base en los 40.
- **Límites de la referencia en JavaScript:** reproduce lo que guarda el colector, es decir, valores que ya pasaron por `JSON.stringify`. Si alguien la usa con un JSON escrito a mano con números como `7.40`, o con más de unas 17 cifras, puede obtener otra huella. Un texto con `\u0000` no se puede guardar en `jsonb`.

### Cómo se comparan (workflow `fingerprints.yml` y `npm run auditar`)

Cada partido nuevo recibe una línea en los cuatro archivos. Las líneas de contenido guardan la huella original de la misma captura (`sha256_original`).

**Primero se valida todo y después se escribe.** Se comprueban encabezados, fechas, duplicados, huellas y anclas. Cualquier falla bloquea el lote completo. Los cuatro CSV se escriben en un directorio temporal privado, que se renombra al terminar. El workflow publica los cuatro en un solo commit.

| Caso | Resultado |
|---|---|
| El partido desapareció o cambió su contenido-v2 publicado | **Falla** |
| V2 coincide y v1 difiere de la referencia del partido | **Aviso** de cambio, aparición o desaparición del nombre de usuario, sin mostrarlo |
| Todavía no hay línea v2 | La v1 de hoy debe coincidir con la publicada, salvo una excepción válida. También se comprueban la original y la conciliación anterior. La v2 se agrega solo si pasa todo el lote |
| La original cambió y una línea de contenido está anclada a esa original | **Aviso** si se mantiene la huella de contenido aplicable |
| La original cambió antes del ancla | La conciliación registrada debe corresponder a esa original y a la v1 publicada. Sin evidencia válida, **falla**, aunque v2 coincida |
| Cambió el perfil | **Aviso** y línea nueva en `huellas-perfil-v1.csv` |

Las conciliaciones de la original mantienen como referencia la v1 publicada cuando v2 ya coincide. Una huella de contenido cubre desde la fecha de su línea. Para las diferencias anteriores se conserva la evidencia registrada y las discrepancias `no-resuelta` se muestran aparte en cada ejecución.

**Primer arranque.** El workflow consulta el historial completo de la rama `huellas` para el archivo `huellas-contenido-v2.csv`. Habilita el arranque solo cuando Git confirma que la rama todavía no existe o que el archivo nunca apareció en su historia. Si un commit lo borró, se exige recuperar el CSV publicado. Después del primer arranque, todo partido publicado debe tener su línea v2: si falta, la publicación falla y la auditoría queda incompleta hasta recuperarla de la historia de la rama. La auditoría fija un commit de la rama y, si recibe un 404 para v2, consulta el historial de esa ruta hasta ese commit. Un error al consultar el historial deja la auditoría incompleta.

Para preparar el lote en local, usa `node .github/scripts/fingerprints.mjs <carpeta-con-los-CSV> <carpeta-nueva-de-salida>`. El directorio padre de la salida debe existir. Usa `--arranque-v2` solo después de comprobar que el archivo nunca existió en el historial completo de la rama. Si el repositorio es superficial, completa su historia antes de ejecutar `git log --full-history origin/huellas -- huellas-contenido-v2.csv`.

Si la RPC responde 404, el script indica que falta aplicar la migración 042. Si falla una página o llega repetida, se descarta todo: nunca se compara ni se publica una parte. La publicación se detiene y la auditoría queda incompleta. Consulta los códigos de salida en la [guía de auditoría](data-audit.md#cómo-correrlo).

### Excepciones de contenido de la transición

El [registro del 2026-12-21](../.github/scripts/fingerprints-content-exceptions.json) guarda la v1 publicada y las dos huellas de contenido al conciliar. Una excepción vale mientras coincidan la v1 publicada y la v2 de hoy con las del registro. Para detectar cambios de nombre posteriores en estos dos partidos se usa la v1 de la conciliación.

| Partido | Estado | Evidencia |
|---|---|---|
| 246666161570485 | `explicada` | El respaldo del 2026-12-13 reproduce la v1 publicada. La única diferencia es el nombre de usuario de un jugador rival. |
| 246798352190300 | `no-resuelta` | El respaldo del 2026-12-13 ya tenía el contenido cambiado. Sin una copia anterior, la causa sigue sin demostrar. |

### Cómo comparar respaldos

En una terminal, trae las referencias con `git fetch origin backups huellas`. Guarda dos archivos cifrados `.gpg` de la [rama de respaldos](https://github.com/PinedaS/proclubs-stats/tree/backups), uno anterior y otro posterior al cambio. Usa el más antiguo primero:

```bash
node .github/scripts/compare-backups.mjs antes.gpg despues.gpg <match_id>...
```

GPG pide la contraseña en la terminal. El script compara las capturas en memoria con la v1 publicada y oculta nombres de usuario e IDs de cuenta por defecto. El informe indica si el respaldo anterior reproduce la huella publicada y qué campos cambiaron. Si ambos respaldos ya traían la diferencia, se registra como pendiente de explicar. Mantén en privado cualquier salida generada con `--mostrar-nombres`.

### Conciliación de las huellas originales anteriores a `contenido-v1`

El 3-dic-2026, 32 de las 147 huellas originales publicadas el 2 y 3 de diciembre ya no coincidían con el JSON guardado. Para cada una se intentó **reconstruir exactamente la huella publicada** a partir del JSON guardado, cambiando solo campos volátiles. El script es [`supabase/scripts/reconcile-fingerprints.sql`](../supabase/scripts/reconcile-fingerprints.sql): devuelve una fila por cada huella pedida, incluidos los partidos que falten, y la evidencia usada (el `timeAgo` y, si hizo falta, la fecha de la foto del rival). El resultado está en el registro de conciliación (`.github/scripts/fingerprints-reconciliation.json`, incorporado en la 0.73.3).

| Estado | Partidos | Evidencia |
|---|---|---|
| `explicada` (`timeAgo`) | 28 | Un valor de `timeAgo` reproduce la huella publicada |
| `explicada` (`timeAgo` y `details` del rival) | 3: 221412161950276, 222924422730139, 221446014040019 | Igual, reponiendo el `details` de la foto del rival guardada el día del partido |
| **`no-resuelta`** | 1: 212042828170461 | El rival cambió 7 campos de su equipación entre el 25-nov y el 2-dic. Ninguna combinación de su foto del 25-nov, su perfil actual y `timeAgo` reproduce la huella. **No está demostrado que solo cambiaran campos volátiles**, así que no se trata como falso positivo |

Cada entrada guarda la huella de contenido del momento de la conciliación (`sha256_contenido_al_conciliar`). Así, si el contenido cambiara después, la conciliación deja de valer y el workflow falla.

Por separado, el chequeo de integridad (`integrity_report`) dio 0 diferencias en los dos clubes: las tablas coinciden con el JSON guardado. Esto **no** prueba que el JSON guardado sea el que había al publicarse la huella original.

## 2. Huellas de tablas (para operaciones sobre la base)

Antes y después de una operación sensible (una migración que toca datos, una corrección), se calcula una huella por tabla y se comparan. Se usa [`supabase/scripts/fingerprint-tables.sql`](../supabase/scripts/fingerprint-tables.sql):

- corre dentro de una transacción **de solo lectura** con la zona horaria fijada en UTC (la zona cambia cómo se escriben las fechas y, con ello, la huella);
- cada huella es el `md5` del `jsonb_agg` de las filas **ordenadas por su llave primaria**;
- excluye las columnas de registro, que cambian en cada captura sin que cambien los datos: `matches.last_collected_at`, `match_raw.fetched_at` y `accounts.last_seen_at`;
- para `match_raw`, usa la huella `contenido-v1` de cada partido, calculada con la expresión escrita en el propio script. No depende de la migración 037, así que funciona antes de aplicarla y después de revertirla (la CI lo prueba);
- de las fotos diarias, que crecen solas, informa solo la cantidad de filas.

Dos agentes que corran el script sobre la misma base en el mismo momento obtienen exactamente los mismos valores. Si una huella cambia sin que la operación debiera tocar esa tabla, se detiene la operación.

## 3. Despliegue

El cambio de la tarea #103 se dividió en dos versiones. La 0.73.2 (PR A) incorporó las funciones de la migración 037 y sus pruebas. La 0.73.3 (PR B) incorporó el consumidor en `fingerprints.mjs`, la auditoría y el registro de conciliación. Se separaron porque en Supabase solo se aplican migraciones que ya están en `main`, y el código que usa una migración no puede activarse antes de que esa migración exista.

La versión 0.107.2 usa `raw_match_capture_hashes_v2`. Al integrar el cambio, el dueño aplica la 041 según [el procedimiento de despliegue](../CONTRIBUTING.es.md#base-de-datos). Después se puede ejecutar el workflow para publicar la primera v2. La migración agrega funciones y mantiene intactas las capturas y las huellas publicadas.

La versión 0.108.3 usa `raw_match_capture_hashes_v2_page` (migración 042), que se aplica igual. No publica archivos nuevos ni cambia ninguna huella.

## 4. Reversión

Para revertir la 042, restaura primero una versión de la publicación y la auditoría que use la RPC de la 041 y ejecuta [`revert-042.sql`](../supabase/scripts/revert-042.sql). Hay que hacerlo antes de revertir la 041 o la 037: sus scripts se cancelan si la 042 sigue aplicada.

Para revertir la 041, restaura primero una versión de la publicación y la auditoría que use la RPC de la 037. Aplica el procedimiento de pausa y verificación del esquema. Compara `fingerprint-tables.sql` antes y después de ejecutar [`revert-041.sql`](../supabase/scripts/revert-041.sql). El script restaura el despachador de la 037 en una transacción y se cancela si el registro de migraciones tiene una entrada de la 041 con otro SQL. El CSV v2 queda en la historia de la rama `huellas`. El workflow anterior vuelve a evaluar la v1 y fallará si sigue viendo las diferencias que motivaron las dos excepciones.

Para revertir también la 037, sigue el procedimiento siguiente. Si ejecutas `revert-037.sql` con la 041 aplicada, quita ambas en la misma transacción.

Se revierte en el orden inverso, y cada paso por separado:

1. **Workflow y auditoría (PR B):** un PR de reversión (`git revert`), con CI y *merge*.
   - `fingerprints.yml` vuelve al comportamiento anterior, que falla con los falsos positivos conocidos.
   - En la rama `huellas`, `huellas-contenido-v1.csv` y `huellas-perfil-v1.csv` quedan como historia: no se borran ni se reescriben, y sus métodos siguen documentados aquí.
2. **Migración 037:** solo después del paso 1.
   - Pausar el colector y comprobar que no haya ejecuciones activas ni en cola.
   - Correr `fingerprint-tables.sql`.
   - Correr [`supabase/scripts/revert-037.sql`](../supabase/scripts/revert-037.sql): en una sola transacción borra las funciones de la 037 y su entrada en el registro de migraciones. Reconoce el identificador del archivo `20261203000037` y las entradas del conector por el nombre `content_hashes` y el SHA-256 exacto del SQL publicado. En producción quedó registrada como `20261203201706`. Si el SQL de esa entrada difiere, se cancela la operación completa. No toca los datos ni la 032.
   - Volver a correr `fingerprint-tables.sql` (deben salir los mismos valores) y ejecutar `npm --prefix collector run check-schema`. Reactivar el colector solo si sale con código 0.
3. **PR A:** solo si hace falta quitar también el código, con un PR de reversión.

La CI prueba la reversión de la 037 en cada cambio (`supabase/tests/revert_037.sh`):

- quita las funciones y las entradas que corresponden a la 037; un registro de producción con SQL distinto cancela la operación completa;
- no toca los datos ni la huella original;
- se puede repetir sin efecto;
- `fingerprint-tables.sql` y `reconcile-fingerprints.sql` funcionan sin la 037;
- al volver a aplicar la 037, salen las mismas huellas.
