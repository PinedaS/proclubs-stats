# Evaluar la fórmula del mejor jugador

Regla del dueño: **todo el algoritmo** (cada criterio, cada dato y sus pesos) se evalúa de forma constante, **cada 15 partidos nuevos de un club**. Se pueden agregar o quitar criterios y datos, o cambiar sus pesos, según lo que muestren las mediciones. **Nada se cambia sin la aprobación del dueño:** se mide, se simula y se le propone.

El workflow `Revisión de la fórmula` (`.github/workflows/formula-review.yml`) cuenta los partidos a diario y abre una tarea cuando un club suma 15 desde su última revisión.

**Resultado automático.** El mismo workflow mide cada cambio publicado con los 30 partidos posteriores a su propia fecha (`COMPONENTS` en `review.mjs`) y escribe el estado en la tarea abierta de cada club: cuántos partidos faltan, si hay daños y si predice mejor, igual o peor. Lo actualiza cuando hay partidos nuevos. Si aparece una alerta de la regla de daños o de las señales por tema, menciona al dueño en un comentario aparte, una vez por alerta y tarea. El resumen (`status.mjs`) no lleva nombres de jugadores, y no se publica si encuentra alguno. Al publicar un cambio de la fórmula hay que agregarlo a `COMPONENTS` con su versión y su fecha. Para ensayar sin publicar: `GITHUB_REPOSITORY=PinedaS/proclubs-stats node .github/scripts/formula-review.mjs --dry-run`. Las simulaciones y las propuestas de cambio siguen siendo manuales.

Todo usa solo la **clave pública** del dashboard. La salida lleva nombres de jugadores: es para mirarla en la terminal, **no para publicarla** (ni en tareas ni en PR).

## 1. Medir

El informe local reserva también los últimos 15 partidos de cada club como tramo de validación. Calcula los puntajes solo con el historial anterior al corte. Este bloque complementa la comparación histórica por mitades.

La salida compara la fórmula vigente con el modo histórico de la 0.90.0, con el mismo multiplicador de notas y el mismo mínimo de dispersión para cada club. La comparación incluye las diferencias vigentes de referencia, exposición a porcentajes e Impacto. Revisa la correlación por mitades, el movimiento diario, cambios de líder, clasificación y predicción ajustada. La comparación de escalas que sigue usa solo la fórmula vigente. En cada corte de 15 partidos contrasta también a quienes rotan con los especialistas, los minutos sin pares, el cuidado del balón y la progresión de la media. Distingue los resultados del histórico de la evidencia que aportan encuentros nuevos.

```bash
node tools/evaluate-formula/data.mjs /tmp/ev     # baja los datos a /tmp/ev/r50.json
node tools/evaluate-formula/measure.mjs /tmp/ev     # todas las mediciones
```

En las regresiones que siguen, cada jugador se compara consigo mismo (efecto fijo por persona). ± es el error típico y |t| ≥ 2 indica una señal aproximada. Desde el 2026-12-08 (#151) el error se **agrupa por partido** (`ols.mjs`, CR1, la misma corrección que `olsFE` del dashboard): los compañeros de un partido comparten marcador, rival y estado del partido, y contarlos como independientes daba márgenes demasiado chicos. La salida dice `partidos=N`; si las filas no traen el partido (las del MVP), dice `error sin agrupar`.

- Nivel propio con el mismo rival, sin y con las semanas como control. Usar la diferencia de nivel supone que ese efecto existe y es de tamaño parecido al del rival, con el signo contrario.
- Humanos propios y rivales, nivel del rival y media del Pro (sin y con el paso de las semanas como control, en total y por club: la media sube con el tiempo igual que la calificación, así que sin ese control puede parecer que importa).
- Ubicación por posición; defensa en cantidad frente a eficacia.
- Cada dato frente a los puntos del equipo y frente a la calificación.
- Calificación, G+A y MVP contados varias veces.
- Código 212 ("Amarra y la pierde"), MVP (¿es la mejor calificación del partido?) y "farmeo" amarrando el balón.
- Corrección por rival y por humanos, dato por dato.
- Costo de rotar de posición, dato por dato.
- ¿Amarrar el balón perjudica al equipo?, por jugador.
- "Defensa invisible" de cada medio.

### Señales por tema

`signals.mjs` reúne lo que antes mostraba el dashboard en «Valores en evaluación» y «Qué se relaciona con ganar». `measure.mjs` lo imprime por club, con todos sus partidos: el valor en uso de cada tema, sus mediciones, una alerta ⚠ si los datos piden revisarlo y la relación de cada dato con los puntos del equipo. «Misma dirección en las dos mitades» exige que la señal supere 3,2 errores típicos en total y 2 en cada mitad. Una alerta pide revisar el tema, no cambiarlo: para eso está la regla de evidencia (§3).

### Comparación de fórmulas en cada revisión

Ejecuta `node tools/evaluate-formula/measure.mjs /tmp/ev` con la carpeta que contiene `r50.json`. El primer bloque compara los mismos partidos de cada club. Las cuatro primeras fórmulas usan el nivel del rival solo, como hasta la 0.105.0, para que sean comparables con las revisiones anteriores.

| Escala | Sin ajuste por el pase de sus compañeros | Con ajuste por el pase de sus compañeros |
|---|---|---|
| 15 puntos por desviación | 0.103.3 | Solo ajuste por el pase de sus compañeros |
| 22,5 puntos por desviación | Solo escala | 0.105.0 |

La quinta es 0.106.0: 0.105.0 más la diferencia de nivel con el rival. La sexta es 0.124.0: Impacto usa los puntos menos los esperados según esa diferencia, en vez de multiplicarlos por la dificultad. Las seis primeras cuentan como neutros (índice 100) los minutos sin compañeros en la posición. La séptima es 0.125.0, que les da un margen. La octava es 0.126.0, con la calificación en 20 en vez de 25. La novena es la fórmula vigente, que compara con los rivales a quien no tiene compañeros en su posición. La décima es una candidata: la vigente con un reparto de ataque y defensa más parejo según el arquetipo (`REVIEW_ARCH_SPLIT`). El bloque «Fuerza del rival» compara además la diferencia con el nivel del rival solo: su correlación con los puntos y la diferencia de goles, y el error al predecir cada partido con una recta ajustada solo con los anteriores, desde el partido 31. Un cambio negativo favorece a la diferencia. Con `--desde`, ese error se resume solo en los partidos nuevos. Para comparar ambos modelos, el bloque usa los mismos partidos y toma el nivel propio solo de la última foto del club capturada al menos 30 minutos antes del partido.

**Qué decide si se mantiene.** Se aplicó por decisión del dueño antes de cumplir la regla de evidencia (§3). En cada revisión se usa como `--desde` la fecha de publicación de la 0.106.0. Se confirma si el error baja en los dos clubes con partidos nuevos en dos revisiones. Se propone volver al nivel del rival solo si el error sube en los dos clubes o si se cumple la regla de daños.

**Minutos sin compañeros en la posición (0.125.0).** Los minutos en una posición que nadie más ocupa quedan fuera de los datos por posición, el MVP y el reparto entre ataque y defensa, hasta un cuarto de los minutos que sí se pueden comparar (`BEST_UNPAIRED_FREE`), es decir, hasta uno de cada cinco. Lo que pase de ahí cuenta como índice 100, para que quedarse solo en una posición no congele un puntaje. Con un compañero se comparan de a poco: con un compañero habitual de 5 partidos efectivos ahí cuentan la mitad, y con 10, completos. El informe muestra por persona, en todos los partidos y en los últimos 30, qué parte de sus minutos fue sin compañeros, si pasa del margen y cuánto cambia su puntaje frente a 0.124.0. También se aplicó por decisión del dueño, por equidad. Se mantiene salvo que se cumpla la regla de daños (§3) o que alguien suba por acumular partidos sin comparación. Límites conocidos: mientras nadie más juegue ahí, el puntaje es casi el mismo si esa persona juega bien o mal, y dentro del margen puede subir un poco porque más partidos dan más confianza al resto de sus datos.

**Peso de la calificación (0.126.0).** El bloque «Qué mueve la calificación de EA» (`rating.mjs`) mide por posición cuánto cambia con un gol o una asistencia, una acción defensiva* (entrada ganada, intercepción* o recuperación*) y un gol recibido por el equipo. Los nuestros se comparan cada uno consigo mismo. Los rivales no traen identidad, así que se comparan entre sí. Cada posición necesita 40 actuaciones. El cambio de peso se aplicó por decisión del dueño, por criterio. Se mantiene salvo que se cumpla la regla de daños (§3).

**Rivales como referencia en la posición (0.127.0).** Quien no tiene compañeros en una posición de campo se compara con los rivales registrados ahí. La referencia de cada dato es la tasa de esos rivales por (tasa de los demás compañeros ÷ tasa de los rivales) en las otras posiciones de campo, para no confundir el nivel del equipo con el del jugador. Cuenta la mitad de la diferencia (`BEST_RIVAL_TRUST`). Usa los rivales de todos los clubes seguidos, porque pocos defienden. Los lee ya sumados por día (`rival_daily_totals`) y no usa días posteriores al último partido del cálculo. Se aplicó por decisión del dueño. Se comprobó escondiendo a los compañeros de quienes sí los tienen: el error medio frente a su puntaje real bajó de 7,2 a 5,5 en 17 casos de 8 jugadores. En defensa no se pudo comprobar, porque solo hay una persona. Se mantiene salvo que se cumpla la regla de daños (§3).

**Pases fáciles de más.** El bloque «Pases de más» (`passes.mjs`) muestra por club los pases por 90 min de cada persona antes y en los últimos 15 partidos, el puntaje con la candidata y lo que ganaría cada quien con 5 pases completados más por partido. No suma el efecto de esos pases en la calificación. La candidata (`REVIEW_PASS_EXCESS`) cuenta solo una parte de los pases por encima de la media de la posición. No está en la fórmula.

**Fallos de los compañeros.** El bloque «Puntería de los compañeros» (`rating.mjs`) mide cuánto cambia la calificación propia cuando los demás marcan más o menos de lo que suelen con sus tiros, y cuánto queda en la media de cada persona. La conversión habitual incluye el propio partido, así que el efecto sale algo corto.

Para cada variante se muestran la clasificación al cierre, el movimiento medio diario, los cambios de líder, las notas en 0 y 100, la fiabilidad entre partidos impares y pares y las correlaciones del puntaje con la calificación y los puntos posteriores. El informe repite las correlaciones reservando los últimos 15 partidos como validación y conserva 0.90.0 como referencia histórica.

El tema «El pase de sus compañeros» calcula tres variantes. Para cada una informa cuántas posiciones se activan y, por posición, las actuaciones válidas, los partidos, las personas con muestra, la pendiente limitada y el ajuste medio.

| Variante | Datos |
|---|---|
| Precisión oficial (vigente) | Pases completados ÷ intentados, usando los totales de los demás compañeros humanos que jugaron. |
| Precisión + filtrados/90* (primera candidata) | Añade 5400 × filtrados* de los compañeros ÷ sus segundos jugados, usando los totales. |
| Precisión + balones recibidos (estimados)* | Añade pases intentados + tiros + pérdidas* − recuperaciones* − intercepciones*, por 90 minutos propios. |

Las variantes de dos datos promedian sus valores estandarizados por posición y requieren ambos datos en cada actuación. Se requieren actuaciones de 45 minutos o más con calificación en partidos completos y los datos oficiales de pase de todos los compañeros con tiempo jugado. El total de intentos debe ser positivo. Cada posición requiere al menos 30 actuaciones válidas en 20 partidos distintos y dos personas con 8 actuaciones válidas cada una. Las variantes se calculan localmente. El ranking del dashboard emplea la precisión oficial.

Para la revisión de daños ejecuta `node tools/evaluate-formula/measure.mjs /tmp/ev --desde FECHA_ISO`. Usa como corte la fecha y hora de cierre de la captura de referencia, con su zona (por ejemplo `2026-12-15T18:52:35Z`). El informe toma los primeros 30 partidos posteriores de cada club y los divide en dos bloques de 15. Al cierre de cada bloque compara el puntaje por posición entre las personas que jugaron en esa posición durante el bloque, usando el historial acumulado. Para la escala y el pase de sus compañeros compara 0.105.0 con la que conserva solamente el otro componente. Para la diferencia de nivel compara 0.106.0 con 0.105.0. Para Impacto compara 0.124.0 con 0.106.0. Para los minutos sin compañeros compara 0.125.0 con 0.124.0. Para el peso de la calificación compara la fórmula vigente con 0.125.0. La predicción de cada bloque usa exclusivamente los partidos anteriores para calcular el puntaje, lo esperado por nivel rival y la relación entre puntaje y rendimiento. El error cuadrático se compara sobre las mismas actuaciones, con una diferencia media por partido. El estadístico t divide el cambio medio por su error típico entre partidos.

A los 30 partidos nuevos por club solo se juzgan daños claros. Lo demás se acumula. Se revierte un componente si, en los dos bloques de 15, el puntaje medio de una misma posición cae al menos 1 punto y más de dos errores típicos, o si aumenta el error de predicción con |t| ≥ 2 en cada club. Se debe volver a comprobar la relación en otra muestra. Los filtrados* surgieron al comparar 14 datos en una misma muestra y el desmarque propio puede facilitar que lleguen. Los balones recibidos (estimados)* también dependen del propio jugador. [Mediciones de la tarea 274](../../docs/decision-log.md#2026-12-15--mejor-jugador-01040-274).

Candidatas fijadas el 2026-12-15 para simular en la revisión:

- Filtrados* con peso 25 dentro de Pase.
- Conversión con peso 20 y tiros con peso 10. La conversión se calcula como (goles + 20 × referencia) ÷ (tiros + 20).
- Pase con peso base 15.
- Referencia por arquetipo.

Agregada el 2026-12-17:

- Ataque y defensa 18/12 para los arquetipos ofensivos y 12/18 para los defensivos, en vez de 20/10 y 10/20. Los equilibrados siguen en 15/15. `measure.mjs` la calcula en cada revisión. Se compara con la fórmula vigente y solo se propone si cumple la regla de evidencia (§3).

### Fiabilidad, validez predictiva, estabilidad, rivales y escala de las notas

`measure.mjs` empieza con seis medidas de la revisión periódica. La fiabilidad, la validez predictiva, la estabilidad y la comparación de escalas se calculan club por club. Cada puntaje llama a `computeBest` con la línea de tiempo del corte y sus propios conteos de partidos por persona y club, como el historial del dashboard. La fórmula aplica sus pesos de amistosos y abandonos. La captura incluye los contadores de `club_snapshots` para interpretar la división propia con la misma regla del dashboard.

1. **Fiabilidad.** Ordena los partidos cronológicamente y separa los impares y los pares. Muestra la correlación de Pearson de los puntajes de quienes clasificaron en ambos cortes, y compara los tres primeros puestos de cada lista, incluidos los empates.
2. **Validez predictiva.** Toma el puntaje de la primera mitad cronológica y mide en la segunda la calificación y los puntos del equipo en los partidos completos que jugó cada persona. Muestra los valores observados, la diferencia media frente a lo esperado por nivel del rival y la correlación de esas diferencias con el puntaje anterior. Lo esperado se estima solo en la primera mitad.
3. **Estabilidad.** En los últimos 12 días con partidos, en hora de Colombia, recalcula el puntaje acumulado hasta el cierre de cada día. Mide el cambio absoluto medio entre días consecutivos con puntaje para cada persona. Cuenta cambios de líder entre días consecutivos con un líder único en ambos.
4. **Rivales por partidos jugados.** Usa `games_played` de `v_opponent_snapshots` (`clubs/overallStats`), con el club observado, el rival y el día UTC del partido. La foto es diaria y puede incluir partidos jugados después del cruce. Se informa cuántos partidos completos quedan fuera por falta de contador del día. Por grupo se muestran puntos por partido y calificación media propia frente a lo esperado por nivel. Referencia del 2026-12-07 (153 partidos sin abandonos): **<10** → 2,28; **10–29** → 2,40; **30–99** → 1,09; **100+** → 1,02 puntos por partido.
5. **Goles de la IA rival.** En los mismos grupos, resta los goles de todos los humanos rivales a los goles en contra. Usa club observado, fecha con hora y tipo para unir la vista anónima. Exige un solo partido para esa clave, tantos registros como humanos indique el marcador y goles humanos conocidos que no superen el total. El tamaño de muestra indica cuántos partidos cumplen esas condiciones.
6. **Escala de las notas.** Compara lado a lado el mínimo de dispersión anterior (5) y el de la escala A vigente (10), con el mismo multiplicador de notas. Muestra la correlación y los primeros puestos con puntajes por mitad, el cambio absoluto medio diario por club y por jugador, los cambios de líder y la clasificación completa al último cierre. La media del club pondera por igual cada cambio observado de un jugador entre dos días consecutivos con partidos. Para cada club y mínimo de dispersión, muestra cuántas notas de criterio al último cierre llegan a 0 y a 100 sobre el total de notas disponibles de quienes clasifican. El recuento usa las notas antes de redondear y excluye los criterios sin nota.

Para lo esperado se ajusta una recta por club al nivel rival (`opponent_skill_rating`, sin restar el nuestro, para no cambiar la vara con que se comparan las fórmulas), con una observación por partido completo, puntos de 3/1/0 y calificación media de las personas del club en ese partido. Si todos los niveles conocidos coinciden, se usa la media de referencia. La revisión de rivales ajusta la recta con toda la captura y combina las diferencias por partido de los clubes. Un partido completo requiere que el marcador y la vista de actuaciones propias lo indiquen. Las diferencias incluyen solo pares con observado y esperado disponibles.

± indica un error típico descriptivo y las correlaciones incluyen un intervalo aproximado del 95 % de Fisher cuando hay al menos cuatro pares y la correlación no es perfecta. La incertidumbre del ajuste por nivel, la dependencia entre compañeros y los rivales que se repiten no están incorporados en estos márgenes. `—` indica que la medida o el margen no se pueden estimar. Las capturas anteriores siguen funcionando y omiten las comparaciones por grupos hasta incorporar las fotos. `npm run test:dashboard` usa partidos inventados para comprobar las seis medidas sin conexión.

### Alineación sugerida y humanos rivales

Con la misma captura pública, ejecuta `node tools/evaluate-formula/lineup.mjs /tmp/ev`. La revisión no hace lecturas adicionales de Supabase. La vista rival omite la identidad y el identificador de partido. Se une por club observado, fecha con hora y tipo de partido cuando esa combinación identifica un solo partido. Se comparan lados en los mismos partidos sin abandono y actuaciones de 45+ minutos; para cada tasa se requieren cinco intentos por lado. El margen se mide desde la perspectiva de cada lado. Se agrupa partido × posición × lado para evitar contar varias veces el mismo marcador. Se controla el nivel rival y los humanos en ambos lados, con efecto fijo de club observado por tipo de partido.

Primero compara cobertura de campos, minutos, denominadores y distribución de las métricas. La vista rival no trae, por ejemplo, centros, ubicación ni goles al primer toque. Tampoco permite aislar cambios dentro de una misma persona, reconstruir un puesto exacto ni controlar la fuerza de ambos equipos con el mismo criterio. Rival y club comparten partido y marcador. Una coincidencia de signos sugiere una hipótesis para comprobar en partidos nuevos. Las pendientes, errores típicos, cortes temporales y correlaciones se muestran como exploración. Revisa estado del partido, causalidad inversa y métricas redundantes. Conserva por separado los parámetros del modelo, los resultados de cada captura y las hipótesis abiertas. Los resultados rivales quedan fuera de los pesos de producción.

Para las «Pérdidas por oportunidad*» de la alineación (pérdidas ÷ (pases intentados + conducciones*)), compara la cobertura de pases intentados, conducciones y pérdidas por línea en ambos lados. Separa estilos según la proporción de conducciones sobre la exposición estimada y comprueba si la diferencia persiste dentro de la línea. Las cifras son descripciones de los partidos observados; la vista no permite reconstruir los toques reales. `npm run test:dashboard` comprueba el emparejamiento de rivales, el mínimo de exposición y el aislamiento respecto a los pesos de producción con una captura sintética.

## 2. Simular con la fórmula real

Copia del dashboard con la fórmula expuesta en la consola del navegador (no toca el repo). Desde la 0.72.2 los cálculos viven en `calc.js`: la copia lo importa entero (el navegador usa el mismo módulo que ya cargó `app.js`, así que los cambios se ven en la fórmula real) y le suma el estado de la página:

```bash
rm -rf /tmp/simf && cp -r dashboard /tmp/simf
printf "\nimport * as __calc from './calc.js?v=__V__';\nwindow.__sim = { ...__calc, state };\n" >> /tmp/simf/app.js
cd /tmp/simf && python3 -m http.server 8765 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:8765/?club=<id>`, entrar a "Mejor jugador" y, en la consola:

```js
const S = window.__sim;
const ver = () => S.computeBest().rows.map((r, i) => `${i + 1}. ${r.p.person_name} ${r.total.toFixed(1)}`).join(' · ');
ver();                                                   // hoy
// Cambiar el peso de un criterio (y volver a dejarlo):
const c = S.BEST_CRITERIA.find((x) => x.key === 'rating'); c.weight = 15; ver(); c.weight = 20;
// Quitar un dato de un criterio:
const a = S.SUB.attack, copia = a.slice(); a.splice(a.findIndex((x) => /Regates/.test(x.label)), 1); ver(); a.length = 0; a.push(...copia);
// Agregar un dato a un criterio (ejemplo: pases por 90 en Ataque, peso 5):
S.SUB.attack.push({ label: 'prueba', w: 5, kind: 'p90', num: S.n('passes_made') }); ver(); S.SUB.attack.pop();
```

Ataque y defensa toman su peso del arquetipo (no de `weight`). Para probar otro reparto, pasa la opción `archSplit` a `computeBest`. `measure.mjs` ya compara las escalas 5 y 10. Para otras variantes que tocan el código (escala fija, corrección por rival, rotación) se parchea la copia; los parches usados en la revisión del 2026-12-02 están descritos en `docs/decision-log.md`.

## 3. Decidir si algo cambia: la regla de evidencia

Decisión del dueño (2026-12-08, #149). La fórmula se **evalúa** en cada revisión, pero solo se **cambia** cuando la evidencia supera un umbral.

**Por qué.** "Este dato se relaciona con ganar" es una asociación del equipo, no la contribución de cada jugador: el resultado depende de 4 a 9 humanos, la IA y el rival; hay 70–100 partidos por club; cada revisión hace decenas de pruebas (con |t| ≈ 2 alguna sale "clara" por azar) y EA no da el marcador minuto a minuto, así que no se sabe en qué estado del partido pasó cada acción. Perseguir una señal de una sola revisión vuelve inestable el ranking (la defensa se invirtió entre el 2 y el 8 de diciembre). Que algo no aparezca relacionado tampoco prueba que no aporte.

**Qué es "el mejor jugador".** Quien más aporta al equipo en su posición, en su contexto (rival, humanos en cancha, posición, arquetipo). Los criterios y sus pesos de partida salen de esa definición y de la lógica del fútbol; los datos sirven de control.

**Las cuatro condiciones.** Agregar, quitar o cambiar el peso de un dato o criterio solo se propone si se cumplen las cuatro:

1. **Se repite:** misma dirección y |t| ≥ 2 con los dos clubes juntos, en esta revisión y en la anterior, **y** la misma dirección en los partidos nuevos (elegibles: completos y de 45+ min) desde la fecha de corte de la revisión anterior. La captura es acumulada: sin esa comprobación, una señal podría "repetirse" con las mismas actuaciones. Cada revisión anota en `docs/decision-log.md` su fecha de corte y el estadístico exacto (coeficiente, error típico y t) de cada señal.
2. **Aparece en los dos clubes:** misma dirección en cada club y en cada mitad cronológica de cada club. No se exige |t| ≥ 2 en cada uno: con tan pocos partidos sería imposible.
3. **Tiene un mecanismo creíble:** se puede explicar en una frase de fútbol por qué ese dato ayuda o perjudica.
4. **No se explica al revés:** se revisa con lo disponible si el resultado puede causar el dato (p. ej., si el dato sube en los partidos perdidos frente a los ganados). Si la explicación al revés es al menos igual de creíble, no se cambia.

**Si no se cumplen,** se anota como pista en `docs/decision-log.md` y se vuelve a medir en la siguiente revisión. Los cambios que pasan la regla se aplican con moderación (como máximo 5 puntos de peso por dato en cada revisión) y siempre se simulan antes.

**Fuera de la regla:** los errores de cálculo y los datos mal leídos se corrigen siempre. La regla no quita la decisión al dueño: puede aprobar un cambio por principio (p. ej., "no premiar lo que no ayuda a ganar"), pero la propuesta debe decir cuáles condiciones no se cumplen.

**Además de "¿se relaciona con ganar?",** en cada revisión se miran la fiabilidad (¿da el mismo orden con la mitad de los partidos que con la otra?), la equidad (¿castiga a alguien por su posición, arquetipo, por rotar o por jugar con pocos humanos?) y la coherencia con la calificación de EA y el MVP.

### Ensayo con la revisión del 2026-12-08 (#117)

| Señal | 1. Se repite | 2. Dos clubes | 3. Mecanismo | 4. Al revés | Resultado |
|---|---|---|---|---|---|
| Quitar "Conducciones por 90*" (más conducciones, menos puntos) | Dudosa: hoy −0,057 ± 0,024 (t −2,4, error agrupado); el 2-dic −0,05 ± 0,025 (t ≈ −2,0, en el límite y sin el estadístico exacto anotado) | No: clara en un club; en el otro casi 0 y con signo cambiado en una mitad | A medias (retener de más) | No se explica al revés: en las derrotas se conduce menos, no más | **No cambia.** Pista |
| Más peso a la cantidad en Defensa (más acciones, menos goles en contra) | No (el 2-dic, nada; hoy t −1,9 con el error agrupado) | Sí: negativa en los dos clubes y en las cuatro mitades | Sí | Sin comprobar | **No cambia.** Si se repite, candidata |
| Castigo de "Amarra y la pierde*" (más avisos, más goles en contra) | Sí | Sí: positiva en los dos clubes y en las cuatro mitades | Sí | — | **Se mantiene** (ya está en la fórmula) |
| Factor de nivel (media del Pro) | Sin señal con las semanas como control | — | — | — | **Sigue apagado** |
| Peso de Ubicación* | Sin señal | — | — | — | **Sigue en 5** |
| Corrección por humanos propios | La fórmula corrige casi lo medido (≈0,5 frente a 0,6 por humano en un club; 0,2 frente a 0,2 en el otro) | — | — | — | **Sin cambio** |

Resultado: ningún cambio de la fórmula en esta revisión; los puntajes no cambian.

## 4. Proponer

Al dueño, en simple: qué se midió, qué cambiaría en los puntajes de cada uno y la recomendación. Si un cambio favorece o perjudica al dueño, decirlo. Después del OK: tarea, rama, PR, versión (ver `CONTRIBUTING.es.md`), y anotar la revisión en `docs/decision-log.md` (y en `CLAUDE.md` si cambia una regla vigente).
