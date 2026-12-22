# Catálogo de métricas del dashboard

Cada fila agrupa una métrica y sus nombres visibles. Las claves separadas en una fila identifican variantes equivalentes en distintas vistas. Las listas que solo definen una etiqueta se comprueban por ese nombre. Los códigos numéricos de las métricas experimentales corresponden a `match_event_aggregate_*`, guardados en `event_counts`.

- **Oficial** incluye campos de EA y cálculos reproducibles a partir de ellos o de sus registros de partido. **Experimental, verificada** indica un contraste documentado. **Experimental, sin confirmar** indica que el significado, el alcance o alguno de los componentes todavía requiere verificación. Las tres etiquetas se abrevian como **O**, **EV** y **ES**. **—** en esa columna indica un resultado de la fórmula (índice, nota, puntaje), que no es un dato de EA; su confiabilidad depende de los datos que usa. El asterisco, al igual que en el dashboard, indica una estimación donde la interfaz lo muestra.
- **R** incluye Ranking y su menú «+ Añadir dato» para las columnas seleccionables. **CC** es Cara a cara, **C** es Comparar, **P** es Por posición, **B** es Con el balón, **H** es Hallazgos, **E** es Valores en evaluación, **D** es el detalle del jugador o su actuación en Partidos, **A** es Alineación sugerida, **M** es Mejor jugador y **CM** es Compañeros. En las tablas, **—** indica que la métrica carece de un aporte propio a Mejor jugador.
- **Por 90 min** equivale a total × 5400 ÷ segundos jugados. Las columnas generadas por `deriveRow` en Ranking usan los minutos ya redondeados del total. Un porcentaje multiplica la proporción por 100. Las vistas omiten las razones sin denominador según su cálculo. Comparar y los subcriterios con controles de disponibilidad usan las exposiciones de registros observados. Las columnas de contexto en Partidos pueden indicar «Parcial» u ocultarse si están disponibles en menos de la mitad de los partidos.
- **Índice P/CC** = 100 × valor ÷ referencia de la posición o arquetipo. El índice general promedia los índices de cada grupo, ponderados por sus minutos. La referencia de cada grupo incluye los registros del club. El índice de Mejor jugador usa sus propios pares, ajustes y mínimos. Las etiquetas de A para recuentos describen un perfil por 90 min, aunque el rótulo omita la unidad.
- Los pesos vigentes de los criterios y subcriterios están en `BEST_CRITERIA` y `SUB`. Para Ubicación se usa `POSITIONING_SPEC` y para los aportes de Ataque y Defensa según arquetipo se usa `ARCH_SPLIT`. El «Peso efectivo» del desglose de Mejor jugador refleja la disponibilidad de datos y la mezcla de arquetipos de cada jugador. E muestra los pesos de los criterios que revisa. [Código de la fórmula](../dashboard/calc.js)
- **Contrastes**. Las referencias al 22 nov 2026 corresponden a las identidades de la sección 2c. El historial documenta también la comprobación externa de Regates* y la repetición del patrón de «Amarra y la pierde*» con jugadores rivales. [Datos de EA, §2c](datos-ea.md#2c-verificación-de-los-contadores-2026-11-22) · [Historial](historial-decisiones.md)
- La vista de humanos rivales expone un subconjunto. Entre los campos que faltan están los avisos de ubicación, los centros completados y las atajadas por tipo. Algunas comparaciones requieren presencia de datos de ambos lados y usan solo a los humanos. En H y E los efectos, diferencias y márgenes se calculan con los partidos del filtro. Una asociación por sí sola carece de interpretación causal. [Vista rival](../supabase/migrations/20261202000034_opponent_archetype.sql)

## Calificación y MVP

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Calif.<br>Calificación<br>Calificación de EA<br>Calificación por partido | `rating` | EA `rating`, nota de la actuación. | O | P, H, E, D, Club | Calificación frente a su posición |
| Calif.<br>Calificación media<br>Calificación<br>Calif. media<br>Calificación media por semana<br>Calificación media de EA | `avg_rating` | Media aritmética de las calificaciones disponibles en el rango, grupo o semana. | O | R, CC, C, P, D, Club | Calificación frente a su posición usa las actuaciones |
| Calificación media de los últimos 5 partidos<br>Calificación media de sus últimos 5 partidos | `form_rating` | Media de `rating` de los cinco partidos capturados más recientes en el filtro. | O | R, CC, D | — |
| Variación de la calificación<br>Un valor bajo indica calificaciones más parecidas. | `rating_stddev` | Desviación estándar muestral de las calificaciones por partido. Un valor bajo indica más regularidad. | O | R, CC | — |
| Calificación<br>Calificación vs. su posición<br>Calificación · jugador / promedio<br>Índice de calificación | `rating_idx` `group_rating` | Índice P/CC de `rating` y valor de referencia en el desglose. | O | P, CC, D | Calificación frente a su posición se calcula con otros pares y ajustes |
| MVP<br>MVP del partido | `is_mom` | Indicador EA `mom`. El premio se disputa entre los humanos de ambos equipos. | O | D | MVP ajustado |
| Partidos como MVP<br>Partidos como mejor jugador | `mom_count` | Total de actuaciones con `is_mom`. | O | R | MVP ajustado usa las actuaciones |
| % MVP en sus partidos | `mom_pct` | `mom_count` ÷ partidos jugados, en %. | O | R, CC, C, P, D | MVP ajustado usa su propia tasa |
| % MVP en partidos del club | `mom_club_pct` | `mom_pct` × `attendance_pct` ÷ 100. Usa los porcentajes ya redondeados por la base. | O | R | — |
| MVP ajustado | `mvp` | Índice del % MVP ponderado por dificultad y humanos de ambos equipos frente al promedio de la clasificación. | O | M | Criterio propio |
| Mejor calificación | `best_rating` | Mayor `rating` disponible. | O | D | — |
| Racha de MVP | `longest_mom_streak` | Mayor número de partidos jugados consecutivos con `is_mom`, en PJ. | O | D | — |
| Calif. media<br>Partidos como MVP | `rating_avg` `man_of_the_match` | Foto de `members/stats`. EA `ratingAve` y `manOfTheMatch`. Al juntar cuentas, la nota se pondera por `games_played` y se suman los MVP. Puede incluir partidos fuera de la captura. | O | D | — |
| Calificación frente a su posición | `rating` | Índice de `rating` frente a sus pares habituales, con los ajustes de la fórmula por rival, humanos y cambio de arquetipo dentro de la posición principal y por la precisión de pase de sus compañeros. | ES | M, E | Criterio propio |

## Ataque

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| G<br>Goles | `goals` | EA `goals`, total. En «En este club, según EA» viene de `members/stats` e incluye posibles partidos no capturados. | O | R, P, D | Ataque, en G+A y conversión |
| A<br>Asistencias | `assists` | EA `assists`, total. En «En este club, según EA» viene de `members/stats`. | O | R, P, D | Ataque, en G+A |
| G+A<br>Goles + asistencias<br>Goles + asist. | `goal_contributions` | `goals` + `assists`, total. | O | R, P, D | Ataque, en G+A por 90 min |
| G por 90 min<br>Goles por 90 min<br>Goles | `goals_per90` `goals_p90` `goals90` | `goals` por 90. | O | R, CC, C, A | Ataque usa el combinado G+A por 90 min |
| A por 90 min<br>Asistencias por 90 min<br>Asistencias | `assists_per90` `assists_p90` `ast90` | `assists` por 90. | O | R, CC, C, A | Ataque usa el combinado G+A por 90 min |
| G+A por 90 min<br>Goles + asistencias por 90 min | `ga_per90` | `goal_contributions` por 90. | O | R, CC, C, P, H, D, M | Ataque, G+A por 90 min |
| G+A/PJ<br>Goles + asistencias por partido | `ga_per_match` | `goal_contributions` ÷ `matches`, por partido. | O | R | — |
| G+A por 90 min<br>G+A por 90 min vs. su posición<br>G+A por 90 min · jugador / promedio | `ga90_idx` `ga90` `group_ga90` | Índice P/CC de `ga_per90` y valores de jugador y referencia. | O | P, CC, D | Ataque recalcula su propio índice |
| Part. goles %<br>Participación en goles<br>(Goles + asistencias) / goles del equipo en sus partidos | `goal_participation_pct` `team_goals` | G+A ÷ goles del equipo en los partidos que jugó, en %. | O | R, CC, D | — |
| Tiros | `shots` | EA `shots`, total. H y A muestran este rótulo para la tasa por 90 min. | O | R, D, H, A | Ataque usa la tasa y la conversión |
| Tiros sin gol | `shots_missed` | `shots` − `goals`, total. | O | R | — |
| Tiros por 90 min<br>Tiros | `shots_p90` `shots90` | `shots` por 90. | O | R, C, P, H, E, M, A, Club | Ataque, Tiros por 90 min |
| Conversión de tiros<br>Conversión | `shot_conversion_pct` `conversion_pct` `conv` | `goals` ÷ `shots`, en %. | O | R, CC, C, E, M, A | Ataque, Conversión de tiros |
| % de tiros a puerta*<br>Tiros a puerta* | `shot_accuracy_exp_pct` `ontarget` `shots_on_target_exp` `shots_off_target_exp` | En R/CC/M, 217 ÷ (217 + 218). En D/H/Club/A, (13 + 18) ÷ (13 + 14 + 18 + 19). En %, sobre tiros registrados por esos contadores. El 22 nov 2026 se contrastaron 217 + 218 con `shots` y 13 + 18 con 217. Hay discrepancias con los tiros oficiales. | EV | R, CC, D, H, M, A, Club | Ataque, % de tiros a puerta* |
| Tiros en área*<br>Tiros desde dentro del área*<br>Tiros desde el área por 90 min*<br>Tiros del rival desde el área* | `box_shots_exp` `box_shots_on_exp` `box_shots_off_exp` | 13 + 14, total en R, por 90 en H y por partido cuando se usa el total de tiros rivales en E y Club. El 22 nov 2026 se contrastó la suma de zonas con `shots`; las zonas pueden cubrir menos tiros. | EV | R, H, E, Club | Ataque, numerador del % de tiros desde el área* |
| Tiros de afuera*<br>Tiros desde fuera del área*<br>Tiros del rival de afuera* | `outside_shots_exp` `outside_shots_on_exp` `outside_shots_off_exp` | 18 + 19, total en R y promedio por partido en Club. Mismo contraste de zonas con `shots` el 22 nov 2026. | EV | R, D, Club | Ataque, parte del denominador del % de tiros desde el área* |
| % de tiros a puerta desde el área*<br>% de tiros a puerta desde fuera del área* | `boxPct` `outPct` | 13 ÷ (13 + 14) y 18 ÷ (18 + 19), en %. Se calcula con los humanos rivales según el resultado. Las sumas por zona se contrastaron con el oficial el 22 nov 2026. | EV | Club | — |
| % de tiros desde el área*<br>Tiros desde el área* | `box` | (13 + 14) ÷ (13 + 14 + 18 + 19), en %. Hereda el contraste de tiros por zona del 22 nov 2026. | EV | D, H, M, A | Ataque, % de tiros desde el área* |
| Goles de afuera*<br>Goles desde fuera del área* | `outside_goals_exp` | 238 + 239 + 48, total. Contrastado el 22 nov 2026 con goles oficiales y tiros a puerta por zona, incluidos casos con tiros solo de una zona. | EV | R | — |
| Goles en el área*<br>Goles desde dentro del área (goles − goles de afuera)* | `inside_goals_exp` | `goals` − `outside_goals_exp` en los partidos con ese contador. Hereda su contraste del 22 nov 2026. | EV | R | — |
| Goles al primer toque*<br>Goles con remate al primer toque* | `first_time_goals_exp` `ftg90` | 128, total en R y por 90 en A. Dentro de los goles oficiales en el contraste del 22 nov 2026. | EV | R, A | — |
| Goles pierna mala*<br>Goles con la pierna mala* | `weak_foot_goals_exp` | 131, total. Dentro de los goles oficiales el 22 nov 2026. | EV | R | — |
| Goles tras palo*<br>Goles que entraron después de pegar en el palo* | `post_goals_exp` | 136, total. Dentro de los goles oficiales el 22 nov 2026. | EV | R | — |
| Penales tirados* (sin confirmar)<br>Estimación de penales tirados. Dato sin confirmar.* | `penalties_taken_exp` | 203, total. Casos escasos en el contraste del 22 nov 2026. | ES | R | — |
| Goles de penal* (sin confirmar)<br>Estimación de goles de penal. Dato sin confirmar.* | `penalty_goals_exp` | 46, total. Casos escasos en el contraste del 22 nov 2026. | ES | R | — |
| Goles de cabeza* (sin confirmar)<br>Estimación de goles de cabeza. Dato sin confirmar.* | `headed_goals_exp` | 125, total. Sin casos para contrastar el 22 nov 2026. | ES | R | — |
| 2ª asist.*<br>Segundas asistencias (el pase previo a la asistencia)*<br>2ª asistencias*<br>2ª asist. por 90 min*<br>Segundas asistencias por 90 min* | `second_assists_exp` `second_assists_exp_p90` `ast2_90` | 115, total o por 90 según la vista. Sin campo oficial equivalente. | ES | R, D, M, A | Ataque, Segundas asistencias por 90 min* |
| Regates*<br>Regates completados*<br>Regates por 90 min*<br>Regates completados por 90 min* | `dribbles_exp` `dribbles_exp_p90` `dribbles_p90` | 174, total o por 90. La comunidad informó una coincidencia con la pantalla del juego. El contraste propio quedó pendiente el 22 nov 2026. Sin intentos de regate disponibles para calcular un %. | ES | R, CC, C, P, E, D, M | Ataque, Regates por 90 min* |
| Rivales superados*<br>Rivales superados por 90 min* | `beats_exp` `beats_exp_p90` `beats90` | 112, total o por 90. El 22 nov 2026 se verificó que incluye al subconjunto de filigranas (38). | EV | R, P, H, E, D, M, A | Ataque, Rivales superados por 90 min* |
| Filigranas*<br>Veces que superó a un rival con una filigrana.* | `skill_beats_exp` | 38, total. El 22 nov 2026 se comprobó la relación de subconjunto con 112. La prueba no identifica por sí sola la acción concreta del 38. | ES | R | — |
| Córners*<br>Córners lanzados* | `corners_taken_exp` | 145, total. El contraste del 22 nov 2026 lo observó junto al 117 cuando hubo asistencia de córner. Falta conciliar el volumen total. | ES | R | — |
| Más goles en un partido | `max_goals_match` | Máximo de `goals` por partido. | O | D | — |
| Partidos con al menos tres goles | `hat_tricks` | Cuenta de partidos con al menos tres goles del jugador. | O | D | — |
| Racha goleadora | `longest_scoring_streak` | Mayor número de partidos jugados consecutivos con al menos un gol, en PJ. | O | D | — |
| Ataque frente a su posición | `attack` | Índice compuesto de los datos de Ataque enumerados aquí y en Cuidar el balón y Disciplina. | ES | M, E, H, D | Criterio propio |

## Pase

EA incluye los centros en sus pases oficiales. Las categorías experimentales de dirección y distancia usan sus propios contadores y pueden discrepar de ese total.

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Pases intentados<br>Pases<br>Precisión de pase<br>Pases intentados (completados + fallados) | `pass_attempts` | EA `passattempts`, total de intentos, incluidos centros. | O | R, D, B | Pase, denominador de Precisión de pase |
| Pases fallados | `passes_failed` | `pass_attempts` − `passes_made`, total, incluidos centros. | O | R | — |
| Pases completados<br>Pases | `passes_made` | EA `passesmade`, total, incluidos centros. En Partidos aparece junto a los intentos. | O | R, A, H, D | Pase, como tasa y numerador de precisión. Denominador de Cuida el balón* |
| Pases completados por 90 min<br>Pases por 90 min<br>Pases completados<br>pasa el balón | `passes_made_p90` `passes_p90` `pass90` | `passes_made` por 90. | O | R, C, P, H, E, A, M, Club | Pase, Pases completados por 90 min |
| Precisión de pase | `pass_accuracy_pct` `pass_pct` | `passes_made` ÷ `pass_attempts`, en %. | O | R, CC, C, P, B, H, D, M, A, Club | Pase, Precisión de pase |
| Precisión de pase<br>Precisión de pase frente a su posición<br>Precisión de pase · jugador / promedio | `pass_idx` `group_pass_pct` | Índice P/CC de precisión y referencia del grupo. | O | P, CC, D | Pase recalcula su propio índice |
| Pases hacia adelante completados* | `forward_passes_ok_exp` `fwd90` | 30, por 90 en A. La suma de direcciones 30 + 32 + 34 se contrastó con `passesmade` el 22 nov 2026. | EV | A | Pase, numerador de acierto hacia adelante |
| % de pases completados hacia adelante* | `forward_share_pct_exp` | 30 ÷ (30 + 32 + 34), en %. El 22 nov 2026 se contrastó la suma de direcciones con `passesmade`. | EV | R | — |
| % de acierto en pases hacia adelante*<br>Pases hacia adelante acertados* | `forward_pass_pct_exp` `forward_passes_failed_exp` `fwd_pct` | 30 ÷ (30 + 31), en %. El contraste del 22 nov 2026 cubre los completados por dirección, con la interpretación del 31 pendiente. | ES | R, CC, H, E, D, M, A, Club | Pase, % de acierto en pases hacia adelante* |
| Pases hacia atrás*<br>Pases hacia atrás completados* | `backward_passes_ok_exp` | 32, total. La suma de direcciones se contrastó con `passesmade` el 22 nov 2026. | EV | R | — |
| Pases a los lados*<br>Pases hacia los lados completados* | `sideways_passes_ok_exp` | 34, total. Mismo contraste con `passesmade` el 22 nov 2026. | EV | R | — |
| Pase hacia atrás %*<br>Pases hacia atrás completados ÷ intentados* | `backward_pass_pct_exp` `backward_passes_failed_exp` | 32 ÷ (32 + 33), en %. Pendiente de corroborar el contador de fallos. | ES | R | — |
| Pase a los lados %*<br>Pases hacia los lados completados ÷ intentados* | `sideways_pass_pct_exp` `sideways_passes_failed_exp` | 34 ÷ (34 + 35), en %. Pendiente de corroborar el contador de fallos. | ES | R | — |
| Pase corto %*<br>Porcentaje de pases cortos intentados que completó.* | `short_pass_pct_exp` `short_passes_ok_exp` `short_passes_failed_exp` | 24 ÷ (24 + 25), en %. En el contraste del 22 nov 2026 la suma de completados por distancia discrepó de 215 incluso contando los centros. | ES | R | — |
| Pase medio %* | `medium_pass_pct_exp` `medium_passes_ok_exp` `medium_passes_failed_exp` | 26 ÷ (26 + 27), en %. Mismo límite de la prueba por distancia. | ES | R | — |
| Pase largo %*<br>Porcentaje de pases largos intentados que completó.*<br>% de acierto en pases largos*<br>Pases largos completados* | `long_pass_pct_exp` `long_passes_ok_exp` `long_passes_failed_exp` `long_pct` | 28 ÷ (28 + 29), en %. Mismo límite de la prueba por distancia. | ES | R, E, D, M, A | Pase, % de acierto en pases largos* |
| Filtrados*<br>Pases filtrados completados*<br>Pases filtrados*<br>Filtrados por 90 min*<br>Pases filtrados por 90 min* | `through_passes_exp` `through_passes_exp_p90` `through_p90` `thr90` | 152, total o por 90 según la vista. Sin total oficial equivalente. | ES | R, CC, C, P, H, E, D, M, A | Pase, Pases filtrados por 90 min* |
| Asist. filtradas*<br>Asistencias con pase filtrado* | `through_ball_assists_exp` | 118, total. Contrastado como subconjunto de las asistencias oficiales el 22 nov 2026. | EV | R | — |
| Asist. de córner*<br>Asistencias desde un córner* | `corner_assists_exp` | 117, total. Contrastado el 22 nov 2026 contra asistencias oficiales y la presencia del 145. | EV | R | — |
| Centros completados* | `cross_ok90` `crosses_ok_exp` | 36, por 90 en A. Incluye centros a balón parado según el mapeo. | ES | A | — |
| % de centros completados*<br>Centros completados %*<br>Centros acertados* | `cross_pct_exp` `cross_pct` `crosses_failed_exp` | 36 ÷ (36 + 37), en %. El 36 incluye balón parado y el 37 solo fallos en juego abierto, lo que sesga el % al alza. | ES | R, CC, D, A | — |
| Primer toque*<br>Pases al primer toque*<br>Pases al primer toque por 90 min* | `first_time_passes_exp` | 143, total o por 90. Sin dato oficial equivalente. | ES | R, E, M | Pase, Pases al primer toque por 90 min* |
| Cambios de frente* | `switches_exp` | 144, total. Sin dato oficial equivalente. | ES | R | — |
| Pases de lujo*<br>Pases de lujo (taco, rabona…)* | `flair_passes_exp` | 147, total. Sin dato oficial equivalente. | ES | R | — |
| Malos pases* (sin confirmar) | `bad_passes_exp` | 151, total. Sin dato oficial equivalente. | ES | R | — |
| Pases a fuera de juego*<br>Pases a un compañero en fuera de juego*<br>Pases a fuera de juego por 90 min* | `offside_passes_exp` | 153, total o por 90. Se atribuye al pasador. Sin dato oficial equivalente. | ES | R, M | Pase, Pases a fuera de juego por 90 min* |
| Avisos «debió pasar a otro»* | `should_have_passed_exp` | 182, total. El mapeo lo asocia a un pase tras el que había una opción mejor. Falta cotejar avisos individuales con el juego. | ES | R, B | Pase, parte del denominador de mejores decisiones |
| % de pases con aviso «debió pasar a otro»* | `should_have_passed_pct_exp` `worse` `worseIdx` `worsePct` | 182 ÷ `pass_attempts`, en %, y en B además índice sobre la referencia. La familia de avisos puede sumar más que los intentos de pase. | ES | R, B, Club | — |
| % de mejores decisiones de pase* | `best_option_pct_exp` `best_option_exp` | 177 ÷ (177 + 182), en %. Proporción de esos dos tipos de avisos; la prueba del 22 nov 2026 no confirmó que exista un aviso por pase intentado. | ES | R, CC, E, M | Pase, % de mejores decisiones de pase* |
| Pase frente a su posición | `passing` | Índice compuesto de los datos de Pase indicados en esta sección. | ES | M, E, H, D | Criterio propio |

## Cuidar el balón

Para B y M, «toque» aproxima la exposición como pase completado + conducción*. En A el denominador usa intentos de pase + conducciones* para que fallar un pase no penalice la precisión y eleve también la tasa de pérdidas. Una misma posesión puede contener una conducción y un pase.

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Conducciones*<br>Conducciones con el balón*<br>Conducciones por 90 min*<br>Conducciones con el balón por 90 min*<br>conduce el balón* | `carries_exp` `carries_exp_p90` | 97, total o por 90 con los segundos de los registros observados. Sin dato oficial equivalente. | ES | R, P, B, H, E, D, M | Ataque, Conducciones por 90 min*. También exposición de Cuida el balón* |
| Balones perdidos*<br>Pérdidas* | `possession_lost_exp` | 105 + 106 + 107, total. Sin equivalente oficial. | ES | R, D | Cuida el balón*, numerador de Pérdidas por toque* |
| Balones perdidos por 90 min*<br>Balones perdidos por 90 min* (menos es mejor)<br>Pérdidas por 90 min*<br>pierde balones* | `possession_lost_exp_p90` `lost_p90` | `possession_lost_exp` por 90. | ES | R, CC, C, H | — |
| Pérdidas por toque* | `loss` `lossIdx` | `possession_lost_exp` ÷ (`passes_made` + `carries_exp`). B muestra también el índice 100 × tasa ÷ referencia de los demás. | ES | P, B, H, M, Club | Cuida el balón*, Pérdidas por toque* |
| Pérdidas por oportunidad*<br>Pocas pérdidas por oportunidad* | `lost_touch` | `possession_lost_exp` ÷ (`pass_attempts` + `carries_exp`), por oportunidad. Se llama distinto de «Pérdidas por toque*» porque usa los pases intentados y no los completados. | ES | A | — |
| Amarra y la pierde* | `fb_use_the_ball_exp` | 212, total. El 2 dic 2026 se replicó con rivales su relación con pérdidas y conducciones, más que con pases fallados. Falta comprobar el aviso y su significado al jugar. | ES | R | Cuida el balón*, numerador de «Amarra y la pierde» por toque* |
| Amarra y la pierde por 90 min* | `use_the_ball_p90_exp` | 212 por 90 en partidos con ese contador y conducciones. Mismo límite de verificación. | ES | R | — |
| Amarra y la pierde /100 toques*<br>«Amarra y la pierde» por toque*<br>Amarra y la pierde por toque* | `use_the_ball_touch_exp` | 212 ÷ (pases completados + conducciones). Ranking multiplica por 100. Mismo límite de verificación. | ES | R, P, M | Cuida el balón*, «Amarra y la pierde» por toque* |
| Conducciones por pase*<br>Conducciones por pase completado* | `retention` | Conducciones (97) ÷ pases completados. B muestra el índice frente a los demás de su posición o arquetipo. | ES | B | — |
| Peligro por toque* | `danger` | (Tiros + 2 × goles + 2 × asistencias + filtrados* + rivales superados* + segundas asistencias*) ÷ (pases completados + conducciones*). En B también se compara como índice. Indicador propio de producción ofensiva. | ES | B, Club | — |
| Creación por toque* | `creation` | (Pases filtrados completados* + rivales superados*) ÷ (pases completados + conducciones*). Se agregan solo actuaciones con ambos contadores y toques. B muestra el índice y las tasas por 100 toques. | ES | B | — |
| Toques aproximados por 90 min* | `touches90` | (Pases completados + conducciones*) por 90. Tamaño del punto en B. | ES | B | — |
| Puntos del equipo · más / menos conducciones por pase* | `hiPts` `loPts` `hiN` `loN` | Puntos de equipo por partido por encima de la mediana propia o hasta ella, con recuento por grupo. En «Ver los números» se muestran también los puntos de los grupos altos y bajos por actuación, con el tamaño de cada grupo. | ES | B | — |
| Cuida el balón* | `ballcare` | Índice compuesto de pérdidas y avisos 212 por toque, frente a compañeros de la posición. | ES | M, P, H, D | Criterio propio |

## Defensa

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Entradas intentadas por 90 min<br>va a cortar (entradas intentadas) | `tackle_attempts` | EA `tackleattempts`. Total de intentos en origen y tasa por 90 en H. En Defensa sin balón se divide por los minutos observados y se muestra el índice frente a la posición. | O | H, E, D, Defensa sin balón | Defensa, denominador de % de entradas ganadas |
| Entradas ganadas<br>Entradas | `tackles_made` | EA `tacklesmade`, total en R y D. | O | R, D, H, A | Defensa, numerador del % y de la tasa por 90 |
| Entradas ganadas por 90 min<br>Entradas ganadas | `tackles_made_p90` `tackles_p90` `tk90` | `tackles_made` por 90. | O | R, CC, C, P, H, M, A, Club | Defensa, Entradas ganadas por 90 min |
| % de entradas ganadas | `tackle_success_pct` `tackle_pct` `tk_pct` | `tackles_made` ÷ `tackle_attempts`, en %. E usa un mínimo de intentos al evaluar al equipo. Defensa sin balón exige 10 intentos del jugador y 10 de la referencia. | O | R, CC, C, P, H, E, D, M, A, Club, Defensa sin balón | Defensa, % de entradas ganadas |
| Entradas fallidas<br>Pocas entradas fallidas | `tk_fail90` | (`tackle_attempts` − `tackles_made`) por 90. Usa los campos de EA; el contador 1 no coincide con esa resta. | O | A | — |
| Entradas ganadas por 90 min<br>Entradas por 90 min vs. su posición<br>Entradas ganadas por 90 min · jugador / promedio | `tackles90_idx` `tackles90` `group_tackles90` | Índice P/CC de entradas ganadas por 90 y valores de jugador y referencia. | O | CC, P, D | Defensa recalcula su propio índice |
| Entradas de pie*<br>Entradas de pie ganadas*<br>Barridas*<br>Entradas con barrida ganadas* | `standing_tackles_exp` `sliding_tackles_exp` | 229 y 230 respectivamente, totales. El 16 nov 2026 se contrastó el 229 con entradas ganadas oficiales y el 22 nov 2026 la suma con el código 0, contrastado a su vez con el oficial. | EV | R | — |
| Intercep.*<br>Intercepciones*<br>Intercep. por 90 min*<br>Intercepciones por 90 min* | `interceptions_exp` `interceptions_exp_p90` `interceptions_p90` `int90` | 6, total o por 90. Sin campo oficial equivalente. Defensa sin balón muestra el índice frente a la posición. | ES | R, CC, C, P, H, E, D, M, A, Club, Defensa sin balón | Defensa, Intercepciones por 90 min* |
| Intercep. por 90 min*<br>Intercepciones por 90 min vs. su posición* | `interceptions90_idx_exp` | Índice P/CC de intercepciones por 90. | ES | P, CC | Defensa recalcula su propio índice |
| Recup.*<br>Posesiones recuperadas*<br>Recuperaciones*<br>Balones recuperados*<br>Recup. por 90 min*<br>Posesiones recuperadas por 90 min*<br>Recuperaciones por 90 min* | `possession_won_exp` `possession_won_exp_p90` `recoveries_p90` `won90` | 108 + 109 + 110, total o por 90. Sin campo oficial equivalente. | ES | R, CC, C, P, H, D, M, A, Club | Defensa, Recuperaciones por 90 min* |
| Recuperaciones en zona defensiva*, media* y de ataque*<br>Dónde recupera el balón* | `possession_won_def_exp` `possession_won_mid_exp` `possession_won_att_exp` | 108, 109 y 110 respectivamente, por 90. En Sin balón, índice frente a la posición, que exige que la referencia haga al menos 5 recuperaciones en los minutos del jugador. En D, una cancha por posición con 5 partidos o más, el promedio de los demás en esa posición (compañeros y rivales) y el reparto en %. En Partidos, el conteo. Sin campo oficial equivalente. | ES | D, Sin balón | — |
| Balones quitados*<br>Veces que le quitó el balón al rival*<br>Balones quitados por 90 min*<br>Balones quitados al rival por 90 min* | `dispossessed_exp` `dispossessed_exp_p90` | 158, total o por 90. Sin campo oficial equivalente. | ES | R, M | Defensa, Balones quitados por 90 min* |
| Duelos aéreos ganados*<br>Duelos aéreos ganados por 90 min* | `aerial_duels_won_exp` `aerial_duels_won_exp_p90` | 265 + 266, total o por 90. Sin campo oficial equivalente. | ES | R, CC, P, H, M, Club | Defensa, Duelos aéreos ganados por 90 min* |
| Aéreos en ataque*<br>Duelos aéreos ganados atacando*<br>Duelos aéreos ganados en ataque*<br>Aéreos ganados en ataque* | `aerial_won_att_exp` `aerAtt90` | 265, total o por 90 en A. Sin campo oficial equivalente. | ES | R, D, A | Defensa lo usa dentro del total de duelos aéreos |
| Aéreos en defensa*<br>Duelos aéreos ganados defendiendo*<br>Duelos aéreos ganados en defensa*<br>Aéreos ganados en defensa* | `aerial_won_def_exp` `aerDef90` | 266, total o por 90 en A. Sin campo oficial equivalente. | ES | R, D, A | Defensa lo usa dentro del total de duelos aéreos |
| Centros bloqueados* | `crosses_blocked_exp` | 156, total. Se refiere a centros; sin campo oficial equivalente. | ES | R | — |
| Córners concedidos* | `corners_conceded_exp` | 10, total. Sin campo oficial equivalente. | ES | R | — |
| Una acción defensiva más por jugador y por 90 min* · cambio en puntos<br>Una acción defensiva más por jugador y por 90 min* · cambio en goles recibidos | `defVol` | (Entradas intentadas + intercepciones*) por 90 de jugadores de campo. E mide el cambio estimado en el resultado por cada unidad adicional. | ES | E | — |
| Defensa frente a su posición | `defense` `defenseGk` | Índice compuesto de Defensa en minutos de campo y de Arquero en los de portería. | ES | M, E, H, D | Criterio propio |

## Arquero

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Atajadas<br>Arquero · Atajadas por 90 min | `saves` `saves90` | EA `saves`, total en R/D o por 90 en M/A. | O | R, D, M, A | Defensa en portería, Atajadas por 90 min y % de atajadas |
| Goles recibidos<br>Pocos goles recibidos<br>Arquero · Goles recibidos por 90 min | `goals_conceded` `goals_conceded90` | EA `goalsconceded` del jugador. Total en D y por 90 en A/M. | O | D, M, A | Defensa en portería, Goles recibidos por 90 min y denominador de % de atajadas |
| % Atajadas<br>Atajadas %<br>% de atajadas<br>Arquero · % de atajadas<br>Arqueros: atajadas / (atajadas + goles recibidos) | `save_pct` | `saves` ÷ (`saves` + `goals_conceded`), en %. Ranking cuenta las actuaciones de arquero. | O | R, CC, M, A | Defensa en portería, % de atajadas |
| % Atajadas<br>% Atajadas vs. arqueros | `save_idx` | Índice P/CC del porcentaje de atajadas. | O | CC, P | Defensa recalcula su propio índice |
| Vallas invictas<br>Vallas<br>Vallas invictas (defensa + arquero) | `clean_sheets` `clean_sheets_def` | Suma de EA `cleansheetsdef` y `cleansheetsgk`. | O | R, P | Defensa usa solo la variante de arquero |
| Valla invicta<br>Arquero · Vallas invictas por partido | `clean_sheets_gk` | EA `cleansheetsgk`. Indicador en D o suma ÷ actuaciones de arquero en M. | O | D, M | Defensa en portería, Vallas invictas por partido |
| At. reflejo<br>Atajadas de reflejo | `reflex_saves` | EA `reflexSaves`, total cuando está disponible. | O | R | — |
| At. estirada<br>Atajadas en estirada | `ball_dive_saves` | EA `ballDiveSaves`, total cuando está disponible. | O | R | — |
| At. desviadas<br>Atajadas desviando el balón | `parry_saves` | EA `parrySaves`, total cuando está disponible. | O | R | — |
| At. puños<br>Atajadas con los puños | `punch_saves` | EA `punchSaves`, total cuando está disponible. | O | R | — |
| At. centros<br>Centros atajados | `cross_saves` | EA `crossSaves`, total cuando está disponible. | O | R | — |
| At. buena dirección<br>Atajadas que dejan el balón en buena dirección | `good_direction_saves` | EA `goodDirectionSaves`, total cuando está disponible. | O | R | — |

## Disciplina

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Rojas<br>Tarjetas rojas<br>Rojas por partido | `red_cards` | EA `redcards`, total o por partido en CC. El indicador experimental 96 se contrastó con este campo, pero la métrica usa el oficial. | O | R, CC, D, E, M | Juego limpio, coeficiente por roja en `BEST_CRITERIA` |
| Amarillas*<br>Tarjetas amarillas* | `yellow_cards_exp` | 95 + 213, total. Sin campo oficial equivalente. La vista de rivales usa el mismo mapeo. | ES | R, D, E, M | Juego limpio, coeficiente por amarilla en `BEST_CRITERIA` |
| Faltas*<br>Faltas cometidas*<br>Pocas faltas cometidas*<br>Faltas por 90 min*<br>Faltas cometidas por 90 min*<br>comete faltas* | `fouls_exp` `fouls_exp_p90` `fouls90` | 2 + 3, total o por 90. Sin campo oficial equivalente. | ES | R, CC, H, D, M, A, Club | Juego limpio, coeficiente por falta en `BEST_CRITERIA` |
| Faltas recibidas*<br>Faltas que le hicieron*<br>Faltas recibidas por 90 min* | `fouls_won_exp` `fwon90` | 4, total o por 90. Se atribuye a quien recibió la falta. | ES | R, P, E, D, M, A | Ataque, Faltas recibidas por 90 min* |
| Penales cometidos* | `penalties_conceded_exp` | 94, total. Estimación basada en avisos, con el cotejo en el juego pendiente. | ES | R, M | Juego limpio, coeficiente por penal en `BEST_CRITERIA` |
| Fuera de juego*<br>Veces en fuera de juego (tiende a contar de menos)* | `offsides_exp` | 104, total. Se atribuye al jugador en posición adelantada; tiende a contar de menos. | ES | R | — |
| Juego limpio | `fairplay` | Índice de sanciones por 90 min frente al promedio de la clasificación, con ajustes por partido. Menos sanciones elevan el índice. | ES | M, E | Criterio propio. Los coeficientes de roja, amarilla, penal y falta figuran en `BEST_CRITERIA` |

## Ubicación

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Fuera de posición %*<br>% de avisos fuera de posición*<br>% de avisos fuera de posición* (menos es mejor)<br>Fuera de posición*<br>Pocas acciones fuera de posición*<br>sale de posición* | `out_of_position_pct_exp` `oop_pct` `out_of_position_exp` `in_position_exp` | 219 ÷ (219 + 111), en %. M solo usa minutos de campo. El 22 nov 2026 se verificó 219 contra la suma 99–103. El contraste confirma el total de avisos, con la interpretación del 111 pendiente. Mide la proporción de avisos. | ES | R, CC, C, H, E, D, M, A | Ubicación*, mediante `POSITIONING_SPEC` |
| Muy fuera de posición* | `out_of_position_severe_exp` | 102 + 103, total. Son dos componentes del total 219; el contraste del 22 nov 2026 no distingue su gravedad individual. | ES | R | — |
| Avisos del nivel más grave por 90 min*<br>Avisos del nivel más grave por 90 min* (menos es mejor)<br>Avisos del nivel más grave por estar fuera de posición* | `oop_sev3_p90_exp` `oop_sev3_p90` `out_of_position_sev3_exp` | 101 por 90 en R/C/CC y total en D. Es el nivel 3 de la vista. `out_of_position_severe_exp` usa otros dos códigos. El contraste agregado no confirma que 101 sea el aviso más grave del juego. | ES | R, CC, C, D | — |
| Ubicación* | `positioning` | Índice de la proporción de avisos fuera de posición frente a sus pares de campo. | ES | M, E | Criterio propio |

## Contexto del partido

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Jugador | `person_name` | Identidad local que agrupa cuentas EA (`playerId`); se muestra con las plataformas registradas cuando procede. | O | R, CC, C, P, D | Identidad para agrupar |
| PJ<br>Partidos<br>Partidos jugados (capturados) | `matches` `games_played` | Cuenta de partidos distintos capturados en el rango. En «En este club, según EA» usa `gamesPlayed` de `members/stats` y puede incluir más partidos. | O | R, CC, C, P, D | Mínimo de elegibilidad y ajuste por muestra |
| V-E-D<br>Res.<br>Resultado | `wins` `draws` `losses` `outcome` | Resultado EA a partir de `wins`, `ties` y `losses`. Cuenta de victorias, empates y derrotas o resultado del partido. | O | R, C, D, H, E | Impacto, a través de puntos |
| % Vic.<br>Porcentaje de partidos ganados<br>% Victorias | `win_pct` | Victorias ÷ partidos jugados, en %. | O | R, CC, C, P | — |
| Presencia %<br>Presencia<br>Partidos jugados / partidos del club en el rango filtrado | `attendance_pct` | Partidos jugados ÷ partidos del club que entran en el filtro, en %. | O | R, CC, D | Elegibilidad por proporción de partidos |
| Min.<br>Minutos<br>Minutos jugados (tiempo de juego) | `minutes_played` `minutes` `seconds_played` | EA `secondsPlayed` ÷ 60. Tiempo del reloj del juego, con redondeo de presentación. | O | R, CC, P, D | Exposición de tasas y ponderación por minutos |
| ↑ Entró …'<br>↓ Salió …' | `game_time` `in` `out` | EA `gameTime` y `secondsPlayed`. Entrada si su diferencia excede un minuto. Salida si el final individual precede al mayor `gameTime` registrado en más de un minuto. Se muestra el minuto redondeado. Deducción sin registro explícito de sustitución. | ES | D, Partidos | — |
| Abandonos<br>Partidos abandonados o cortados antes de tiempo<br>Abandonado | `incomplete_matches` `incomplete` `winner_by_dnf` | EA `winnerByDnf` o final observado por debajo del 90 % del reloj según la vista. Total en Ranking, etiqueta en detalle. El marcador asignado por EA se conserva. | O | R, D, Partidos | Ponderación del partido por minutos |
| Posiciones<br>Posiciones jugadas<br>Posición<br>Pos. | `main_position` `position` `roles` | EA `pos`. Ranking muestra el porcentaje de los minutos por posición. EA informa cuatro posiciones, sin puesto concreto ni lado. | O | R, P, D, A | Selección de pares, rotación y defensa de arquero |
| Arquetipo<br>Arquetipos jugados | `archetype_id` | EA `archetypeid`. Nombres oficiales del juego, correspondencia de códigos de la comunidad; hay códigos sin confirmar. | O | P, D, B, A | Distribuye el peso de Ataque y Defensa mediante `ARCH_SPLIT` |
| Actuaciones de referencia | `group_rows` | Número de registros del grupo de posición o arquetipo para el índice P. Con pocos registros el promedio es menos confiable. | O | P | — |
| Media del Pro<br>Media del Pro, día a día<br>Media del Pro al inicio del registro<br>Media actual del Pro | `pro_overall` | EA `proOverall` de `members/stats`. Ranking toma la última observada para cada arquetipo y puede mostrar la media actual del club si faltan las de partido. En la serie se usa la foto diaria. | O | R, CC, E, D | Factor de nivel apagado (`LEVEL_FACTOR_ON`) |
| Perfil | `profile_match_pct` `others_matches` | Similitud de sus tasas de goles, asistencias, tiros, pases completados, entradas ganadas, atajadas, intercepciones* y regates* por 90 con las de otros jugadores por posición. Se normaliza la distancia por la dispersión de cada rasgo y se reparte la similitud entre posiciones hasta sumar 100 %. Requiere suficientes registros de otros jugadores. | ES | D | — |
| Altura<br>Posición favorita | `pro_height` `favorite_position` | EA `proHeight` en cm y `favoritePosition` como categoría del perfil. | O | D | — |
| Jugadores del club por partido<br>Jugadores del club en cancha, en promedio | `avg_team_size` | Media del número de humanos propios en los registros observados. | O | R | La fórmula usa el recuento de cada partido |
| Humanos del club<br>Jugadores del club | `team_size` | Cuenta de humanos en `players[club propio]`. En C forma grupos por cantidad y en E sirve también de control. | O | C, H, E, Partidos | Ajuste por humanos y grupos de Impacto y MVP |
| Humanos rivales<br>Jugador humano del rival<br>Jugadores humanos del rival | `opponent_humans` | Cuenta de humanos en `players[rival]`. Ausente cuando EA omite la lista del rival. | O | C, H, E, Partidos, Club | MVP ajustado |
| Nivel medio del rival<br>Nivel del rival | `avg_opponent_skill` `opponent_skill_rating` | EA `skillRating` en `clubs/overallStats`, puntos de nivel. Media de rivales con dato para el resumen. La consulta se hace al capturar. | O | R, CC, E, D, Partidos, Club | Factor de dificultad, junto con el nivel propio |
| Diferencia media de nivel con el rival<br>Nivel del rival menos el nuestro<br>Rival superior<br>Rival parejo<br>Rival inferior | `avg_skill_gap` `skillGap` `club_skill_rating` | Nivel del rival − último nivel conocido del club antes de ese partido (`clubSkillAt`): el anotado al capturar un partido anterior o el de una foto diaria, el más reciente. Los partidos de antes de la migración 040 solo tienen la foto (≈). Sin una lectura anterior, no hay diferencia. El nivel del rival se lee después del partido. Superior o inferior: más de `RIVAL_EVEN_GAP` puntos. La media cuenta una vez cada partido con los dos niveles. | O | R, CC, C, H, E, D, Partidos, Club | Factor de dificultad (`difficultyOf`) |
| División<br>Div.<br>División del club<br>Primera división registrada<br>División del rival | `club_division` `opponent_division` | EA `currentDivision` de la foto cercana al partido. `resolveDivision` interpreta las dos escalas con los ascensos y descensos; sin contexto suficiente queda sin dato. La división del rival se captura solo en partidos recientes. | O | C, D, Partidos, Club | Factor de división configurado con `DIV_STEP` en cero |
| Tipo<br>Liga<br>Play-off<br>Amistoso | `match_type` | Categoría con que se consulta `clubs/matches`. | O | C, D, Partidos | Amistosos con ponderación propia |
| Marcador<br>Goles a favor<br>Goles en contra<br>goles recibidos<br>Goles recibidos por partido<br>Goles a favor y en contra por partido | `goals_for` `goals_against` | EA `clubs.goals` y `clubs.goalsAgainst`. Goles del equipo por partido o promedios en H. El marcador puede venir asignado por abandono. | O | H, E, D, Partidos, Club | — |
| Dif. goles<br>Dif. de goles<br>Dif. de goles por partido<br>Goles a favor menos en contra en los partidos que jugó | `goal_diff` | `goals_for` − `goals_against`, suma sobre los partidos del jugador o por partido en CC. | O | R, CC, D | — |
| puntos del equipo<br>Puntos por partido<br>Pts/partido | `POINTS_OF` | 3 por victoria, 1 por empate, 0 por derrota. En B/H/E y en los grupos de CM se expresan como promedio por partido. | O | B, H, E, Club | Impacto, como proporción de puntos posibles |
| Impacto en el equipo | `impact` | Diferencia con y sin el jugador en los puntos menos los esperados (`expectedPoints`, por la diferencia de nivel con el rival, acotados a 0–3), como porcentaje de los puntos posibles, desde su primera aparición en el filtro. Compara equipos con igual número de humanos en ventanas móviles de 20 partidos. Su peso base de 5 crece hasta 15 partidos equivalentes. | O | M | Criterio propio |
| Goles por jugador humano en 90 min | `goals` `seconds_played` | Goles de los humanos rivales de cada posición por 90 de juego acumulado. Se requiere la lista de humanos rivales. | O | Club | — |
| De humanos rivales<br>De la IA rival<br>IA | `humanGoals` `aiGoals` | Suma de goles de los humanos de ese equipo y diferencia con el marcador. Se muestran totales, proporción de los recibidos o promedio por partido según el panel. Se excluyen abandonos. La diferencia puede incluir autogoles. | O | Club, Partidos | — |
| Racha más larga sin perder<br>Invicto actual | `longest_unbeaten_streak` `current_unbeaten_streak` | Mayor tramo histórico y tramo final de partidos jugados sin derrota, en PJ. | O | D | — |

## Resultados de alineación, grupos y aporte

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| PJ<br>V-E-D<br>GF–GC por partido | `n` `w` `d` `l` `gf` `ga` | Cuenta una vez cada partido con resultado válido. Muestra partidos, victorias, empates y derrotas, y promedios de goles a favor y en contra, según la vista. | O | A, CM, D | — |
| Frente a lo esperado<br>Pts/partido frente a lo esperado | `over` `se` | Media de los puntos observados (3/1/0) menos los esperados para la diferencia de nivel con el rival. La expectativa se ajusta con una regresión lineal del club filtrado, con al menos 10 partidos con los dos niveles y variación en la diferencia. Si falta alguno de los dos niveles o la pendiente es cero, se usa el promedio del club. La predicción se acota a 0–3 puntos. ± es el error típico de las diferencias y se omite con menos de dos partidos. | O | A, CM, D | — |
| Nivel medio del rival | `sk` `gap` `meanSk` | Promedio del nivel rival en el grupo. Para partidos sin nivel conocido se usa la media de los niveles disponibles en los partidos completos del filtro. Entre paréntesis, la diferencia media con el nivel del club. | O | CM | — |

- **Alineación sugerida.** Cuenta los partidos con exactamente los humanos ubicados y en sus posiciones generales. Con menos de cinco, muestra también parejas que alcanzan cinco partidos en esas posiciones. Otros humanos pueden haber jugado con esas parejas. [`lineupResults`](../dashboard/calc.js)
- **Resultados por grupo de compañeros.** Agrupa por personas, con opción de distinguir su posición. Cada persona del grupo juega 60 minutos o más. Se excluyen los partidos incompletos y los grupos con menos de tres partidos. [`findCombosData`](../dashboard/calc.js)
- **Su aporte.** Separa los partidos en los que el jugador marca, asiste o supera su media de calificación de los que no, en total, por posición y por arquetipo. La posición y el arquetipo se toman del registro con más minutos en ese partido. Si jugó con dos cuentas se suman goles y asistencias y se promedian las calificaciones disponibles mayores que cero. La comparación de calificación usa la media de todos sus partidos del filtro. Se atenúan los grupos con menos de cinco partidos, igual que en Compañeros. [`playerContributionData`](../dashboard/calc.js)

## Cómo se presenta el puntaje

El desglose de Mejor jugador muestra «Índice», «Índice ajustado por partidos», «Nota», «Peso efectivo» y «Puntos que aporta». El índice toma 100 como referencia. Los datos por posición combinan la referencia del encuentro y del historial a partes iguales cuando ambas están disponibles. La calificación usa la referencia histórica. El ajuste por el pase de sus compañeros solo se aplica en la actuación propia. Usa la suma de pases completados dividida por la suma de pases intentados de los demás humanos con tiempo jugado. Se requieren partidos completos, actuaciones de 45 minutos o más con calificación, ambos datos oficiales de todos los compañeros y un total de intentos mayor que cero. La precisión se estandariza dentro de cada posición. Cada posición se activa con 30 filas, 20 partidos y dos personas con 8 filas o más cada una. La pendiente estimada con efecto fijo de persona se limita a entre 0 y 0,5, con un ajuste máximo de ±0,5 puntos de calificación. La calificación de EA, las referencias y los factores conservan el dato original. En cada porcentaje se excluyen las actuaciones sin intentos al calcular el dato del jugador y su referencia, incluidos los minutos y recuentos de esas actuaciones para ese porcentaje. La fórmula acerca a 100 las estimaciones con poca muestra, transforma el índice ajustado en una nota entre 0 y 100 y multiplica por el peso efectivo para cada criterio. La suma es el «Puntaje». [Implementación de `computeBest` y `bestIndices`](../dashboard/calc.js)

| Nombre visible | Clave interna | Origen, cálculo, unidad y límites | Verif. | Vistas | Mejor jugador |
| --- | --- | --- | --- | --- | --- |
| Índice | `idx` | Índice de cada criterio, con referencia 100. | — | M | Entrada de la nota |
| Índice ajustado por partidos | `adj` | Índice acercado a 100 según los partidos ponderados o los grupos comparables de Impacto. | — | M | Entrada de la nota |
| Nota | `score` | 50 + `BEST_NOTE_PER_SD` × (índice ajustado − 100) ÷ dispersión del criterio, acotada entre 0 y 100. El multiplicador incluye `BEST_NOTE_STRETCH` y la dispersión tiene el mínimo de la escala A. | — | M | Se multiplica por el peso efectivo |
| Peso efectivo | `share` | Peso del criterio como porcentaje tras repartir Ataque y Defensa según arquetipos y distribuir el peso de los criterios sin dato. | — | M | Multiplicador de la nota |
| Puntos que aporta | `points` | Nota × proporción de peso efectivo. | — | M | Sumando del puntaje |
| Puntaje<br>Puntaje de mejor jugador por día | `total` | Suma de los aportes de los criterios disponibles. La serie histórica aplica la fórmula a cortes acumulados por fecha. | — | M, E, D | Resultado de la fórmula |
| Distancia al primero<br>Cambio de puntaje en 5 PJ | `total` `previous` | Diferencia con el primer puntaje y cambio frente al puntaje acumulado de hace cinco partidos del club, si el jugador ya cumplía el mínimo. | — | M | Presentación del puntaje |
| Evolución del puntaje<br>Comparar jugadores por criterio | `scoreReviewMatches` `computeBest` | La evolución recalcula el puntaje al acumular cada partido del club. La comparación resta el aporte del segundo jugador al del primero, con opción de recalcular para una posición. Un criterio sin aporte cuenta como cero. | — | M | Presentación de los aportes |
| Coincidencia de puntajes entre mitades (de −1 a 1). Cerca de 1, quienes puntúan alto en una mitad tienden a puntuar alto en la otra | `correlation.r` | Correlación de Pearson entre puntajes de jugadores en partidos impares y pares, para cada escala. Requiere jugadores presentes en ambas mitades y variación suficiente. | — | E | — |
| Mismo orden en los primeros puestos de ambas mitades | `sameOrder` | Si coincide el orden de los primeros grupos de puntaje de ambas mitades, contando posiciones empatadas. | — | E | — |
| Cambio medio del puntaje entre días con partidos (hasta 12 días) | `movement.mean` | Media de cambios absolutos del puntaje acumulado, en puntos, entre días consecutivos con partidos y para jugadores presentes en ambos cortes. | — | E | — |
| Cambios de líder entre días con un único líder | `changes` `compared` | Número de veces que cambia el primer puesto y total de pares de días comparables. Se usan transiciones con una sola persona en el primer puesto en ambos días. | — | E | — |
| Orden y puntajes al último día | `stability.days` | Lista en orden de puntaje en el último corte de cada escala. | — | E | — |

En E, los rótulos de «cambio en» muestran estimaciones con unidades de resultado. Para Ataque y Pase el cambio corresponde a una desviación típica del dato por encima del valor habitual del jugador. En Defensa, Ubicación y Tarjetas se evalúan los incrementos que indica cada rótulo. En particular, los «puntos de tarjetas del equipo*» suman las amarillas* más tres veces las rojas y sirven para la evaluación, mientras Juego limpio usa las sanciones del criterio completo. [Cálculo de la evaluación (`evalItems`)](../dashboard/calc.js)

