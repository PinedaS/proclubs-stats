# Huellas: cómo se calculan y cómo se comparan

Este es el procedimiento estándar para calcular y comparar huellas. Lo usan los workflows, el script de auditoría y cualquier persona o agente (Claude Code, Codex) que verifique los datos, para que todos obtengan **los mismos números**.

Hay dos familias de huellas:

1. **Huellas de partido** (públicas): una por partido, calculadas del JSON que mandó EA. Sirven para detectar si un partido cambió después de publicarse su huella.
2. **Huellas de tablas** (operativas): una por tabla, para comprobar que una operación sobre la base (una migración, una corrección) no cambió datos que no debía tocar.

## 1. Huellas de partido

El JSON de cada partido se guarda **tal cual llega de EA** en `match_raw.payload`, y ninguna huella lo modifica. De él se calculan tres huellas:

| Método | Qué se hashea | Dónde se publica | Para qué |
|---|---|---|---|
| `original-v1` | El JSON completo | `huellas.csv` (desde el 2-dic-2026) | Trazabilidad del JSON tal como estaba al publicarse |
| `contenido-v1` | El JSON sin los campos volátiles | `huellas-contenido-v1.csv` | Detectar cambios del partido **desde** la fecha de cada línea, no antes. Un cambio hace **fallar** el workflow |
| `perfil-v1` | Solo el perfil de cada club (`clubs.<id>.details`: nombre, equipación, escudo, estadio) | `huellas-perfil-v1.csv` | **Informativa**: avisa cuando un club cambia de nombre, equipación o escudo, sin hacer fallar nada. Un partido puede tener varias líneas; la última es la vigente |

Las tres se publican en la rama [`huellas`](https://github.com/PinedaS/proclubs-stats/tree/huellas), que no se puede borrar ni reescribir. Una línea publicada no se cambia nunca.

Las tres huellas de un partido salen de **la misma versión** del JSON: la RPC pública `raw_match_capture_hashes` las calcula en una sola consulta sobre la misma fila. La auditoría independiente demostró que con dos consultas separadas el colector podía recapturar el partido entre una y otra, y se anclaba una original vieja a un contenido nuevo.

Las tres son SHA-256, en hexadecimal, del texto UTF-8 del JSON tal como lo escribe Postgres para `jsonb` (`payload::text`):

- las claves de cada objeto se ordenan **por longitud en bytes** (UTF-8) y, a igual longitud, **byte a byte**;
- los separadores son `": "` entre clave y valor y `", "` entre elementos;
- los arrays se escriben como `[a, b]`; los textos, `true`, `false` y `null`, como en JSON estándar;
- los números se escriben **sin notación exponencial** (`1000000000000000000000`, `0.00000015`).

### Qué guarda el colector de cada partido

EA devuelve los últimos 10 partidos de cada tipo en cada consulta. El colector guarda el JSON con *upsert* (insertar o actualizar) por `match_id` (`collector/src/repository.ts`). Por eso **cada recaptura sobrescribe el JSON anterior**: en la base solo queda la última captura. Las anteriores solo sobreviven en:

- las huellas publicadas;
- los respaldos semanales cifrados (rama `backups`).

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

Todo lo demás está en la huella de contenido: identificador, fecha y hora, marcador y resultado de cada club, `TEAM`, cada dato de cada jugador, los contadores (`aggregate`) y las etiquetas que agrega el SDK (`derivedLabels`).

**Límite:** un cambio dentro de `clubs.<id>.details` no hace fallar la huella de contenido. Lo registra la huella de perfil, como aviso. El chequeo de integridad todavía no compara `matches.opponent_name` con el JSON. La [propuesta para comprobarlo](auditoria.md#propuesta-independiente-para-comprobar-el-nombre-del-rival) se puede evaluar por separado.

### Versionado del método

- Cada método tiene nombre y versión (`contenido-v1`, `perfil-v1`) y su propia implementación, que **no se modifica nunca**:
  - en SQL, `public.match_payload_content_v1(jsonb)` y `public.match_payload_profile_v1(jsonb)`;
  - en JavaScript, las entradas de `METODOS_CONTENIDO` y `METODOS_PERFIL` en [`.github/scripts/huella.mjs`](../.github/scripts/huella.mjs).
- La RPC pública `raw_match_capture_hashes(club, método de contenido, método de perfil)` devuelve, para cada partido, las tres huellas de la misma versión del JSON junto a sus métodos. Si se le pide un método que no conoce, da error aunque no haya partidos.
- Cada método publica en su propio archivo (`huellas-<método>.csv`).
- **Para cambiar el método** (por ejemplo, para excluir otro campo) hace falta:
  1. evidencia como la de la tabla anterior;
  2. la aprobación del dueño;
  3. una función nueva (`_v2`), una entrada nueva en JavaScript y un archivo nuevo (`huellas-contenido-v2.csv`).

  Las huellas `v1` publicadas siguen siendo verificables con su método.

### Implementaciones de referencia y pruebas comunes

- **SQL:** migración 037 (funciones `_v1`, sus despachadores y `raw_match_capture_hashes`). La 032 (`raw_match_hashes`) sigue igual. La RPC pública devuelve solo IDs, métodos y huellas, nunca el JSON.
- **JavaScript (sin dependencias):** [`.github/scripts/huella.mjs`](../.github/scripts/huella.mjs) (`jsonbText`, `contenidoDe`, `perfilDe`, `huellaOriginal`, `huellaContenido`, `huellaPerfil`).
- **Pruebas comunes:**
  - Las pruebas SQL y las de JavaScript calculan las tres huellas del mismo JSON inventado y exigen el mismo resultado (`2b1393d7…` la original, `1a9a0963…` la de contenido y `ad0820da…` la de perfil).
  - Además se prueban 35 casos límite de escritura, verificados contra Postgres 17 en Supabase: números grandes y pequeños, `-0`, `NaN`, `Infinity`, caracteres de control, emojis, claves vacías, numéricas o multibyte, `__proto__` y orden por bytes. Están en [`.github/scripts/test/casos-jsonb.json`](../.github/scripts/test/casos-jsonb.json).
  - Contra EA real: en 40 partidos, la huella calculada en JavaScript sobre el JSON de EA coincidió con la de la base en los 40.
- **Límites de la referencia en JavaScript:** reproduce lo que guarda el colector, es decir, valores que ya pasaron por `JSON.stringify`. Si alguien la usa con un JSON escrito a mano con números como `7.40`, o con más de unas 17 cifras, puede obtener otra huella. Un texto con `\u0000` no se puede guardar en `jsonb`.

### Cómo se comparan (workflow `huellas.yml` y `npm run auditar`)

Cada día se agregan los partidos nuevos a los archivos. Cada línea de contenido guarda también la huella original que tenía el partido en ese momento (`sha256_original`).

**Primero se valida todo y después se escribe.** Se comprueban encabezados, fechas de calendario en formato AAAA-MM-DD, métodos, duplicados, huellas SHA-256 y anclas. Una falla de lectura, validación o comparación impide preparar un lote. Los tres CSV se escriben en un directorio temporal privado. La ruta de salida aparece de una vez al terminar las tres escrituras. Si falla una escritura o el renombrado, la ruta de salida queda sin crear y los archivos de entrada se conservan. El workflow solo publica desde esa salida si la comprobación terminó bien.

Para preparar el lote en local, ejecutar `node .github/scripts/huellas.mjs <carpeta-con-los-CSV> <carpeta-nueva-de-salida>`. La segunda carpeta debe ser nueva y su directorio padre debe existir.

Si la RPC responde 404, el mensaje dice que falta aplicar la migración 037. Así el workflow nuevo no se puede activar antes que su migración.

Para cada partido publicado se decide así:

| Caso | Resultado |
|---|---|
| El contenido de hoy es distinto de su línea publicada, o el partido ya no está | **Falla** |
| La original cambió y la línea de contenido se publicó con esa misma original publicada (y el contenido coincide) | **Aviso**: desde que existe la línea de contenido, solo cambiaron campos volátiles |
| La original cambió **antes** de que existiera su línea de contenido, y está conciliada como `explicada` | **Aviso**, si el contenido no cambió desde la conciliación; si cambió, **falla** |
| La original cambió y está registrada como `no-resuelta` | **Discrepancia no resuelta**: se lista en cada ejecución, aparte, y nunca como falso positivo. Si además el contenido cambió desde la conciliación, **falla** |
| La original cambió y no hay ninguna evidencia (ni línea base con esa original ni conciliación) | **Falla** (discrepancia no resuelta sin registrar) |
| El perfil de un club cambió (nombre, equipación, escudo) | **Aviso** y una línea nueva en `huellas-perfil-v1.csv`. Nunca falla |

`npm run auditar` aplica las mismas reglas y distingue una auditoría satisfactoria, una discrepancia de integridad y una auditoría incompleta. Los CSV de huellas originales y de contenido son obligatorios. El CSV de perfil es informativo. Los criterios y códigos de salida están en la [guía de auditoría](auditoria.md#cómo-correrlo).

**La huella de contenido no es evidencia retroactiva.** Solo prueba que el contenido no cambió **desde el día en que se publicó su línea**. Lo anterior a esa fecha solo lo cubren la huella original y, si cambió, la conciliación con su evidencia.

### Conciliación de las huellas originales anteriores a `contenido-v1`

El 3-dic-2026, 32 de las 147 huellas originales publicadas el 2 y 3 de diciembre ya no coincidían con el JSON guardado. Para cada una se intentó **reconstruir exactamente la huella publicada** a partir del JSON guardado, cambiando solo campos volátiles. El script es [`supabase/scripts/conciliar-huellas.sql`](../supabase/scripts/conciliar-huellas.sql): devuelve una fila por cada huella pedida, incluidos los partidos que falten, y la evidencia usada (el `timeAgo` y, si hizo falta, la fecha de la foto del rival). El resultado está en el registro de conciliación (`.github/scripts/huellas-conciliacion.json`, que llega con el PR B).

| Estado | Partidos | Evidencia |
|---|---|---|
| `explicada` (`timeAgo`) | 28 | Un valor de `timeAgo` reproduce la huella publicada |
| `explicada` (`timeAgo` y `details` del rival) | 3: 221412161950276, 222924422730139, 221446014040019 | Igual, reponiendo el `details` de la foto del rival guardada el día del partido |
| **`no-resuelta`** | 1: 212042828170461 | El rival cambió 7 campos de su equipación entre el 25-nov y el 2-dic. Ninguna combinación de su foto del 25-nov, su perfil actual y `timeAgo` reproduce la huella. **No está demostrado que solo cambiaran campos volátiles**, así que no se trata como falso positivo |

Cada entrada guarda la huella de contenido del momento de la conciliación (`sha256_contenido_al_conciliar`). Así, si el contenido cambiara después, la conciliación deja de valer y el workflow falla.

Por separado, el chequeo de integridad (`integrity_report`) dio 0 diferencias en los dos clubes: las tablas coinciden con el JSON guardado. Esto **no** prueba que el JSON guardado sea el que había al publicarse la huella original.

## 2. Huellas de tablas (para operaciones sobre la base)

Antes y después de una operación sensible (una migración que toca datos, una corrección), se calcula una huella por tabla y se comparan. Se usa [`supabase/scripts/huellas-tablas.sql`](../supabase/scripts/huellas-tablas.sql):

- corre dentro de una transacción **de solo lectura** con la zona horaria fijada en UTC (la zona cambia cómo se escriben las fechas y, con ello, la huella);
- cada huella es el `md5` del `jsonb_agg` de las filas **ordenadas por su llave primaria**;
- excluye las columnas de registro, que cambian en cada captura sin que cambien los datos: `matches.last_collected_at`, `match_raw.fetched_at` y `accounts.last_seen_at`;
- para `match_raw`, usa la huella `contenido-v1` de cada partido, calculada con la expresión escrita en el propio script. No depende de la migración 037, así que funciona antes de aplicarla y después de revertirla (la CI lo prueba);
- de las fotos diarias, que crecen solas, informa solo la cantidad de filas.

Dos agentes que corran el script sobre la misma base en el mismo momento obtienen exactamente los mismos valores. Si una huella cambia sin que la operación debiera tocar esa tabla, se detiene la operación.

## 3. Despliegue de la 037 y del workflow nuevo

Hay que respetar dos reglas:

- en Supabase solo se aplican migraciones que ya están en `main`;
- el código que usa una migración no puede activarse antes de que esa migración exista. Eso fue lo que pasó entre la 035 y la 036 (issue #104).

Por eso el despliegue va en **dos PR**:

1. **PR A (0.73.2): solo la base.**
   - Contiene la migración 037, sus pruebas, la referencia en JavaScript con sus pruebas, este documento y los scripts.
   - Nada que esté en producción usa todavía la RPC nueva.
   - Cierra una sub-tarea propia de la #103: el check "Tarea del PR" exige una issue abierta en cada PR.
   - CI en verde, *merge* y etiqueta.
2. **Aplicar la 037 en Supabase**, con el contenido exacto de `main` (comprobar su SHA-256).
   - Solo agrega funciones: no cambia datos ni la 032, y el colector no la usa, así que no hace falta pausarlo.
   - Validar:
     - `huellas-tablas.sql` da los mismos valores antes y después;
     - con la clave pública, `raw_match_capture_hashes` responde (147 o más partidos, con sus métodos) y las funciones internas no se pueden ejecutar;
     - la huella de contenido de cada partido conciliado es igual a la del registro.
3. **PR B (0.73.3): el consumidor.** Cierra la #103.
   - Contiene `huellas.mjs`, `huellas.yml`, `auditar.ts` y el registro de conciliación.
   - Antes del *merge*, volver a correr la conciliación de todas las huellas originales que ya no coincidan. Hasta ese día pueden aparecer más por `timeAgo`; si falta alguna en el registro, el workflow falla sin publicar nada, que es lo correcto.
   - CI en verde, *merge*, etiqueta, ejecución manual de `huellas.yml` y `npm run auditar`.

Si el PR B se integrara antes de aplicar la 037, el workflow fallaría con "falta aplicar la migración 037" y no publicaría nada. La solución general a este problema de despliegue se trata en la issue #104.

Mientras no llega el PR B, `huellas.yml` sigue fallando por los falsos positivos ya conocidos. Eso no afecta a los datos.

## 4. Reversión

Se revierte en el orden inverso, y cada paso por separado:

1. **Workflow y auditoría (PR B):** un PR de reversión (`git revert`), con CI y *merge*.
   - `huellas.yml` vuelve al comportamiento anterior, que falla con los falsos positivos conocidos.
   - En la rama `huellas`, `huellas-contenido-v1.csv` y `huellas-perfil-v1.csv` quedan como historia: no se borran ni se reescriben, y sus métodos siguen documentados aquí.
2. **Migración 037:** solo después del paso 1.
   - Pausar el colector y comprobar que no haya ejecuciones activas ni en cola.
   - Correr `huellas-tablas.sql`.
   - Correr [`supabase/scripts/revertir-037.sql`](../supabase/scripts/revertir-037.sql): en una sola transacción borra las funciones de la 037 y su entrada en el registro de migraciones. Reconoce el identificador del archivo `20261203000037` y las entradas del conector por el nombre `content_hashes` y el SHA-256 exacto del SQL publicado. En producción quedó registrada como `20261203201706`. Si el SQL de esa entrada difiere, se cancela la operación completa. No toca los datos ni la 032.
   - Volver a correr `huellas-tablas.sql` (deben salir los mismos valores) y ejecutar `npm --prefix collector run check-schema`. Reactivar el colector solo si sale con código 0.
3. **PR A:** solo si hace falta quitar también el código, con un PR de reversión.

La CI prueba la reversión de la 037 en cada cambio (`supabase/tests/reversion_037.sh`):

- quita las funciones y las entradas que corresponden a la 037; un registro de producción con SQL distinto cancela la operación completa;
- no toca los datos ni la huella original;
- se puede repetir sin efecto;
- `huellas-tablas.sql` y `conciliar-huellas.sql` funcionan sin la 037;
- al volver a aplicar la 037, salen las mismas huellas.
