# Historial de decisiones y mediciones

> **Historial, no reglas vigentes.** Las reglas están en [CONTRIBUTING.es.md](../CONTRIBUTING.es.md) y [CLAUDE.md](../CLAUDE.md); si algo de aquí las contradice, valen ellas. Lo nuevo se agrega al final. Lo anterior al 2026-12-08 está en el [archivo](decision-log-archive.md).

## Anotaciones desde el 2026-12-08

- **2026-12-08 (tarea #104):** el dueño aprueba comprobar las funciones opcionales del colector mediante `schema_features()` una vez por corrida. La lógica nueva de temporadas espera a que estén completas la 035 y la 036. El 3-dic se activó con la 035 aplicada y la 036 pendiente.
- **2026-12-08 (tarea #144):** `CLAUDE.md` se redujo a las reglas vigentes; este archivo guarda el historial. Las decisiones nuevas se anotan aquí; `CLAUDE.md` solo cambia si cambia una regla vigente.
- **2026-12-08 (revisión #117, 99 + 70 partidos; corte: último partido del 2026-12-04 05:01 UTC; regla #149):** el dueño decide **evaluar seguido y cambiar solo con evidencia**: la regla de las cuatro condiciones de `tools/evaluate-formula/README.md`. Aplicada a esta revisión, **ningún cambio de la fórmula**. Mediciones (cada jugador contra sí mismo, campo, 45+ min; error agrupado por partido desde #151, con el que se recalcularon estas cifras):
  - Media del Pro: sin control del tiempo parecía importar (calificación t 2,7; en un club, puntos t 4,8); con las semanas como control desaparece (t 0,6 y 0,7). El factor de nivel sigue apagado.
  - Conducciones/90 → puntos, con la producción como control: −0,057 ± 0,024 (t −2,4) con los dos clubes; clara en uno (−0,097 ± 0,031, t −3,1, las dos mitades negativas) y casi 0 en el otro (−0,017, una mitad positiva). En las derrotas se conduce menos que la media propia (−0,60 ± 0,32 por 90), no más. **Pista** (falla "dos clubes"; "se repite" dudosa: el 2-dic −0,05 ± 0,025, t ≈ −2,0, sin el estadístico exacto anotado).
  - Defensa: la cantidad (entradas + intercepciones + recuperaciones/90) va con menos goles en contra (−0,074 ± 0,039, t −1,9), negativa en los dos clubes y en las cuatro mitades; la eficacia (% de entradas) no (t −0,5). El 2-dic no había señal y hoy queda bajo el umbral: **pista** (falla "se repite"). Simulado volver a los pesos anteriores a la 0.68.0: en un club el 2.º y el 3.º se cruzan; ningún 1.º cambia.
  - "Amarra y la pierde*" → goles en contra +0,149 ± 0,050 (t 3,0), positiva en los dos clubes y en las cuatro mitades: se mantiene el castigo.
  - Ubicación* → puntos t 0,8: sin cambio. G+A no agrega nada una vez puestas la calificación y la conversión; bajarlo de 30 a 20 mueve ±0,3: sin cambio.
  - Corrección por humanos propios: la fórmula corrige casi lo medido (≈0,5 frente a 0,6 por humano en un club; ≈0,2 frente a 0,2 en el otro).
  - Fiabilidad: el orden de los primeros puestos cambia entre la mitad par y la impar en los dos clubes (empates técnicos).
  - Rivales con menos de 30 partidos jugados: se sacan 0,5–0,7 puntos por partido más de lo esperado por su nivel (pista).

- **2026-12-08 (tarea #175, aprobado por el dueño).** El equipo elige la formación para Alineación sugerida. Se parte de las 29 formaciones de la [guía de Clubes FC 27 de Pro Clubs HQ](https://proclubshq.com/), actualizada el 2026-12-03 y pendiente de corroborar con el juego. La equivalencia confirmada y opción por defecto es 4-3-3 Holding = 4-3-3 (2). EA aporta la línea. El puesto se infiere por perfil y el lado es indistinto.
  - **MCO\***. Goles, asistencias y pases filtrados por 90 min (1,5 cada uno, núcleo), segundas asistencias y rivales superados por 90 min (1), acierto de pase hacia adelante (1), tiros a puerta (0,5), pérdidas por oportunidad (1,5) y fuera de posición (0,75).
  - **VOL\***. Acierto de centros, recuperaciones y rivales superados por 90 min (1 cada uno, núcleo), centros completados y asistencias por 90 min (1), acierto en entradas (1), intercepciones por 90 min y precisión de pase (0,75), pérdidas por oportunidad (1,5) y fuera de posición (1).
  - **DFC\***. Acierto en entradas (2), aéreos defensivos ganados e intercepciones por 90 min (1,5 cada uno, los tres de núcleo), entradas ganadas (0,5) y fallidas (1) por 90 min, recuperaciones por 90 min (0,75), precisión de pase (1), acierto de pase largo (0,5), faltas cometidas por 90 min (0,5), pérdidas por oportunidad (1) y fuera de posición (2).
  - **LAT\***. Acierto en entradas (1,5), centros completados y recuperaciones por 90 min (1 cada uno, los tres de núcleo), entradas fallidas e intercepciones por 90 min (1), acierto de centros (0,75), rivales superados por 90 min (0,5), precisión de pase (1), pérdidas por oportunidad (1,25) y fuera de posición (1,5).
  - **Se quita la prioridad de los puestos de cupo único** (decisión del dueño). Desde la v2.35, con 2+ humanos en una línea, el 9 o el pivote se llenaban primero (+100 al encaje). Era un supuesto de fútbol sin medición, y EA no permite medirlo porque no distingue pivote de interior. Le ganaba al encaje: un jugador con encaje casi igual en los dos puestos iba siempre al pivote. Ahora decide solo el encaje, y los puestos que nadie ocupa los cubre la IA.
- **2026-12-08 (tarea #180).** En Alineación sugerida, si el desempate entre puestos cambia el sentido del encaje inicial por un puntaje inferior a 0,005 en valor absoluto, se conserva el sentido inicial y se limita su aporte a ese mismo valor. Los desempates más claros siguen contando, con los mismos pesos. El caso se verificó en 4-2-3-1 Wide, 4-3-3 Attack y 4-3-3 Defend.
- **2026-12-08.** Cuando el encaje de un jugador es parecido en dos puestos de su línea, Alineación sugerida muestra ambos en su ficha. La elección corresponde al club y a la formación durante la sesión. Al reservar un puesto se recalculan los demás con los cupos libres. Automático recupera el reparto por encaje y los pesos se conservan.
- **2026-12-08.** En Automático, después de repartir los puestos, se conserva el mejor encaje inicial si la diferencia es inferior a 0,25 y todos los candidatos caben en los cupos ya libres. Cuando falta lugar, se conserva el reparto de equipo. Las elecciones manuales y los pesos de los perfiles siguen vigentes.
- **2026-12-09 (tarea #186, 0.83.0, aprobado por el dueño).** El mínimo para entrar a Mejor jugador pasa de **30 % de los partidos del club** a **20 % y al menos 5 partidos** (`BEST_MIN_SHARE`, `BEST_MIN_MATCHES`, `bestMinMatches`). Motivo del dueño: con el 30 %, un jugador nuevo tenía que jugar mucho para aparecer. El dueño eligió 20 % frente a 15 % (que habría igualado la regla de "habitual" de `BEST_PEER_SHARE`), por ser más conservador. Mediciones con los datos del 2026-12-09 (79 + 99 partidos; corte: último partido del 2026-12-09 16:47 UTC):
  - Ningún ranking cambia con 15 %, 20 %, 25 %, 30 %, 40 % ni con mínimos fijos de 10 o 15, en los dos clubes, en todo FC 27 ni por temporada: los habituales están entre el 44 % y el 98 % de los partidos y los ocasionales entre el 1 % y el 8 %.
  - Sin mínimo real (1–3 partidos), en un club entraba alguien con 3 partidos en el 3.er puesto y los puntajes de todos subían 1,4–1,9 (la dispersión se calcula entre los que entran). Con 5 ya queda fuera.
  - Con el 30 %, al inicio de una temporada el mínimo era de 1 a 3 partidos (con los primeros 3 partidos de un club entraba un ocasional en el 2.º puesto).
  - Puntaje con pocos partidos (a cada habitual se le dejaron k de sus partidos al azar, 40 veces): distancia al puntaje con todos ±4,5 con 5 PJ, ±4,2 con 10, ±3,4 con 15, ±3,3 con 20 y ±2,6 con 25 (87 % de las pruebas a ±5 puntos con 15 PJ). Algo optimista para quien tiene pocos partidos en total.
  - Partidos que necesita un nuevo que juega todos desde que llega, con 93 partidos del club en el rango: 28 con el 30 %, 19 con el 20 %.
  - Efecto en el dueño: ninguno con los datos de hoy; al inicio de una temporada el piso oculta los primeros 4 partidos.

- **2026-12-09, Con el balón (0.84.0):** «Creación por toque» usa pases filtrados completados y rivales superados para observar acciones previas a la finalización. Suma ambas acciones y divide por toques aproximados de las actuaciones con ambos contadores. Los puntos del equipo se consultan en «Ver los números» junto al tamaño de los grupos. El peligro incluye goles y asistencias de esos partidos, por lo que la comparación de puntos se presenta como descripción.
- **2026-12-09, Defensa sin balón (0.84.0):** comprobación previa con los filtros iniciales de ambos clubes en el dashboard. Entradas intentadas e intercepciones por 90 min tenían 12 perfiles jugador–posición elegibles (6 delanteros, 5 mediocampistas y 1 defensor). Con al menos tres actuaciones por mitad y referencia por posición, la correlación de rangos de los índices fue 1,00 y 0,70 en un club y 0,10 y 0,10 en el otro, con cinco perfiles por club. Se muestran como perfiles descriptivos. El eje de acierto exige al menos diez intentos del jugador y diez de la referencia.

- **2026-12-09 (0.85.0).** La alineación permite indicar el arquetipo previsto, con el más usado en el filtro como sugerencia. Las afinidades se infieren de los [atributos de los arquetipos publicados por EA](https://www.ea.com/es-mx/games/ea-sports-fc/fc-27/news/pitch-notes-fc27-the-grounds-deep-dive). El aporte se limita a encajes cercanos y se reduce a medida que hay más partidos en la línea. Las cinco formaciones con tres centrales usan carrileros adelantados. Su perfil parte de las actuaciones en defensa y pondera centros, desborde, recuperaciones y cobertura. La cifra de defensas del selector sigue describiendo la línea de atrás. El puesto y el lado exactos siguen siendo inferidos porque EA solo da la línea.

- **2026-12-09 (0.85.0).** En las formaciones que usan volantes de banda, el desempate compara centros completados, acierto en centros y desborde. Cuando los centros completados y rivales superados quedan ambos claramente por debajo de la referencia, la banda se reserva para otro jugador o la IA. El reparto cuenta por separado los cupos interiores y de banda, y permite aprovechar el historial en otra línea. Con datos faltantes o sin referencia, la banda sigue disponible.

- **2026-12-09 (0.85.0).** Cuando el ataque está lleno, se reparten los puestos libres de mediapunta, volante e interior entre los delanteros seleccionados que quedaron sin cupo. Este reparto conserva las asignaciones respaldadas por historial y marca las alternativas con confianza baja. En banda se conserva el requisito de encaje por fuera.

- **2026-12-09 (0.85.0).** Si un Mago queda de pivote, el reparto automático busca un interior o una mediapunta libre de encaje cercano. Se conserva el margen habitual entre puestos y se respetan las elecciones explícitas.

- **2026-12-09 (0.85.0).** Cuando un delantero queda como interior o volante por falta de cupo arriba, el reparto prueba intercambiarlo con un mediapunta. Elige al compañero con menor pérdida de encaje dentro del margen habitual. Se respetan las reservas manuales y la evidencia exigida para jugar por fuera.

- **2026-12-09 (0.85.0).** El arquetipo aporta las posiciones sugeridas que transcribe [Clublytics](https://clublytics.online/guides/best-playstyles-in-pro-clubs-fc-26), a la espera de cotejarlas en el juego. Se usa dentro del margen de encaje cercano y su aporte disminuye con más partidos. Los identificadores inciertos solo se aplican mediante una elección explícita del nombre.

- **2026-12-09 (0.85.0).** Un delantero que todavía queda fuera puede tomar el puesto de un compañero con encaje parecido en otra plaza libre del mediocampo. Así se pueden aprovechar las bandas sin enviar ahí al delantero cuando su historial de centros y desborde indica poco encaje. Se conservan las reservas manuales y los cupos.

- **2026-12-09 (tarea #198).** Novedades recuerda la última versión visible consultada en cada navegador. El despliegue publica un JSON de la última versión con notas para el equipo, a partir del mismo historial. La pestaña visible lo consulta al abrirse, cada cinco minutos y al volver al primer plano. La tarjeta aparece en la esquina inferior con acceso a los cambios y a la recarga. Se puede cerrar por versión durante la visita y recuperar desde Novedades.

- **2026-12-09 (tarea #201).** Los avisos del club usan la temporada abierta confirmada y el primer partido de play-off de esa temporada con estadísticas de jugadores guardadas. La primera visita toma los datos existentes como referencia. El navegador conserva por club los avisos cerrados.

- **2026-12-10 (0.88.0).** El radar del Resumen usa la calificación media, la precisión de pase, el porcentaje de victorias y cuatro recuentos por 90 minutos. Esos cuatro ejes comparten el máximo de cada dato entre los jugadores del club en el periodo filtrado, para poder comparar fichas bajo los mismos filtros. La calificación llega a 10 y los porcentajes a 100 %. Los valores visibles conservan sus unidades. Si falta un dato, su eje lleva un guion y el contorno queda abierto.

- **2026-12-10 (0.88.1).** Una muestra pequeña acerca el índice de calificación a 100 y puede favorecer una rotación con pocos partidos al maximizar el puntaje del grupo. Para repartir las líneas se resta una penalización gradual de hasta 16 puntos por la diferencia de respaldo frente a la línea más jugada de esa persona. Los partidos, el rendimiento y los cupos siguen contando. Se conserva la posibilidad de usar una línea con poco historial cuando los datos o el reparto la favorecen.

- **2026-12-10 (0.88.1).** El arquetipo de campo elegido a mano restringe los puestos compatibles tanto en el reparto como en el selector. Si falta un puesto compatible, la ficha conserva la elección y muestra el motivo. En Automático, el arquetipo conserva su peso de desempate.

- **2026-12-10 (tarea #209).** La tarjeta de Novedades también aparece si la versión ya está aplicada y sus notas siguen pendientes. Cerrar el aviso se recuerda por versión y por navegador; el punto sigue indicando las notas sin leer. El botón de recarga se reserva para una publicación posterior a la versión abierta.

- **2026-12-10 (0.89.0).** El dueño eligió bajar al 15 % el mínimo para entrar a Mejor jugador. Se mantienen el piso de cinco partidos y la Escala A. En la simulación del historial completo (100 y 99 partidos), el corte pasó de 20 a 15 partidos en ambos clubes y los puestos y puntajes coincidieron con los vigentes. Con un piso de cinco partidos, los mínimos del 10 %, 15 % y 20 % produjeron la misma clasificación en los 45 cortes históricos evaluados, de 20 a 60 partidos cada uno. Los cortes se solapan.

### 2026-12-12 · Mejor jugador 0.91.0 (MI-100)

Con actuaciones idénticas, dividirlas entre posiciones podía aumentar la nota por las referencias distintas y los cocientes inversos. Se aprobó combinar partido e historial local, moderar los índices inversos, dar valor neutral a minutos sin pares y retirar el ajuste automático por cambiar de posición. Se conservan pesos, mínimos y ajuste de arquetipo. Las referencias externas hacían depender la nota de partidos de otro club.

En las simulaciones 50/50 con la captura de 219 partidos, la diferencia absoluta media entre actuaciones iguales bajó de 2,402 a 0,429 y de 1,434 a 0,256 puntos. Las mitades pares e impares aún discrepan en el club con tres clasificados. Cada 15 partidos se contrasta la fórmula anterior con la vigente, con atención al cuidado del balón, las posiciones sin pares y la predicción con partidos nuevos.

### 2026-12-12 · 0.92.0 · Lectura de Mejor jugador (#219)

Se conserva la fórmula 0.91.0. La comparación usa aportes efectivos sin redondear. La evolución conjunta recalcula el acumulado hasta cada partido y aplica el mínimo de cada corte. La ventana solo limita los puntos visibles. El cambio reciente toma cinco partidos del club. Los datos de rotación se concentran en Por posición y las asociaciones con ganar en Hallazgos. Pages registra el corte de revisión al publicar para separarlo de las mediciones filtradas en vivo.

## 2026-12-12 · Impacto progresivo en MI-100 (0.95.0, #230)

Cambio aprobado para evitar el salto al llegar a cinco ausencias. Desde la primera aparición bajo los filtros se comparan resultados por igual número de humanos en ventanas móviles de 20 partidos. Cada diferencia se pondera por con × sin / (con + sin). La suma de mínimos ponderados dividida por 20 determina tanto la corrección por muestra como el peso base de Impacto, 10 × mín(1, muestra / 15). Se conserva la fórmula previa para contrastes históricos.

En 219 partidos de dos clubes, los 736 puntajes acumulados reprodujeron la simulación. El cambio absoluto medio aislado por ausencia bajó de 0,205 a 0,050 puntos y el máximo de 2,584 a 0,476. Se conservó el orden final en ambos clubes. Empezar en el último debut de la plantilla dejó 274 puntajes sin Impacto frente a 85 con debut individual (123 con último debut de los clasificados). Se mantiene el debut individual para evitar reiniciar la muestra al incorporar jugadores. La proximidad temporal no controla todas las diferencias de plantilla y nivel. Conviene contrastar con 15 partidos nuevos.

## 2026-12-12 · Compañeros e Impacto (0.96.0, #232)

El dueño aprobó reducir el peso base de Impacto de 10 a 5, manteniendo la ventana de 20 y la progresión hasta 15 equivalentes. Con 219 partidos y 736 puntajes acumulados, en 176 ausencias el cambio medio absoluto aislado pasó de 0,0502 a 0,0258 puntos. El máximo pasó de 0,476 a 0,249. El orden final de ambos clubes se mantuvo. Las ausencias simultáneas dificultan la atribución individual.

Compañeros empieza por defecto en la primera aparición filtrada de cada jugador. Se conserva la comparación histórica opcional. Las etiquetas de muestra y el aviso de ausencias compartidas son ayudas descriptivas, sin garantía estadística.

## 2026-12-12 · Referencias progresivas por posición (0.97.0, #234)

El dueño aprobó que cada compañero habitual aporte al recuento de personas según sus partidos efectivos con datos válidos en la posición, hasta 1 al llegar a 10. El promedio observado, los minutos propios desde el primer partido, la elegibilidad, Impacto y los pesos se conservan. La comparación histórica con 0.90.0 conserva el recuento entero.

En 18 pruebas de reclasificación de 1 a 3 actuaciones, el cambio absoluto medio del compañero más afectado bajó de 0,664 a 0,479 puntos. El del propio jugador subió de 0,245 a 0,268. La validación acumulada de 219 partidos de dos clubes reprodujo los 736 puntajes simulados. Frente a 0.96.0 cambiaron 38 posiciones individuales y cinco líderes de cortes históricos, sin alterar los órdenes finales. La menor sensibilidad de los compañeros en estas pruebas no garantiza una mejora en todas las plantillas.

## 2026-12-14 · Porcentajes sin intentos (0.98.0, #236)

Corrección de un error, aprobada por el dueño. Se detectó en una revisión independiente de Codex y se confirmó en el código. En `roleIndex`, una actuación con denominador 0 en un dato de porcentaje contaba como partido y persona de referencia, lo que subía `peerTrust`, y además sumaba minutos del jugador al reparto entre posiciones. Desde ahora no cuenta en ninguno de los dos lados. La posición sigue constando con compañeros aunque ninguno haya tenido intentos, y el modo histórico (0.90.0) no cambia.

Simulación con la captura pública del 2026-12-14 (238 partidos de dos clubes): ningún puesto cambió y ningún total se movió más de 0,2. Solo cambiaron "Conversión de tiros" y "% de entradas ganadas". La fiabilidad par/impar siguió igual. Se corrige por ser un error, no por su efecto (regla de evidencia, §3).

Contexto: el dueño pidió revisar si la fórmula comprime su distancia con los demás. La medición mostró que el factor principal es la calificación de EA, que no lo separa del 2.º. También se encontró que el cociente de `roleIndex` deja que los datos de cantidad muevan el índice mucho más que los porcentajes. El tope de volumen que se simuló para eso queda como pista (ver la entrada siguiente).

## 2026-12-14 · Tope de volumen y variante de escala: seguimiento (consenso Claude–Codex, #238)

**Pregunta.** El dueño pidió revisar si la fórmula comprime su distancia con los demás. Se encontró que el cociente de `roleIndex` deja que los datos de cantidad muevan el índice mucho más que los porcentajes. Por ejemplo, la precisión de pase del dueño (la mejor del club) da índice 105, y los pases filtrados* del 2.º dan 208. Para corregirlo se midieron varias variantes con la captura pública del 2026-12-14 (Club A: 136 partidos; Club B: 103). Ninguna se adopta.

**Variantes medidas (puntajes de hoy, historial completo).**
- Tope fijo ⅔–1,5 en los datos `p90` de Ataque y Pase. La ventaja del dueño en el Club A pasó de 3,0 a 4,4, y en el Club B quedó a 0,3 del líder (antes, a 1,9). Casi todo venía de "Pases filtrados por 90 min*"; el tope en Tiros y en G+A por 90 lo perjudicaba.
- Tope por dispersión (MAD por dato, `h = max(log 1,25; 2,5 × 1,4826 × MAD)`), registrado aquí antes como ensayo. Hizo 5 recortes en 4 datos y ningún total cambió más de 0,2. Además da más margen a los datos más dispersos, así que deja sin tope justo "Pases filtrados*", el dato que motivó el ensayo. **El ensayo se retira.**
- Igualar la escala de cada dato (detalle abajo). La ventaja del dueño en el Club A pasó de 3,5 a 6,7, y en el Club B pasó a ser el líder. El movimiento diario del Club A subió de 0,56 a 0,73.
- Filtrados de 15 a 10, y "Pases fallados por 90 min" (menos es mejor, peso 5). Cambios menores de 0,6.

**Prueba hacia atrás.** Cortes cada 15 partidos desde el 45 (Club A: 6 bloques; Club B: 3). En cada corte, las escalas, la fiabilidad, el puntaje y lo esperado por nivel del rival se calcularon solo con el pasado. Se midió Pearson por actuación (45+ min, partidos completos) contra la calificación y los puntos ajustados de los 15 partidos siguientes, con remuestreo emparejado por partido. La variante de escala predijo puntos peor en el Club A (−0,015 ± 0,008, t −2,0, 0 de 6 bloques a favor) y en el Club B (−0,024 ± 0,016), y calificación peor en los dos (t −0,8). Bajar los filtrados también predijo puntos peor en el Club A (t −1,9, 0/6). Agregar los fallados no mejoró nada. Los t son orientativos: hay de 2 a 5 personas por bloque, los cortes comparten historial y los compañeros comparten los puntos.

**Fiabilidad por dato** (mitades impar/par, log-cociente por persona × posición × club). Pases filtrados* 0,98 · Tiros/90 0,98 · G+A/90 0,88 · Precisión de pase 0,84 · Conversión de tiros 0,16 · % de tiros a puerta* −0,02. Los filtrados son un rasgo estable, no ruido.

**Decisión.**
1. Se mantiene la fórmula de la 0.98.0.
2. La variante de escala pasa a **seguimiento prospectivo** en las próximas revisiones de `revision-formula` (punto 3). Sus constantes quedan congeladas desde hoy:
   - Para cada dato (`ratio` y `p90`, `x = log r` con r recortado a [0,25; 2,5]), `s_d = max(log 1,10; 1,4826 × MAD(x))`. Cuenta cada unidad persona × posición × club con 450+ minutos efectivos y referencia positiva. Hacen falta 6 unidades, 4 personas y 2 unidades por club.
   - `S` es la mediana de los `s_d`, y `u = S × clamp(x / s_d; −3; 3)`.
   - Si `|u| ≤ |x|`, se usa `u`. Si no, se avanza hacia `u` en proporción a `R = 2ρ/(1+ρ)`, con `|u|` limitado a 1,5 × |x|. ρ es la correlación impar/par por dato, con 225 min por mitad, 8 pares y 2 por club. Si ρ ≤ 0, no es finita o falta cobertura, R = 0 (no hay aumento).
   - Se aplica antes de `peerTrust`.
3. Cada club tiene dos bloques propios: sus 15 partidos siguientes a este registro y los 15 posteriores, sin solaparse. Cada bloque se evalúa en la tarea de revisión de ese club, con los puntajes fijados antes del bloque. La decisión espera a que los dos clubes completen sus dos bloques. La calificación se compara **por persona**, y los puntos ajustados por rival se predicen **una vez por partido** a partir de la alineación y los puntajes previos. La variante se descarta si la mejora no se repite en los dos bloques de cada club. Si se repite, se aplica la regla de evidencia (§3) y otro integrante la revisa con los nombres ocultos antes de proponerla al dueño, porque lo favorece.
4. **Pistas de pase** en la revisión habitual, con efecto fijo por persona × club × posición, nivel del rival y humanos propios:
   - "Pases fallados/90" frente a puntos: −0,037 ± 0,019 (t −2,0), pero cambia de signo en la 2.ª mitad del Club B (+0,088).
   - "Pases filtrados/90": +0,022 ± 0,023 (t 0,9), positivo en las 4 mitades.
   - En la causalidad inversa no se encontró un indicio fuerte: los fallados frente a los goles en contra dan t −0,6. No se puede descartar del todo sin el marcador minuto a minuto.

**Lectura.** La ventaja del dueño en el Club A (3,5 en el historial; unos 11 en la temporada 3) es la que respaldan los datos. La calificación de EA, el criterio de más peso, casi no lo separa del 2.º.

## 2026-12-14 · Resultados según posición, alineación y aporte (0.99.0, #240)

El consenso de alcance de la tarea incorpora tres lecturas en las vistas existentes. Alineación sugerida muestra los partidos con los humanos ubicados y sus posiciones, con parejas como referencia cuando la alineación exacta tiene poca muestra. Compañeros permite agrupar con o sin posiciones y ver los puntos frente a lo esperado. El detalle del jugador compara los resultados según goles, asistencias y calificación frente a su media, en total y por arquetipo. Se conservan los pesos y el reparto de la Alineación y la fórmula de Mejor jugador.

La referencia se calcula una sola vez sobre la línea de tiempo filtrada del club y usa el nivel del rival. Ajustar también por cantidad de humanos reduciría las muestras al cruzar grupos y posiciones. Para esta versión se acordó mostrar asociaciones descriptivas con sus partidos y el error típico, y atenuar las muestras pequeñas. Se omitió «diferencia clara» porque, al revisar muchas comparaciones, una diferencia puede destacar por azar. El error típico describe la precisión de cada resumen y por sí solo no permite atribuirle una causa.

En la misma versión, el dueño confirmó en el juego que el arquetipo 9 es Creador (`how: 'game'`). Como el 7 y el 9 eran los únicos que podían estar cruzados, el 7 queda como Reciclador por descarte (`how: 'elimination'`). Ya no quedan arquetipos sin confirmar, y "Reciclador" y "Creador" dejan de mostrar el "?". Como consecuencia, la Alineación sugerida los usa en el arquetipo automático igual que a los demás (antes los dejaba fuera por no estar confirmados). Es el efecto esperado de la confirmación, no un cambio de pesos.

En las tres vistas nuevas, lo esperado se acota a 0–3 puntos, porque la recta por nivel del rival puede salirse de ese rango con rivales extremos. El acotamiento solo afecta lo que se muestra: la ubicación de la Alineación sigue usando el cálculo anterior.

## 2026-12-14 · Su aporte por posición (0.100.0, #243)

A pedido del dueño, "Su aporte" también se divide por posición, con los mismos cortes que por arquetipo: marca, asiste y supera su media de calificación. Cada partido cuenta en la posición de la cuenta con más minutos. La media de calificación sigue siendo la de todos sus partidos del filtro, para que los cortes de cada posición sean comparables entre sí. Responde una pregunta que "Con él ahí" no cubre: si el equipo depende de lo que la persona hace en una posición, no solo de que juegue ahí. Es una versión MENOR porque cambia qué datos se muestran.

En la misma versión, a pedido del dueño, vuelve a "Resultados por grupo de compañeros" la columna "Nivel medio del rival", que se había reemplazado en la 0.99.0. La columna ajustada ya descuenta el nivel del rival, pero oculta contra quién jugó cada grupo, y ese dato ayuda a leerla. El texto común de las tres vistas explica con ejemplos qué es "Frente a lo esperado": los puntos por partido menos los que el club suele sacar contra rivales de ese nivel.

## 2026-12-14 · Navegación dentro de las vistas (0.101.0)

En escritorio, aumentar el ancho de 1920 a 2560 px no acortaba Por posición ni Hallazgos. Separamos los análisis con botones que conservan la sección durante la navegación y los cambios de filtro. Partidos prioriza el historial. El resumen del club se abre a demanda y los avisos quedan visibles. Cara a cara agrupa las métricas sin cambiar su puntuación. El historial individual empieza con 20 filas y permite verlas todas.

## 2026-12-14 · Menú lateral en el celular (0.101.1, #248)

Hasta 700 px, la barra fija muestra la vista actual y abre las nueve opciones en un diálogo lateral. Así se evita tener dos filas de navegación horizontal. Los botones de escritorio se reutilizan en el diálogo para conservar nombres, orden y selección al girar la pantalla.

## 2026-12-14 · Menú lateral adaptable y barra inferior (0.102.0, #250)

El dueño eligió la navegación después de comparar ocho prototipos para escritorio y seis para el celular.

- **Escritorio.** Menú lateral abierto (232 px) en ventanas anchas y de iconos (52 px) en las demás. El menú de iconos se abre encima del contenido, así las tablas no se mueven. Abierto siempre le quitaba ancho a las tablas en portátiles (de 1240 a 1134 px a 1366 px de ventana), y de iconos siempre escondía los nombres cuando sobra espacio. El cambio ocurre a 1488 px: 232 del menú, 1240 del contenido y 16 de la barra de desplazamiento.
- **Celular (hasta 700 px).** Barra inferior con Ranking, Mejor jugador, Partidos y Más. Reemplaza el menú de la 0.101.1, que pedía dos toques para cualquier vista. Se descartó una fila de accesos arriba porque, con los controles nuevos, la cabecera necesitaba dos filas. Los tres accesos directos son una propuesta de diseño: no hay datos de uso.
- **Cabecera.** Filtros, avisos y datos del club pasan a paneles. Los filtros se aplican al cambiarlos, como antes, y el botón cuenta los activos para que no pasen inadvertidos. Los avisos se pueden marcar como leídos por club y vuelven a contar si cambia su texto.
- **Descartado.** Pestañas superiores, menú plegado manual, selector compacto, grupos, cuadrícula y personalización por usuario.

## 2026-12-14 · Zonas reservadas del teléfono (0.102.1, #252)

La página usa `viewport-fit=cover` y suma a la barra inferior y al menú el espacio que informa cada teléfono (`env(safe-area-inset-*)`). Si informa cero, las medidas no cambian. Se probó con la franja simulada en Chromium y los recorridos táctiles en WebKit; falta verlo en un iPhone real con la app instalada. La tarjeta de Novedades queda encima de la barra.

## 2026-12-14 · División y forma en la cabecera (0.102.2, #254)

A pedido del dueño, parte del panel del club vuelve a estar a la vista en escritorio: la división y los últimos 5 resultados, que son lo que más cambia y se lee de un vistazo. El nivel y la temporada siguen en el panel porque necesitan contexto. Van junto al nombre del club, lejos de Filtros, porque no cambian con ellos. Cuando se ven en la cabecera no se repiten en el panel. La guía y Novedades pasan al pie del menú lateral. En el celular la cabecera ya está llena y otra fila les quitaría espacio a las tablas, así que todo sigue en el panel. No hay datos de uso que respalden qué consulta más el equipo.

## 2026-12-15 · Botones para ocultar gráficas (0.102.3, #258)

Se acordó mantener el botón individual cuando la gráfica comparte tarjeta con una tabla. En una tarjeta de gráfica completa, ocultarla dejaba la tarjeta vacía y ya se puede cambiar de sección. Esas tarjetas vuelven a mostrar sus gráficas aunque antes se hubieran ocultado individualmente. El interruptor «Gráficas» de «Filtros» sigue controlando todas a la vez.

## 2026-12-15 · Ranking por posición y arquetipo (0.103.0)

A pedido del dueño, Ranking se filtra por posición y por arquetipo, y los dos filtros se pueden combinar. El filtro elige partidos, no jugadores: con «Delantero» solo cuenta lo que cada uno hizo en los partidos que jugó de delantero. La presencia sigue siendo sobre todos los partidos del club. Vale para la tabla, el podio, «Dispersión» y «Mapa de calor»; las demás vistas y el detalle del jugador no cambian, y el filtro no se guarda al recargar.

Se calcula en el navegador (`personStats`) con las filas por partido que el dashboard ya descargaba, más tres columnas. Así no hizo falta una migración ni otra consulta por cada filtro. El costo es tener la misma cuenta en dos sitios, la función SQL `person_stats` y `calc.js`.

## 2026-12-15 · Mejor jugador (0.104.0, #274)

La escala de las notas se amplía × 1,5 para que las diferencias se lean mejor. El pase de sus compañeros ajusta la calificación propia dentro del puntaje, en ambos sentidos y en cualquiera de las cuatro posiciones con suficiente muestra. Se usa la suma de pases completados dividida por la suma de intentados de los demás humanos que jugaron. Se conservan los pesos de Ataque y Pase de 0.103.3 y la calificación original de EA.

Mediciones al 2026-12-15. El orden de la temporada se mantuvo en ambos clubes.

| Medida | Club A (153 partidos) | Club B (110 partidos) |
|---|---:|---:|
| Notas en el tope | 0/45 | 0/27 |
| Movimiento diario | 0,499 → 0,746 | 0,374 → 0,562 |
| Correlación con la calificación siguiente | 0,224 → 0,224 ± 0,001 | 0,190 → 0,190 ± 0,001 |
| Correlación con los puntos siguientes | 0,023 → 0,023 ± 0,001 | 0,010 → 0,011 ± 0,001 |

Se midieron 14 datos de pase de los compañeros frente a la calificación del delantero. Los que más la acompañan son filtrados/90* (+0,35 ± 0,09), acierto hacia adelante* (+0,24 ± 0,07) y completados/90 (+0,19 ± 0,08). La precisión da +0,17 ± 0,07. En medios todos quedan cerca de cero (precisión +0,06 ± 0,05).

Se eligió la precisión porque es oficial y se calcula solo con los pases de los demás. Los filtrados* quedan como primera candidata para otra revisión porque surgieron de comparar 14 datos en la misma muestra y el desmarque propio puede facilitar que lleguen. Los balones recibidos (estimados)* quedan fuera de la fórmula porque también dependen del propio jugador. La precisión no distingue a quién iba dirigido el pase.

Se descartó ajustar las asistencias según la conversión de los compañeros. Esa conversión incluye el gol asistido. En medios, el cambio fue +0,36 ± 0,05 con todos los goles y −0,11 ± 0,06 al excluir los que asistió el jugador.

La revisión compara 0.103.3, solo escala, solo el ajuste por el pase de sus compañeros y los dos ajustes juntos sobre los mismos partidos. Para el pase de sus compañeros se comparan la precisión oficial, la precisión más filtrados/90* y la precisión más balones recibidos (estimados)*. Se cuenta cuántas posiciones se activan por variante. A los 30 partidos nuevos por club solo se juzgan daños claros. Lo demás se acumula. Se revierte un componente si la caída media de una posición se repite en los dos bloques de 15 o si el error de predicción aumenta con |t| ≥ 2 en cada club.

Candidatas fijadas el 2026-12-15. Dar peso 25 a los filtrados* dentro de Pase. Dar peso 20 a la conversión y 10 a los tiros, con conversión calculada como (goles + 20 × referencia) ÷ (tiros + 20). Dar peso base 15 a Pase. Usar una referencia por arquetipo.

- **2026-12-16 (aprobado por el dueño).** En Alineación sugerida, el menú Puesto aparece en todas las fichas, también con el arquetipo en Automático. Antes salía solo con dos puestos de encaje parecido o al elegir un arquetipo a mano, aunque fuera el mismo de Automático. Una elección se aplica si todos los que Automático ubica conservan un lugar y si respeta las elecciones anteriores. Si no, se descarta con un aviso. El encaje parecido se destaca junto al menú. El reparto automático, los pesos y el margen de 0,25 se conservan.
- **2026-12-16 (aprobado por el dueño).** En Alineación sugerida, «Motivos por jugador» abre con todas las fichas, porque ahora contienen el menú Puesto y sus avisos. Hasta 760 px de ancho, donde la cancha y las fichas van en una columna, abre con una para no alargar la página, y el menú marca a quienes tienen un aviso. En esa columna el orden es cancha, fichas y resultados, porque las fichas explican la cancha y permiten cambiarla. La elección en el menú se guarda por club en el navegador.
- **2026-12-16 (aprobado por el dueño).** En Alineación sugerida, cuando alguien tiene pocos partidos en una línea de campo, la parte de la calificación que falta por conocer se completa con su nivel en las otras líneas de campo, no con el promedio de los demás. Antes, 4 partidos con índice 80 restaban menos (3,6 puntos) que 46 con índice 87 (6,2), y un reparto casi empatado (0,09 puntos) dejaba arriba a quien tenía 4 partidos ahí y en el medio a quien tenía 91 arriba. Se simularon los grupos de dos o más habituales en las 29 formaciones y los dos clubes: cambian 12 de 870 repartos, todos de ese tipo, y ese caso desaparece. Subir el descuento por experiencia de 16 a 24 daba el mismo resultado, pero sin corregir la causa. Que el nivel en una línea anticipe el de otra es un supuesto por comprobar. La fórmula de Mejor jugador no cambia.
- **2026-12-16 (aprobado por el dueño).** El menú Formación de Alineación sugerida señala las que mejor encajan con quienes juegan: las que quedan a menos de un error típico de la mejor, sin ordenarlas. Si son más de un tercio del catálogo, no señala ninguna. No cambia la formación elegida ni dice cuál gana más. Medición previa con los dos clubes: con los habituales, la diferencia entre la mejor y la peor formación fue de 16,9 puntos (error ±3,4) en uno y de 1,2 (±5,8) en el otro. Hacia adelante, con 184 partidos, la cercanía al reparto sugerido no se asoció con los puntos sobre lo esperado (r = −0,08 ± 0,07). EA no da la formación usada, así que no se puede comprobar cuál da mejores resultados.
- **2026-12-17 (aprobado por el dueño, 0.106.0, #288).** La fuerza del rival se mide por la diferencia entre su nivel y el nuestro en cada partido, no por su nivel solo. Se aplica en Mejor jugador, Comparar y las demás vistas y análisis que separan o ajustan por rival. La idea es del dueño: nuestro nivel cambia en la temporada y un mismo rival puede pasar de superior a inferior.
  - **Medición** con 256 partidos sin abandono de los dos clubes y el nivel propio de la foto diaria anterior, error agrupado por día. Con el mismo rival, +100 de nivel propio va con +0,71 ± 0,16 de diferencia de goles y +0,40 ± 0,10 puntos; con las semanas como control baja a +0,44 ± 0,25 y +0,21 ± 0,15. Predicción hacia adelante, cambio del error cuadrático en diferencia de goles: −0,38 ± 0,37 (Club A) y −0,32 ± 0,22 (Club B). En puntos: −0,16 ± 0,14 y −0,02 ± 0,08.
  - **Regla de evidencia.** No la cumple: falta repetirse en otra revisión y con partidos nuevos, y parte del efecto puede ser la mejora del equipo con el tiempo. El dueño la aprobó sabiéndolo, con la condición de medirla en cada revisión periódica (criterio para mantenerla o revertirla en `tools/evaluate-formula/README.md`).
  - **Simulación.** Cambios de −1,9 a +1,7 puntos en el Club A, donde se intercambian los puestos 2 y 3, y de −1,0 a +0,8 en el Club B, con el mismo orden. El líder no cambia en ninguno. Favorece un poco al dueño en los dos (+0,3 y +0,8), y se le informó.
  - **Cálculo.** ((nivel medio de los rivales + diferencia) ÷ (nivel medio + diferencia media)) ^ 0,5, entre ×0,85 y ×1,15. Conserva el exponente y el tope. Sin nuestro nivel, usa el del rival solo.
  - **Grupos.** Superior o inferior a más de 75 puntos; parejo hasta 75. Con dos grupos, un rival 5 puntos por encima contaba como fuerte.
  - **Datos.** La migración 040 agrega `matches.club_skill_rating`. Los partidos anteriores no se rellenan: el dashboard usa la última foto diaria previa y lo señala con «≈».
  - **Criterio aceptado.** Si el club mejora, ganarle al mismo rival pasa a valer menos para todos.
- **2026-12-17 (aprobado por el dueño, 0.107.0, #290).** Impacto compara los puntos obtenidos menos los esperados según la diferencia de nivel con el rival, en vez de multiplicarlos por el factor de dificultad. Es la misma expectativa de «Frente a lo esperado» (`expectedPoints`).
  - **Motivo.** El factor casi no corregía. Puntos por partido contra rivales superiores, parejos e inferiores: 0,70 / 1,44 / 2,36 reales y 0,73 / 1,43 / 2,26 ajustados en el Club A; 0,38 / 1,41 / 2,46 y 0,40 / 1,40 / 2,34 en el Club B. Además, una derrota valía 0 contra cualquiera.
  - **Simulación.** Los totales cambian entre −0,2 y +0,3 puntos y nadie cambia de puesto. Al dueño lo perjudica un poco en los dos clubes (−0,1 y −0,2), y se le informó. La fiabilidad, el movimiento diario y la predicción quedan casi iguales: se aprobó por principio.
  - **Descartado.** Separar por grupos de rival: sumado a los humanos y a las ventanas de 20 partidos dejaría muy pocos partidos comparables.
  - **Límite conocido.** El índice es inestable para quien casi nunca falta. Su peso ya baja con la muestra comparable.
- **2026-12-17 (pedido por el dueño, 0.107.1, #292).** La revisión periódica compara un reparto de ataque y defensa de 18/12 para los arquetipos ofensivos y 12/18 para los defensivos con el vigente de 20/10 y 10/20. Es una candidata: la fórmula y los puntajes no cambian.
  - **Motivo.** El 2 a 1 es un criterio de fútbol que no salió de una medición. Cada dato ya se compara con los demás de la misma posición, así que el arquetipo añade un segundo ajuste.
  - **Simulación inicial** con 178 partidos del Club A y 114 del Club B: los totales cambian entre −0,4 y +0,6 puntos y nadie cambia de puesto. Tampoco cambian los puestos con 15/15 ni con 22/8. Al dueño le cambia +0,1 en el Club A y −0,1 en el Club B.
  - **Cuándo se propone.** Solo si cumple la regla de evidencia de `tools/evaluate-formula/README.md`.

## 2026-12-21 · Huella contenido-v2 (0.107.2, #295)

El dueño aprobó excluir el nombre de usuario de la huella de contenido y conservar los IDs de cuenta. El respaldo del 13 de diciembre reproduce la v1 publicada del partido 246666161570485 y demuestra que la diferencia fue un nombre de usuario. El partido 246798352190300 ya traía otro contenido en ese respaldo y queda como discrepancia no resuelta. La migración 041 entrega las cuatro huellas de la misma captura. La transición conserva las líneas publicadas, exige comprobar la v1 o una excepción registrada y mantiene visibles las discrepancias históricas. [Método y procedimiento](fingerprints.md)

- **2026-12-21 (aprobado por el dueño, 0.108.0, #296).** «Tus clubes» conserva abierto el panel al cambiar de selección. El resumen muestra el balance de liga según EA, el cambio semanal del nivel y los tres partidos más recientes. La diferencia de nivel usa la captura más reciente que alcance siete días de antigüedad y, si no es exactamente la de ese día, indica su fecha. Avisos muestra la comparación de registros con EA.
- **2026-12-21 (aprobado por el dueño, 0.108.1, #298).** La cabecera, el contenido y el pie se centran en el espacio que deja libre el menú lateral. Desde la 0.102.0 se centraban en la ventana completa con un margen derecho que compensaba el menú; a 1918 px quedaban unos 124 px a la izquierda y 354 px a la derecha.
- **2026-12-21 (aprobado por el dueño, 0.108.2, #302).** El ancho máximo de la cabecera, el contenido y el pie sube de 1240 a 1440 px. Medido a 1920 px con datos reales de un club: Ranking pasa de 10 a 12 columnas visibles de 36, y Compañeros y Partidos dejan de necesitar desplazamiento horizontal. Se descartó 1600 px porque estira demasiado las barras de Cara a cara y Mejor jugador.

## 2026-12-21 · Huellas por páginas (0.108.3, #300)

La primera ejecución de Huellas con la 041 falló por el límite de 3 s de la clave pública al coincidir con el colector. **Medido en producción con 307 partidos:** la consulta completa tarda unos 1,3 s (unos 4 ms por partido) y una página de 100, 0,23 s. Con unos 95 partidos nuevos por semana, la consulta completa superaría el límite sola en cerca de un mes. El dueño aprobó corregirlo. Se eligió pedir páginas en vez de acelerar la función, porque acelerarla solo aplazaba el problema. **Lección:** medir con el volumen real, y no solo con los datos de prueba, toda consulta pública que recorra todos los partidos.

## 2026-12-21 · Espacio en monitores 1440p (0.108.4, #305)

Pedido por el dueño. En monitores grandes, el ancho máximo conserva la proporción que tiene en 1080p: 85 % del espacio junto al menú, entre 1440 y 2000 px. A 2560 px son 1979 px (antes, 1440: el 62 %). Desde 2200 px de ventana, Cara a cara, los motivos de Alineación sugerida y las filas de Hallazgos pasan a dos columnas, y las barras de Mejor jugador tienen un largo máximo. Solo ensanchar estiraba las barras y dejaba media tarjeta vacía en los textos. Hasta 1920 px no cambia nada.
- **2026-12-21 (aprobado por el dueño, 0.109.0, #307).** Mejor jugador indica cuántos partidos le faltan a cada jugador según EA y enlaza a los posibles partidos sin guardar. Se descartó incluirlos en la fórmula: hay totales de partidos, goles, asistencias y MVP, pero no la posición, el arquetipo, los minutos ni los humanos en cancha de cada partido. Los puntajes no cambian.
- **2026-12-21 (aprobado por el dueño, 0.109.1, #309).** Todo reinicio de temporada exige tres capturas y una hora, también cuando el contador cuadra con los partidos propios. La auditoría encontró que un solo contador en 0 abría una temporada: 0 cuadra con cualquier lista de partidos. Se retiró la detección anterior a la 035, que aceptaba lo mismo si `schema_features()` fallaba. Costo aceptado: un reinicio real se confirma al menos una hora después. La fecha de inicio no cambia por esa espera.

## 2026-12-21 · Consultas que solo calculan lo que usan (0.109.9, #324)

En 24 horas se cancelaron 7 consultas por el límite de 3 s, todas en tres minutos con mucho tráfico. **Medido en producción:** agrupar los partidos de un club a través de `filtered_player_matches` tardaba 45 ms y, con la consulta expandida, 3 ms. La función fijaba `search_path` y eso impide expandirla. La migración 043 quita ese ajuste y nombra las columnas en `person_stats` y `relative_stats_detail`, que guardan su lectura completa. En una base de prueba los resultados son idénticos con distintos filtros. Se descartó subir el límite de 3 s: taparía la causa.

## 2026-12-21 · Compartir solo una parte (0.110.0, #327)

Pedido por el dueño: las imágenes de Compartir traían demasiado contenido o cosas innecesarias. **Medido en producción a 375 px:** Partidos salía con 20 partidos (2820 px de alto) y el detalle del que se abría ocupaba 427. Mejor jugador con un jugador abierto llegaba a 4119, y el detalle del jugador no tenía botón. Se agregó un botón por parte (partido, jugador de Mejor jugador, ficha y bloques del detalle) y las imágenes omiten controles, instrucciones y desplegables cerrados. Los filtros y las opciones elegidas se conservan para que la imagen no engañe fuera de la página. Se descartó el recorte libre: es incómodo en el celular y corta filas. Queda para otra entrega elegir partes en la vista previa y acortar tablas. El dueño decidió avanzar sin la revisión de Codex, que no tenía cuota.

## 2026-12-21 · Alineación en su pestaña y recuperaciones por zona (0.111.0, #332)

Aprobado por el dueño. Alineación sale de «Por posición», que queda con Rendimiento, Con balón, Sin balón y Rotación. Los resultados de cada línea pasan a «Todos los datos», las parejas se limitan a tres y las columnas de otro arquetipo en Rotación solo aparecen si alguien lo usó en 5 partidos o más.

La migración 044 separa las recuperaciones* por zona: 108 defensiva, 109 media y 110 de ataque. El significado viene de la comunidad. **Medido:** por 90 min, los defensores rivales hacen 0,61 y 1,22 en la zona defensiva (uno por club) y 0 en la de ataque; los delanteros, entre 0,18 y 0,34 en la defensiva y entre 0,56 y 0,76 en la media. El índice por zona exige que la referencia haga al menos 5 recuperaciones en los minutos del jugador, porque son pocas por partido. La fórmula de Mejor jugador no cambia.

## 2026-12-21 · Recuperaciones por zona: pista, la fórmula no cambia (#339)

Decisión del dueño. Se midió separar `possession_won_exp` en zona defensiva (108), media (109) y de ataque (110) para Mejor jugador. Captura de 307 partidos; corte: último partido del 2026-12-21 22:08 UTC.

- **Señal.** 252 partidos completos, 161 de un club y 91 del otro. Efecto por desviación estándar, con controles por diferencia de nivel, humanos de los dos equipos y pases rivales, y error agrupado por partido. Goles recibidos: zona defensiva −0,31 ± 0,10 (t −3,2), media −0,03 ± 0,09, ataque +0,05 ± 0,09. La defensiva por club: −0,24 ± 0,13 y −0,42 ± 0,16, negativa en las cuatro mitades.
- **Regla de evidencia.** Cumple «dos clubes» y «mecanismo». No cumple «se repite», porque es la primera medición. Tampoco se descarta la explicación al revés: se recupera más atrás en las victorias, la relación no aparece en los humanos rivales (r +0,06 frente a −0,18 en los nuestros) y la tasa previa de la alineación no anticipa los goles recibidos (+0,25 ± 0,29).
- **Simulación.** Zona defensiva (peso 10) en vez del total (peso 10): de −0,5 a +1,2 puntos, sin cambios de puesto. Al dueño lo favorece un poco (+0,4 y +0,1). Hacia adelante no mejora con claridad la predicción de puntos ni de goles recibidos.
- **Próxima revisión.** Medir solo esa variante, fijada desde hoy, con partidos nuevos de los dos clubes.
- **Límite.** Codex no lo contrastó por falta de cuota.

## 2026-12-21 · Lectura más rápida de los rivales (0.111.4, #338)

Aprobado por el dueño. `v_opponent_player_stats` se canceló varias veces por el límite de 3 s con la base ocupada. **Medido en producción** (193 partidos, mediana de 5): 160 ms antes y 59 ms con los contadores convertidos una sola vez a `jsonb`. Las 1032 actuaciones de los dos clubes dan la misma huella con la vista anterior y la nueva. La migración 045 no cambia columnas ni valores. Se descartó guardar una tabla aparte: habría que mantenerla al día en cada captura para ganar poco más.

## 2026-12-21 · Elegir partes y acortar tablas al compartir (0.112.0, #334)

Segunda entrega de #327, aprobada por el dueño. Las tarjetas con varias partes, y las tablas con muchas filas o columnas, abren la vista previa también en PC. Las demás siguen con descarga directa. **Empieza con la parte principal,** 5 partidos y 8 columnas, porque el problema era el exceso de contenido. **Medido con datos reales a 375 px** (alto en puntos de pantalla): Alineación pasa de unos 2600 a 900, y Partidos de unos 2800 (con la lista de 20 y la gráfica) a menos de 1200. En PC, el Ranking pasa de más de 4000 de ancho a unos 1400. La imagen avisa cuando la tabla sale recortada, y la columna que la ordena no se puede quitar, para que el orden se entienda. La selección no se recuerda entre una imagen y otra. Las partes se declaran en la página con `data-share-part`, `data-share-rows` y `data-share-cols`. Sin revisión de Codex: seguía sin cuota.

## 2026-12-21 · Cancha con las zonas de recuperación (0.113.0, #343)

Diseño aprobado por el dueño. En el detalle del jugador, una cancha por posición reemplaza la tabla «Dónde recupera el balón*». Se descartó un mapa de calor: EA solo da tres conteos por partido, sin coordenadas ni lado, y una mancha sugeriría lugares que nadie midió. El color va por cantidad por 90 min, con el máximo del jugador entre todas sus posiciones. La referencia son los demás de esa posición, compañeros y rivales, igual que en la vista normal de Sin balón, para que las dos secciones den la misma lectura (decisión del dueño; el primer diseño usaba solo rivales). En Partidos se muestra el conteo por zona, sin índice.

## 2026-12-21 · Datos y textos claros (0.113.1, #347)

Primer lote de la auditoría, aprobado por el usuario para integrarse con la CI en verde. La revisión de partidos nuevos guarda una referencia por club y solo mira partidos con estadísticas. «Nosotros contra los rivales» empareja los partidos dato por dato. «Foto» pasa a ser «registro» en los textos de nivel. La fórmula no cambia. Sin contrastar con Codex.

## 2026-12-21 · Celular, controles y accesibilidad (0.114.0, #350)

Segundo lote de la auditoría, aprobado por el usuario para integrarse con la CI en verde. Los campos tienen un borde con contraste de al menos 3:1 y el quinto color claro sube a ese mínimo. Desde el sexto jugador se mantiene el gris (regla del usuario) y en la evolución del puntaje se distinguen por el trazo. Con las gráficas ocultas se conserva la tabla semanal de Club. La fórmula no cambia. Sin contrastar con Codex.

## 2026-12-21 · Plan de equipo en la alineación (0.115.0, #351)

Pedido por el dueño, que revisó varios prototipos. Decisiones suyas: es una sugerencia según la formación, la alineación y los datos del equipo; no separa por tipo de rival, porque su nivel no se conoce antes de jugar; el interruptor viene apagado; y los nombres de las instalaciones quedan en inglés hasta confirmar los oficiales. Solo la formación mueve la altura. Se quitó el ajuste por recuperaciones arriba porque no había evidencia de que ayudara. **Sin verificar:** el catálogo y los costos (Pro Clubs HQ, casi todo de FC 26), si hay un máximo de instalaciones activas y si el plan mejora los resultados. EA no informa la táctica ni las instalaciones, así que no se puede medir con los datos guardados. Codex no lo contrastó por falta de cuota.

## 2026-12-21 · Velocidad de Mejor jugador y limpieza (0.115.1, #354)

Cuarto lote de la auditoría, aprobado por el usuario para integrarse con la CI en verde. Las pruebas del orden y la evolución de un jugador ceden el hilo cuando un tramo pasa de 24 ms, y los valores en evaluación se calculan después de pintar el ranking. La semilla y los resultados son los mismos. Los comentarios de `dashboard/` ya no dicen quién pidió cada cambio ni en qué versión: eso vive aquí. El código se comparó sin comentarios y es idéntico. Quedan para otro PR los nombres en español de los programas de huellas y auditoría. Sin contrastar con Codex.

## 2026-12-21 · Cinco áreas en lugar de diez vistas (0.116.0, #356)

Tercer lote de la auditoría. El usuario aprobó la maqueta («Sí, prográmala»). Áreas: Jugadores (Ranking, Cara a cara, Comparar), Mejor jugador, Equipo (Alineación, Posiciones, Compañeros), Partidos y Club (Temporada, Evolución, Hallazgos). Las cinco caben en la barra del celular y desaparece la hoja «Más». «Qué se relaciona con ganar» pasa de Hallazgos a Mejor jugador, junto a la fórmula; «Resultados según los jugadores humanos del rival» pasa de Club a Hallazgos, y así deja de haber dos secciones llamadas Contexto. Los textos largos quedan plegados. La fórmula no cambia. **Consecuencia aceptada:** se reinician las dos semanas sin cambios de pestañas que exige la 1.0.0 (desde la fecha de publicación). **Sin comprobar:** que al equipo le resulte más claro. Sin contrastar con Codex.

## 2026-12-21 · Simulacro de restauración (#359)

Pedido por el usuario tras la auditoría: la CI solo probaba la restauración con datos inventados. Después de cada respaldo, y a mano, `restore-drill.yml` abre el último con la contraseña guardada en GitHub, lo restaura en un Postgres desechable y lo compara fila por fila. El registro es público, así que solo muestra tablas y cantidades. No se conecta a producción ni tiene costo. **Límites:** usa Postgres 17 con los roles de Supabase simulados, no un proyecto de Supabase, y no cubre las fotos ni el token de Vault. Sin contrastar con Codex.

## 2026-12-21 · Tres respaldos por semana (#362)

Aprobado por el usuario. El simulacro (#359) restauró completo el respaldo real del 2026-12-20: 300 partidos y 847 registros, sin diferencias. Quedaba la frecuencia: con uno por semana se podían perder casi siete días, y EA solo devuelve los últimos 10 partidos por tipo. Ahora hay respaldo los domingos, miércoles y viernes. Se descartó el diario porque cada respaldo queda para siempre en el historial (0,67 MB el 2026-12-20, y crece). La rotación pasa de 12 a 36 para conservar unas doce semanas a mano; no ocupa más, porque el historial ya guarda todos. Sin contrastar con Codex.

## 2026-12-21 · Menos texto y controles (0.116.1, #364)

Lote de la auditoría, pedido por el usuario. En el Ranking, los botones «Datos» y el menú «+ Añadir dato» pasan a ser un solo menú, con buscador y temas plegados: había 80 opciones seguidas. En el celular los controles caben en una fila y la tabla empieza en el punto 428 en lugar del 583, con la pantalla de 375 × 812. A cambio, en PC filtrar por tipo cuesta un clic más. En «Cómo se calcula», cada criterio se resume en una frase y su explicación completa queda plegada. En Compañeros → Grupos, la lectura de «Frente a lo esperado» también. Historial no se tocó: ya era breve. La fórmula y los datos no cambian. Sin contrastar con Codex.

## 2026-12-21 · El bot se conecta a WhatsApp (#358)

Pedido por el usuario, que quiere consultar los datos desde el grupo del equipo. El número de prueba de Meta no sirvió: Meta restringió la cuenta y exige verificar un negocio para enviar o responder. Se usa Baileys con una cuenta aparte, y el usuario aceptó que WhatsApp la pueda bloquear. **Excepción al costo cero, decidida por el usuario:** un pago único por la línea del bot. Contesta solo menciones en grupos autorizados y corre en la PC mientras esté encendida. Se descartó desactivar toda la sincronización inicial porque Baileys advierte que daña el reconocimiento de las cuentas. Ese mismo día contestó preguntas reales en el grupo del equipo. **Sin verificar:** cuánto dura la cuenta sin bloqueo. Codex no lo contrastó por falta de cuota.

## 2026-12-21 · Funciones y vistas sin uso (0.116.2, #369)

Aprobado por el usuario como limpieza de la auditoría; la migración 046 se aplica con una aprobación aparte. Se retiran `pair_stats`, `with_without_stats`, `v_person_totals` y `v_member_career`. En el repositorio solo aparecían en pruebas y en migraciones, nada en la base depende de ellas y en las 24 horas anteriores no recibieron ninguna consulta (`person_stats`, como control, recibió 531). No guardan datos. Sin contrastar con Codex.

## 2026-12-21 · Un agente para entender las preguntas del bot (#365)

Pedido por el usuario. El modelo solo elige una consulta de una lista cerrada; las cifras y los textos los da el código, para que no pueda inventar datos frente al equipo. También se agregaron goleadores y datos de un jugador. Se eligió Cloudflare Workers AI en su plan gratuito: al agotar la cuota da error y no cobra, y su documentación dice que no entrena con el contenido. **Se descartaron:** la suscripción personal de Claude, porque sus condiciones no permiten atender a terceros con ella; un modelo en la PC del usuario, para no ocupar su memoria; y Groq, porque su contrato dice que no es para consumidores. Solo se envía el texto de la pregunta, sin números largos. **Medido el mismo día** con preguntas inventadas (`evaluar.mjs`): Gemma 4 26B sin razonamiento entendió 40 de 42 y gasta unas 3 unidades de las 10.000 diarias por pregunta; sus 2 fallos muestran la ayuda. Granite 4.0 Micro entendió 27 de 42. Llama 3.3 70B contestaba «goleadores» a todo con la lista cerrada, así que se descartó. **Límites:** las preguntas las escribió el agente, no el equipo. Codex no lo revisó por falta de cuota.

## 2026-12-21 · Rivales de partidos incompletos y avisos de la revisión cruzada (0.118.1, #378)

Codex revisó la 0.113.0 y la 0.115.0, y el dueño aprobó corregir lo comprobado. Con balón, Sin balón y la cancha de recuperaciones excluían los partidos incompletos propios, pero no los rivales: la vista no trae esa marca. `completeRivals` los reconoce por fecha y tipo. **Medido:** 69 actuaciones rivales de 45 min o más quedan fuera entre los dos clubes. En la cancha la referencia cambia como mucho 0,08 por 90 min, y en Sin balón 12 de 61 índices cambian 3 puntos o más. **Descartado:** comparar en el plan de equipo solo con los rivales de los partidos de cada elegido, porque reduce la muestra y solo cambió 1 de 32 comparaciones. La fórmula de Mejor jugador no usa estos cálculos.

## 2026-12-21 · Seguimiento tras una transición de liga (0.118.2, #375)

Si el contador alcanza al anterior y puede explicarse con los partidos propios observados, confirmar el reinicio exige un testigo dentro del calendario o tres fuera. Si el contador cubre los partidos de la temporada anterior más los nuevos observados, o supera por más de uno los que cabrían en una nueva, se retoma el seguimiento activo: así un partido que EA no cuente no lo deja pendiente para siempre. Si no encaja en ningún caso, se conserva el intervalo para resolverlo con mejores datos. Una caída de EA conserva la evidencia acumulada y la siguiente captura válida puede retomarla.

## 2026-12-21 · Revisión de la fórmula de Mejor jugador (#273, #294): sin cambios

Con 196 partidos del Club A y 117 del Club B; corte: 2026-12-22 03:46 UTC. Resultado contrastado con Codex. Ninguna señal cumple las cuatro condiciones de `tools/evaluate-formula/README.md`. Cada jugador contra sí mismo, campo, 45+ min, error agrupado por partido. Salvo que se diga otra cosa, con diferencia de nivel y humanos de los dos equipos como controles.

- **Diferencia de nivel (0.106.0): se mantiene, sin contar como primera confirmación.** La medición usaba el nivel anotado al capturar, después del partido, que ya incluye el resultado: en el Club A supera al previo en 21 puntos tras ganar y en 2 tras perder. Desde esta revisión se mide con la última foto tomada al menos 30 min antes de `played_at`. Cambio del error al predecir los partidos posteriores a la 0.106.0 (negativo favorece a la diferencia): Club A, puntos −0,56 ± 0,27 y goles −1,61 ± 0,56 (n=16); Club B, −0,76 ± 0,71 y −1,11 ± 0,53 (n=2). La cuenta de dos confirmaciones empieza cuando los dos clubes tengan partidos nuevos suficientes.
- **«Amarra y la pierde*» (código 212): su evidencia no se repitió.** Por 90 min y con el nivel del rival, frente a goles en contra: +0,149 ± 0,050 (t 3,0) hasta el corte del 2026-12-04, −0,051 ± 0,076 (t −0,7) en los 124 partidos nuevos y +0,063 ± 0,046 en total. Por cada 100 toques, como lo usa la fórmula: +0,029 ± 0,014, −0,051 ± 0,022 y −0,005 ± 0,014. Se mantiene porque quitar un dato exige la misma regla que agregarlo. Simulado quitarlo con el criterio en 15: de −0,5 a +1,1 en el Club A, donde se cruzan el 2.º y el 3.º, y de −2,7 a +1,2 en el Club B, donde el dueño pasa del 2.º al 1.º. Al dueño le cambia −0,4 y +1,2.
- **Prueba fijada para el 212 en la próxima revisión.** Resultado principal: goles en contra. Partidos completos, 45+ min, 212 por toque con pérdidas por toque, posición, nivel del rival y humanos de los dos equipos como controles, efecto fijo por persona y las mismas filas con los dos datos. Se propone un cambio solo con el mismo signo y |t| ≥ 2 en dos revisiones, el mismo signo en los partidos nuevos, en cada club y en sus mitades, y un mecanismo que resista la explicación por el marcador.
- **Conducciones/90 → puntos: pista.** Con G+A como control, −0,028 ± 0,011 (t −2,5), negativa en los dos clubes y en las cuatro mitades; sin ese control, −0,002 ± 0,012. Controlar por G+A puede crear la relación, porque los goles son parte del resultado.
- **Defensa, cantidad → goles en contra: pista.** −0,066 ± 0,028 (t −2,4). Es la primera revisión que pasa el umbral. Se hace más en las victorias que en las derrotas.
- **Pases fallados/90 → puntos: pista.** −0,036 ± 0,017 (t −2,2), con la semana como control; cambia de signo en una mitad del Club B.
- **Recuperaciones en zona defensiva* → goles en contra: pista (#339).** −0,190 ± 0,061 (t −3,1). Se fijó el mismo día, así que todavía no hay partidos nuevos que la confirmen.
- **Candidatas.** Filtrados* con peso 25, conversión 20 y tiros 10 (sin el suavizado registrado), Pase con peso 15 y reparto 18/12: ninguna mejora la predicción de puntos y de calificación en los dos clubes. Sin simular: referencia por arquetipo y conversión con suavizado.
- **Daños.** El Club A completó los dos bloques de 15 desde el 2026-12-15 y el Club B no. Las caídas medias de Delantero en los dos bloques van de centésimas a 0,2 puntos, menores que su error: no se propone revertir nada.
- Las tareas #204, #216, #272 y #278 se cerraron porque cada revisión usa todos los partidos del club.

## 2026-12-21 · Mínimo para la regla de daños (0.118.4, #383)

Aprobado por el dueño. La regla marcaba como daño cualquier caída repetida del puntaje medio de una posición, aunque fuera de centésimas. El puntaje es relativo y volver a calcularlo siempre mueve algo. Ahora la caída debe ser, en los dos bloques, de al menos 1 punto y mayor que dos errores típicos. La vía por peor predicción no cambia. El mínimo de 1 punto es un criterio, no sale de una medición. El error se estima entre las 2 o 3 personas de cada posición, así que es impreciso; con una sola persona no se juzga.

Una segunda medición de #273 y #294, hecha en otra sesión con un partido más por club, llegó a lo mismo: ningún cambio de la fórmula. Agrega dos datos. Sin «Amarra y la pierde*» y con «Cuida el balón*» de vuelta en 10, los puntajes cambian de −1,5 a +2,0 en el Club A y de −1,9 a +1,3 en el Club B, y al dueño −0,2 y +0,5, sin pasar a primero. La variante de escala congelada el 2026-12-14 sigue sin evaluarse: el Club B completó su primer bloque de 15, y la decisión espera el segundo.

## 2026-12-22 · Captura cada 5 minutos (0.118.5, #386)

Aprobado por el dueño. El disparo desde Supabase pasa de cada 15 a cada 5 minutos (migración 047) para que los partidos se vean antes. No cambia el riesgo de perder partidos: con 15 minutos ya sobraba margen.

- **Medido** en 193 partidos de los últimos 21 días: mediana de 7,7 minutos entre la hora del partido que da EA y el guardado, y percentil 90 de 13,5. Las esperas se reparten casi parejo entre 0 y 15 minutos. **Inferencia:** EA publica casi enseguida y la espera sale sobre todo de la frecuencia. **Estimado, sin comprobar:** con 5 minutos, la mediana bajaría a unos 3.
- **Costo:** cero. Las ejecuciones recientes tardan entre 33 y 70 segundos, los minutos de Actions son gratis en un repo público y la base pesa 20 MB.
- **Riesgo:** las consultas a EA se triplican (de unas 1.900 a 5.800 al día) y EA no publica un límite. En los 14 días anteriores no hubo fallas de EA en 2.770 capturas. Se vigila una semana; si aumentan, se vuelve a 15 minutos con otra migración y los umbrales de aviso de antes.
- **Avisos a Discord:** cuentan fallas seguidas, así que pasan de 3 y 24 a 9 y 72 para conservar los tiempos (~45 min y cada ~6 h).
- **Descartado:** cada 1 o 2 minutos. Ganaría uno o dos minutos más, con muchas más consultas y ejecuciones que podrían encimarse.

### 2026-12-22 · Bot 0.5.0 (#389)

El dueño aprobó versionar el bot por separado para anunciar sus cambios una sola vez en el grupo elegido. Solo el administrador gestiona los vínculos desde la terminal. Las consultas son de lectura y admiten hasta 100 partidos recientes, el mismo límite del enlace del dashboard. El resumen detalla los 10 marcadores más recientes.

## 2026-12-22 · Nivel del club antes de cada partido y puntos esperados acotados (0.119.0, #385)

Pedido por el dueño después de ver la medición, contrastada con Codex. Son correcciones de cálculo, no cambios de criterio, y no se afirma que mejoren la predicción.

- **El nivel anotado en un partido ya incluye su resultado**, porque se lee al capturarlo. Anotado menos previo en el Club A: +20,7 tras ganar (n=12), +1,0 tras empatar (n=4) y −16,0 tras perder (n=3). Ahora se usa la última lectura anterior al partido. El margen de 5 minutos cubre lo que tarda la captura en leer el nivel después de guardar los partidos: la más larga de 7.491 duró 114 segundos. No se usan los 30 minutos de la revisión: la lectura del partido anterior suele hacerse menos de 20 minutos antes de que termine el siguiente.
- **Los partidos anteriores a la primera foto** (4 y 2) usaban una lectura posterior. Quedan sin nivel propio.
- **Alineación** no acotaba a 0–3 los puntos esperados, que se salían en 7 y 3 partidos.

**Efecto** (196 y 117 partidos): en Mejor jugador, entre −0,08 y +0,08 en el Club A y entre −0,07 y 0,00 en el B, sin cambios de puesto; al dueño, −0,04 y 0,00. Ningún reparto de Alineación cambia en 1.073 combinaciones. Con el sesgo en todos los partidos, los puntajes se habrían movido entre −0,13 y +0,32. **Sin corregir:** el nivel del rival también se lee después y no hay lectura previa; ese sesgo se suma al nuestro en la diferencia.

## 2026-12-22 · Inglés en commits y nombres de archivos (0.119.1, #391)

Pedido por el dueño, para que cualquier visitante pueda seguir el repositorio. Los commits, PR, ramas y archivos nuevos van en inglés; el dashboard y sus Novedades siguen en español. Se renombraron scripts, workflows, SQL auxiliar y `tools/`. No se tocan las migraciones aplicadas, `collect.yml`, los nombres de jobs que exigen las reglas de `main` ni los archivos publicados en la rama `huellas`. Reescribir los commits anteriores es una decisión aparte.

## 2026-12-22 · Documentación en inglés y español (0.119.2, #395)

El dueño pidió que los visitantes pudieran elegir el idioma y, tras ver el costo de mantener todo dos veces, eligió traducir solo el README, la guía para aportar y la arquitectura. El inglés va en `archivo.md` y el español en `archivo.es.md`. Los demás documentos siguen en español, con nombre de archivo en inglés. `docs/auditoria.md` y `docs/huellas.md` quedan como avisos porque hay enlaces publicados a esas rutas. La CI comprueba la estructura de cada par y los enlaces.

## 2026-12-22 · Menos trabajo al abrir y al capturar (0.119.3, #403)

El dueño pidió medir el rendimiento y aprobó corregir los tres primeros hallazgos. Codex estuvo de acuerdo con el orden.

- **Consultas canceladas por el límite de 3 s:** 13 en 24 h, 7 de ellas durante pruebas automáticas. Los jugadores rivales ya no se leen en la carga común. Los piden Posiciones, Hallazgos, el Plan de equipo, la ficha y «Valores en evaluación». La causa de fondo, que el cómputo gratuito se quede sin capacidad por momentos, es una hipótesis.
- **Arranque en cadena:** clubes, temporadas y contexto de división se piden a la vez cuando el enlace o el navegador ya indican el club.
- **Reescritura de partidos sin cambios:** 275.000 actualizaciones para 910 filas. El colector guarda la huella de cada captura (migración 048) y solo escribe lo que cambió. Se descartó comparar con el JSON guardado: leerlo cada 5 minutos gastaría buena parte de la transferencia mensual del plan gratuito.

Los puntajes no cambian.

## 2026-12-22 · Partidos y Mejor jugador sin esperas en cadena (0.119.4, #409)

Continuación de #403, aprobada por el dueño.

- **Partidos** hacía cuatro rondas de consultas seguidas. Ahora salen todas a la vez. Los goleadores y el MVP vienen en la misma lectura que el abandono y la división.
- **Cambiar de sección** esperaba una consulta sin caché que solo usa el refresco automático. Se sigue pidiendo antes que los datos, pero se espera después de dibujar.
- **Mejor jugador** calculaba la referencia de cada dato una vez por jugador. Ahora la calcula una vez y cada jugador descuenta sus partidos en el mismo orden de suma, para que el resultado sea idéntico. Las 100 pruebas del orden pasan a un Web Worker, y si el navegador no puede abrirlo se hacen en la página.

Los puntajes no cambian: 320 cálculos con datos reales, en todos los modos y posiciones, dieron exactamente lo mismo que antes.

## 2026-12-22 · Uso diario: gráficas y textos (0.119.5, #413)

Auditoría de uso diario en 375 y 1280 px, acordada con Codex y aprobada por el dueño. Las gráficas de Partidos y Comparar se dibujaban con la sección oculta al abrir por enlace, y su letra bajaba de 11,4 a 6,5 px. Ahora esperan a tener ancho, como las demás. Hallazgos explica los colores una vez y pliega los datos sin diferencia clara. Queda por decidir si los enlaces conservan filtros y apartado: cambia lo que ve quien los recibe.

## 2026-12-22 · Filtros en la dirección (0.120.0, #417)

El dueño aprobó que la dirección lleve los filtros generales, con el acuerdo de Codex. Se escriben al cambiarlos y no se guardan como preferencias. `dato`, `orden`, `jugador` y `partido` se siguen quitando al abrirlos, porque son destinos y no filtros. La pareja de un enlace o elegida a mano en Cara a cara no se reemplaza si falta alguien: antes salía otra persona sin aviso. Los apartados de cada vista quedan para otra tarea.

## 2026-12-22 · Carga inicial (0.120.1, #419)

El dueño aprobó preparar dos cambios: adelantar los módulos comunes con `modulepreload` y cargar aparte Partidos y Plan de equipo. Medido con datos grabados, 375 px, CPU 4x más lenta, 1,6 Mbps y 150 ms de latencia (mediana de 7): la primera pantalla pasa de 2,96 a 2,61 s. Solo con la carga aparte, 2,85 s. Ese código se pide en segundo plano al terminar la primera carga: si se esperara a abrir la sección, una pestaña abierta durante una publicación podría mezclar versiones.

## 2026-12-23 · Se retiran las fotos de los jugadores (0.121.0)

El dueño decidió quitar la función completa antes de difundir el proyecto: cualquiera podía cambiar las fotos y solo una persona la había usado. Reemplaza la decisión del 2026-11-15 (migración 016). La migración 049 quita los permisos del público y deja privado el bucket. El dashboard muestra siempre las iniciales. Las pruebas SQL simulan Storage para comprobar que `anon` y `authenticated` no pueden ver, subir, cambiar ni quitar archivos.

## 2026-12-23 · Simplificar el dashboard, lote 1 (0.122.0, #428)

El dueño pidió reducir la complejidad y aprobó la lista tras un análisis con dos revisiones independientes. Se quitan Mapa de calor, Posiciones › Rendimiento, la Posición recomendada de la ficha y la tabla de Comparar. Comparar conserva sus cinco grupos: los valores y los partidos, que solo estaban en la tabla y al pasar el cursor, se ven debajo de la gráfica para el jugador elegido. Se conservan por decisión del dueño Dispersión, Compañeros, el Plan de equipo (sin ampliarlo) y, en la ficha, el radar, el calendario y las recuperaciones. Reglas para que no vuelva a crecer: una sola sección por pregunta, lo nuevo dice qué decisión ayuda a tomar y qué reemplaza, y no se agregan funciones hasta cerrar los cuatro lotes. Las funciones `position_fit`, `position_stats` y `relative_stats_detail` quedan sin uso y se retiran aparte.

## 2026-12-23 · Simplificar el dashboard, lotes 2 y 3 (0.123.0, #430)

El dueño aprobó sacar del dashboard lo que sirve para revisar la fórmula y no para decidir con el equipo. «Valores en evaluación» y «Qué se relaciona con ganar» pasan a `tools/evaluate-formula/signals.mjs`, que `measure.mjs` imprime por club. Los temas pasan a `topics.mjs`. El puntaje no cambia. Con esto, las señales se calculan con todos los partidos de cada club y ya no con los filtros de la página. Hallazgos queda con tres bloques: datos asociados a los resultados, goles y tiros que recibimos, y nosotros contra los rivales. Se quitan los resultados asociados a cada jugador, qué cambia entre victorias y derrotas y los resultados según los humanos del rival. Estos últimos siguen por jugador en Comparar. La publicación ya no consulta las tareas de revisión ni genera `reviews.json`.

- **2026-12-23 (tarea #432, aprobado por el dueño).** Se retiran `position_fit`, `position_stats` y `v_playoff_achievements` (migración 050), sin uso en el dashboard, el colector ni el bot. `relative_stats_detail` se conserva porque `relative_stats` la usa. También se retira la reversión de la 035 y la 036; las de la 037, la 041 y la 042 siguen. Cada regla queda explicada en un solo documento: las de aportes en `CONTRIBUTING`, la de evidencia en `tools/evaluate-formula/README.md` y las del trato con el dueño en `CLAUDE.md`. El historial anterior al 2026-12-08 pasa a `decision-log-archive.md`.
- **2026-12-23 (tarea #434, pedido y aprobado por el dueño).** Se cuentan durante cuatro semanas las vistas que se abren, para decidir qué simplificar. Se guarda día, club, vista y cantidad, sin identificadores. Cuenta tras 3 segundos en pantalla, una vez por carga, y se puede desactivar en cada navegador. Es la primera escritura que se permite con la clave pública y por eso tiene lista cerrada, tope diario y fecha de cierre. El conteo cruza Navidad y Año Nuevo, y Ranking sale inflado por ser la vista inicial: sirve para ver diferencias grandes. Al terminar se retira todo.

## 2026-12-23 · Mejor jugador: minutos en una posición que nadie más ocupa (0.125.0)

- **Pedido.** El dueño empezó a jugar de defensa, donde nadie más del equipo juega, y la fórmula lo bajaba aunque jugara bien. Pidió un equilibrio: ayudar en esa posición no debe castigar, jugar mal ahí debe poder castigarse, otro compañero debe poder disputarle el puesto y quedarse solo ahí no debe ser un incentivo.
- **Causa.** Los minutos sin compañeros valían 100 (nota 50) en los criterios por posición y acercaban a 50 cualquier puntaje.
- **Cambio.** Esos minutos quedan fuera de los criterios por posición, el MVP y el reparto de ataque y defensa hasta un cuarto de los comparables (uno de cada cinco del total). El exceso sigue valiendo 100. Con un compañero se comparan de a poco, según sus partidos efectivos en la posición sobre 10.
- **Medición con datos reales.** En el club A, el dueño pasa de 65,07 a 65,60 con todos los partidos y de 67,78 a 68,75 desde el inicio de la temporada 3. Los demás cambian menos de 0,2 y nadie cambia de puesto. En el club B los cambios son menores de 0,1 y el dueño baja 0,07. **Favorece al dueño en el club A.**
- **Simulación del margen** (el dueño, 10, 40, 80 y 160 partidos más, solo en defensa, club A con todos los partidos): anterior 64,7, 63,6, 62,5 y 59,6. Sin tope 66,0, 67,2, 68,4 y 69,2. Con un medio 66,0, 67,2, 68,1 y 62,8. Con un cuarto 66,0, 66,8, 64,8 y 61,0. Sin tope premiaba quedarse solo, así que se eligió un cuarto.
- **Disputa del puesto** (simulada, filtro de defensas, 60 partidos del titular): un compañero igual de bueno queda empatado desde los 10 partidos. Si su calificación es medio punto mejor, lo supera con esos 10 (56,0 contra 45,3). Si es peor, queda abajo.
- **Aprobación.** El dueño aprobó publicarla con el margen de un cuarto, sin esperar la segunda revisión independiente del código y del margen, que queda pendiente.
- **Evidencia.** No cumple la regla de evidencia: es un cambio por principio, por equidad. Queda en la revisión periódica (tema «Minutos sin compañeros en la posición»), con la fórmula de la 0.124.0 para comparar.
- **Descartado.** Comparar con los rivales de la misma posición: en Defensa fallaba más que la fórmula actual (16,1 contra 14,4) y el puntaje busca al mejor del equipo. Bajar el peso de la calificación: la caída era casi la misma con pesos de 25, 15, 10 y 0.
- **Límites.** Mientras nadie más juegue ahí, el puntaje es casi el mismo si juega bien o mal. Dentro del margen puede subir cerca de un punto, porque más partidos dan más confianza al resto de sus datos.
- **Pista, sin cambio.** En defensas rivales con las mismas acciones, cada gol recibido va con 0,107 ± 0,050 menos de calificación. Falta repetirlo.

## 2026-12-23 · Mejor jugador: la calificación baja de 25 a 20 (0.126.0)

- **Pedido.** El dueño propuso bajar el peso de la calificación de EA: con un peso alto, la fórmula empuja a jugar arriba, porque es más fácil subirla con goles y asistencias que defendiendo.
- **Medición.** En los mediocampistas propios, un gol o una asistencia sube la calificación 0,51 ± 0,02 y una acción defensiva* (entrada ganada, intercepción* o recuperación*) 0,09 ± 0,01, con pases, pérdidas y goles recibidos como control. En los rivales, 0,41 ± 0,03 y 0,08 ± 0,01. Los goles y las asistencias ya cuentan en Ataque. El sesgo existe dentro de cada posición. Cambiar de posición no da ventaja por sí solo, porque cada quien se compara con los de la suya.
- **Efecto con datos reales** (todos los partidos). Club A: el dueño pasa de 65,6 a 66,0, los demás cambian menos de 0,5 y nadie cambia de puesto. Desde el inicio de la temporada 3, el segundo y el tercero se intercambian por 0,2. Club B: el dueño pasa de 53,4 a 53,7 y queda casi empatado con el primero. **Favorece al dueño en los dos clubes.**
- **Predicción.** Al ordenar parejas de jugadores por sus resultados en los 15 partidos siguientes, los pesos de 25 a 5 aciertan casi lo mismo: de 35 a 38 de 63 en el club A y 5 de 7 en el club B. Los datos no señalan un peso mejor.
- **Pesos más bajos, simulados el mismo día.** Con 18 o menos, el dueño pasa al primer puesto del club B. Con 10 o menos, también se intercambian el segundo y el tercero del club A con todos los partidos.
- **Evidencia.** No cumple la regla de evidencia: es un cambio por criterio, aprobado por el dueño sabiendo que lo favorece y que faltaba la segunda revisión independiente. Queda en la revisión periódica (tema «Peso de la calificación»), con la fórmula de la 0.125.0 para comparar.
- **Sin aplicar: goles recibidos.** En defensas rivales con las mismas acciones, cada gol recibido va con 0,11 ± 0,04 menos de calificación (43 actuaciones). Devolver 0,05 por gol sobre la media del club, con tope de 0,25, hoy no cambia ningún puntaje. Queda como candidata en el mismo tema, con sus condiciones.

## 2026-12-23 · Mejor jugador: dos temas nuevos en la revisión periódica, sin cambiar la fórmula

- **Pedido.** El dueño no quiere que convenga acumular números sin ayudar al equipo, y señaló que la calificación baja cuando los compañeros fallan las ocasiones que uno crea.
- **Pases fáciles de más.** Simulado con todos los partidos: 10 pases completados más en cada partido, con +0,3 de calificación, darían entre 4,7 y 8,0 puntos. Bajar la calificación no lo frena, porque también suben Pase y Cuida el balón*. No hay señales de que alguien lo haga.
- **Candidata.** Los pases por encima de la media de la posición cuentan la cuarta parte. Con 5 pases más por partido, la ganancia del dueño en el club A baja de 3,5 a 2,5. Nadie cambia de puesto. **Perjudica al dueño:** −0,2 en el club A y −1,0 en el club B. Las predicciones aciertan casi lo mismo. La cuarta parte se eligió para probar.
- **Fallos de los compañeros.** Por cada gol menos de lo habitual en sus compañeros, la calificación baja 0,10 ± 0,02 en mediocampistas y 0,21 ± 0,03 en delanteros. En un partido puede quitar hasta medio punto, pero en la media de cada jugador queda en 0,04 o menos. No justifica una corrección.
- **Aprobación.** El dueño aprobó agregar los dos temas a la revisión y no aplicar nada. La segunda revisión independiente queda pendiente.

## 2026-12-23 · La revisión de la fórmula mide sola y publica el resultado

- **Problema, señalado por el dueño.** Nunca había visto una alerta ni si los cambios servían. Solo era automático abrir la tarea. Medir era manual y las alertas salían en la terminal de quien medía. De 11 tareas, 5 se midieron, 4 se cerraron cubiertas por otra y 2 seguían abiertas.
- **Decisión del dueño.** El workflow diario mide cada cambio publicado, escribe el resultado en la tarea abierta y avisa al dueño si hay una alerta nueva. Sin nombres de jugadores. La fórmula sigue cambiando solo con su aprobación.
- **Fecha de corte.** Cada cambio se juzga con los 30 partidos posteriores a su publicación, y no todos con el corte del 2026-12-15. La regla de daños no cambia.
- **Medición del mismo día.** Sin alertas. El Club A no muestra daños y al Club B le faltan partidos. En el Club A, la relación del puntaje con la calificación futura es 0,92 con la 0.103.3 y con la vigente, y con los puntos futuros 0,78 y 0,74, con cinco jugadores. No hay pruebas de que los cambios predigan mejor.

## 2026-12-23 · Mejor jugador: los rivales como referencia para quien juega solo en su posición

- **Problema.** Sin compañeros en la posición, jugar bien o mal casi no movía el puntaje. En un equipo nuevo con un único defensa, daba 51 en los dos casos.
- **Decisión del dueño (0.127.0).** Esos minutos se comparan con los rivales registrados en la posición, llevados al nivel del equipo, y cuenta la mitad de la diferencia. Se agregó a la revisión periódica. No se aplica al arquero, y el MVP y el reparto entre ataque y defensa conservan el margen de la 0.125.0.
- **Comprobación.** Se escondieron los compañeros de quienes sí los tienen y se comparó con su puntaje real (17 casos de 8 jugadores). Error medio: 7,2 con el valor neutral, 11,9 con los rivales tal cual, 8,0 ajustados y 5,5 ajustados a medias. Los casos son de mediocampistas y delanteros. En defensa no se pudo comprobar.
- **Qué rivales.** Todos los registrados, de los dos clubes y sin los filtros. Hay 48 actuaciones de defensas rivales con al menos 45 minutos. Con solo los del propio club, un equipo nuevo tardaría unos 90 partidos en tener referencia. El dashboard no menciona al otro club.
- **Efecto con datos reales** (todos los partidos). Club A: el dueño baja de 66,6 a 65,9 y sigue primero, y los demás cambian 0,1 o menos. Club B: el líder, que jugó 5 partidos de defensa, baja de 53,67 a 53,61 y el dueño queda primero con 53,66, en la práctica un empate. **Perjudica al dueño en el club A y lo deja primero en el B.**
- **Con pocos partidos cambia más.** En el club B, desde la temporada 3 solo dos jugadores llegan al mínimo, cada uno en su posición. Uno pasa de 48,1 a 54,3 y el otro de 53,1 a 51,1, y se intercambian. En los últimos 50 partidos, de 48,1 a 56,4 y de 53,1 a 47,2.
- **Simulado con 30 partidos más de defensa.** Club A: 65,0 jugando bien y 63,1 jugando mal (antes 66,9 en los dos). Equipo nuevo: 57,8 y 44,5 (antes 51,0).
- **Evidencia.** No cumple la regla de evidencia. Falta la segunda revisión independiente. Contar la mitad es un valor que se eligió para probar.

## 2026-12-23 · Los rivales de Mejor jugador se leen ya sumados

- **Motivo.** El dueño pidió comprobar que la referencia de rivales sea escalable. Se bajaban todas las actuaciones: 1.217 con dos clubes. Con 30 serían unas 18.000 y 8 segundos de descarga.
- **Decisión del dueño (0.128.1, migración 052).** La base guarda las sumas por día y posición. Hoy son 83 filas, y crecen con los días y no con los clubes.
- **Efecto en los puntajes.** Hoy, el mayor cambio es de 0,03 y nadie cambia de puesto, con todos los partidos, la temporada 3 y los últimos 50, 30 y 20. Viene de contar el último día completo, aunque otro club haya jugado más tarde.
- **En el historial** partido a partido, más de 8 de cada 10 puntajes quedan iguales. Las diferencias mayores (hasta 1,4) están en los primeros partidos, con pocos rivales registrados, por lo mismo y porque en los porcentajes el mínimo cuenta intentos en vez de actuaciones con intentos.
- **Pendiente.** Usar solo rivales de nivel parecido cambia la fórmula: se simulará cuando haya más clubes, con aprobación del dueño.
