# Stats de Clubes FC 27 — contexto del proyecto

Documento de traspaso (handoff) desde un chat de diseño en claude.ai (2026-11-10).
Contiene las decisiones tomadas, los hallazgos verificados y lo que falta. Léelo completo antes de escribir código.

## 1. Objetivo

Guardar **todos los stats de los jugadores de nuestro club de Clubes (Pro Clubs) de EA FC 27**, por partido y en total, y visualizarlos.
- **Uso principal:** decidir quién fue el **mejor jugador de FC 27** antes de que salga FC 28.
- Habrá otros usos después (comparativas, evolución, etc.), por eso se eligió SQL.

## 2. Requisitos acordados con el usuario

- **Captura 100 % automática.** Nadie carga datos a mano, y el colector **no puede depender de la PC del usuario**, porque él no está en todos los partidos.
- **Tipos de partido:** liga (`leagueMatch`), play-off (`playoffMatch`) y amistosos (`friendlyMatch`). Los tres cuentan para el ranking, pero el dashboard debe permitir filtrar por tipo, porque en amistosos el rival puede ser más débil y eso infla los números.
- **Usuarios:** todo el equipo **consulta** el dashboard; nadie escribe.
- **Costo cero (requisito del usuario, 2026-11-11):** todo debe ser **gratis**, sin excepciones.
  - Solo planes gratuitos: GitHub Free con repo público, Supabase Free y GitHub Pages.
  - No activar nada que pueda cobrar: complementos (*add-ons*), cómputo mayor, *spend cap* desactivado ni tarjeta registrada.
  - Ante cualquier opción con costo, preguntar antes.
- **Preferencias del usuario (es programador):**
  - Buenas prácticas, indicando cuáles se aplicaron.
  - Explicar el porqué de las decisiones.
  - Distinguir siempre lo verificado de lo supuesto.
  - Responder en español, con los términos en inglés traducidos entre paréntesis.

## 3. Arquitectura decidida

```
API no oficial de EA ──► Colector (GitHub Actions, cada 30 min) ──► Supabase (Postgres) ──► Dashboard web (link para el equipo)
```

1. **Colector** en Node.js (**≥ 22.18**, lo exige `proclubs-sdk` 0.3.4) con `proclubs-sdk`. Código en `collector/` (TypeScript sin compilar, *type stripping*).
   - Corre en **GitHub Actions** con *cron* (programación periódica) **cada 30 min**.
   - Consulta los 3 tipos de partido.
   - Hace *upsert* (insertar o actualizar) idempotente por `matchId`: correr dos veces no duplica nada.
2. **Almacenamiento:** **Supabase Postgres**, plan gratis.
   - El colector escribe a través de una **interfaz de almacenamiento (patrón Repository)**, para poder cambiar de proveedor sin tocar la lógica.
   - Guardar el **JSON crudo de cada partido** en una columna `jsonb`, además de las tablas normalizadas, para poder reprocesar si EA cambia campos o si se descifra `match_event_aggregate`.
3. **Dashboard:** web estática que lee Supabase con una clave de solo lectura (`anon` + RLS, *Row Level Security*: seguridad a nivel de fila).
   - **Publicado (2026-11-11):** https://pinedas.github.io/proclubs-stats/, en GitHub Pages, gratis. El workflow `pages.yml` despliega la carpeta `dashboard/` en cada push.
   - HTML, CSS y JS sin compilar ni dependencias externas. Lee la API REST de Supabase con `fetch` y la clave **publicable** (`dashboard/config.js`).
   - Pestañas (2026-11-11):
     - **Ranking:** `person_stats`, con podio, columna "Media (EA)" y columnas avanzadas y experimentales.
     - **Por posición** (antes "Por rol"): `relative_stats`, índices relativos a la posición o arquetipo; 100 = promedio del rol.
     - **Comparar:** `person_split_stats`, rival fuerte/débil, tipo de partido, jugadores en cancha y **división** (011).
     - **Duplas:** `pair_stats`, más la tabla **"Con y sin"** (`with_without_stats`, 011): cómo rinde cada jugador con y sin cada compañero. Es una correlación, no una causa.
     - **Partidos.**
     - **Club:** `club_snapshots`.
   - **Vista oculta `#verificacion`:** conciliación EA vs. capturado (`v_reconciliation`) y la antigua pestaña de miembros. Si faltan partidos, aparece un aviso en la cabecera.
   - Detalle por jugador: resumen, relativo a su rol, **posición recomendada**, avanzadas, récords (`person_records`) y gráficos de calificación y de media del Pro.
   - **Sugerencias de Campuzano (compañero de equipo, 2026-11-11), implementadas en 011–013:**
     - **Posición recomendada** (`position_fit`): índice de calificación en cada posición jugada (100 = promedio del club ahí; solo con 3+ PJ) y "parecido de perfil", el reparto en % entre posiciones según la distancia de su perfil por 90 min al de los **demás** jugadores en cada posición.
       - La escala es la dispersión entre perfiles individuales (013). Con la coseno (011) y con la escala entre promedios de posición (012), los resultados con datos reales eran engañosos.
       - Es orientativo y no es la fórmula de "mejor jugador".
     - **División por partido** (`v_player_match_stats.club_division`): sale de la foto diaria `club_snapshots` del mismo día o la anterior. Es **aproximada**, y los partidos previos a la primera foto (2026-11-11) quedan sin dato. EA no da la división del rival.
     - **Química por pases: imposible.** EA no expone quién le pasa a quién. Se reemplazó por "Con y sin".
   - Filtros: tipo de partido, fechas, mínimo de partidos y excluir incompletos.
   - Los archivos se versionan con el commit en `pages.yml` (`__V__`), para no mezclar versiones viejas desde la caché de Pages.
   - Probado en Chrome con los datos del club de prueba.
   - **Migraciones aplicadas en Supabase:** 001–032, cada una verificada después de aplicarla.
   - **v2.41 (2026-11-25, pedido del usuario):** "Con el balón" en Por posición (`renderBallUse`, `ballUseData`): cuadrantes de retención (conducciones*/pase) y peligro por toque (tiros + 2·G + 2·A + filtrados* + superados* + 2ª asist.*, por pase completado + conducción*), índices frente a los demás de la posición (≥ 5 PJ de 45+ min), tamaño = toques/90; tabla con pérdidas por toque y puntos del equipo reteniendo más/menos que su mediana. Fuera de la fórmula. Medido: quienes más retienen (Hecodes98, AlxCampu) son los que más peligro generan; nadie en "amarra sin generar".
   - **v2.44 (2026-11-25, opción A elegida por el usuario entre 3 bocetos):** "Con el balón" con selector del eje vertical (`BALL_Y`, `state.ballY`): peligro por toque, elige un pase peor* (`worseIdx`) y pérdidas por toque* (`lossIdx`); los dos últimos con el eje invertido (arriba = bien) y nombres de cuadrantes propios.
   - **v2.43 (2026-11-25, pedido del usuario):** "Con el balón" → tabla con "Elige un pase peor*" (`should_have_passed_exp` ÷ pases intentados, e índice frente a la posición). **Ojo con el nombre:** el código 182 es "Should have passed elsewhere": sale DESPUÉS de un pase, cuando había un compañero mejor; no mide retener el balón. Por eso no es eje de la gráfica.
   - **v2.47 (2026-11-29, aprobado por el usuario, peso 10 elegido entre 5 y 10): criterio "Cuida el balón*"** (`ballcare` en `BEST_CRITERIA`, `SUB.ballcare`). "Pérdidas por toque*" sale de `SUB.passing` (pesaba ~1,6 % del total) y es un criterio propio; los pesos suman 105. **Motivo del usuario:** hay jugadores que la amarran de más (por trolear o jugar con el rival) y la pierden. Castiga perderla, no conducir. **Simulado antes con datos reales** (copia local del dashboard): ningún puesto cambió; Aston Hecodes98 68,4 → 64,6 (índice de pérdidas 84), Henoxerwtf 63,3 → 62,2, PinedaDS 57,2 → 57,4, X 43,3 → 45,5; CILANTRO AlxCampu 67,5 → 65,8 (82), PinedaDS 52,1 → 52,8 (134), Andresjimene 46,1 → 45,9. **Verificado al revisar:** EA cuenta menos pérdidas (4,6/partido) que pases fallidos (6,1), r 0,21: las pérdidas no se pueden separar en "conduciendo" y "pasando". **Pendiente (opción B):** el código 212 ("use the ball" según la comunidad) se relaciona con las conducciones (r 0,47); podría ser el aviso del juego de "te quedaste con el balón". Sin verificar: el usuario debe compararlo con un partido real.
   - **✅ CONFIRMADO el 2026-11-30 (idea del usuario: mirar otros clubes entre la temporada 1 y la 2): al empezar cada temporada TODOS los clubes vuelven a la 5ª (API 6).** Método: 109 clubes (nuestros 2 + 107 rivales); de EA, `club/playoffAchievements` (división en que terminó cada temporada, escala vieja) y `currentSeasonLeaderboard` (mejor división de la temporada, ascensos y descensos de la temporada). En los 38 clubes **sin descensos** esta temporada, inicio de la T2 = mejor división + ascensos: **los 38 empezaron en la 5ª**, incluidos los que terminaron la T1 en 2ª (Anoxi), 3ª (JustTakeIt, LCDW FC) o 4ª (Oreilis Fc). **⚠️ Hallazgo colateral:** en la era ×2 hay valores IMPARES (7, 9, 11) en clubes activos, y clubes nuevos que siguen en la escala vieja (6 con 0 ascensos y pocos partidos = 5ª). La regla de `normalizeDivisions` (÷2 si es par, impar = viejo) es correcta para nuestros dos clubes (verificado con el juego), pero puede mostrar mal la división de algunos RIVALES después del 26-nov (p. ej. un 6 de un club nuevo saldría como 2ª). Hipótesis: el nuevo número es un grupo de play-off (2 por división: 9–10 = 4ª, 11–12 = 5ª). Pendiente de decisión del usuario.
   - **⚠️ VERSIONADO SEMÁNTICO desde el 2026-12-01 (pedido del usuario: "renombremos las versiones desde el inicio, con buenas prácticas"; actual: v0.55.3).** SemVer 2.0.0: en beta `0.MENOR.PARCHE`; MENOR = función o sección nueva, cambio de la fórmula o de qué datos se muestran o cómo se calculan; PARCHE = arreglos, textos, nombres, diseño, rendimiento; **1.0.0 = fin de la beta** (fórmula congelada; después MAYOR = cambio de la fórmula o algo que se quita). Las 69 versiones viejas se renumeraron (v1.0 → 0.1.0 … v2.62 → 0.55.2); cada entrada de `changelog.js` guarda la vieja en `formerly` y Novedades la muestra ("antes v2.62"). **Este archivo sigue usando los números viejos (v2.xx) para todo lo anterior a esta nota; de aquí en adelante, los nuevos.** Tabla completa: ver `formerly` en `dashboard/changelog.js`. Política en `CONTRIBUTING.md` → "Versiones". Etiquetas de git `vX.Y.Z` desde la v0.55.3 (las anteriores no se etiquetaron). En la misma versión: el pie dice "comparados todos los días con el original de EA: verificar los datos · código" (al usuario le pareció raro "¿Los datos son confiables? Verifícalo" pegado a la frase anterior).
   - **Plugin de Supabase de Claude (2026-12-02, aprobado por el usuario: "Sí"):** reglas en `CONTRIBUTING.md` → Base de datos: lectura, *advisors*, *logs* y docs sí; escritura solo migraciones ya en `main`; nunca proyectos, *branches*, costos, pausa/restauración, *edge functions* ni borrados.
   - **Evaluaciones del 2026-12-02 (sin aplicar; en la lista de la revisión periódica):** (1) **Defensa cantidad/eficacia:** +1 acción defensiva/90 → goles recibidos −0,01 ± 0,04, tiros rivales del área 0, puntos 0; +10 puntos de % de entradas ganadas → tiros rivales del área −0,10 ± 0,05. X_The_Unlucky_X 8,3 entradas intentadas/90 con 22 % ganadas y 0,59 faltas/90. Simulado (pesos de `SUB.defense`; eficacia 45 % / 60 %): Aston Hecodes98 62,5 → 62,7 / 62,4, PinedaDS 60,0 → 61,5 / 62,1, Henoxerwtf 58,4 → 58,7 / 58,6, X 40,0 → 38,0 / 37,4; CILANTRO AlxCampu 57,9 → 57,9 / 57,6, PinedaDS 54,4 → 55,2 / 55,7, Andresjimene 50,3 → 48,6 / 48,0. Favorece a PinedaDS (con 60 % queda a 0,3 del 1.º de Aston). (2) **Precisión de pase:** EA cuenta los centros como pases (intentados − cortos/medios/largos* = centros en 307/385; completados en 367/385); los córners no. Sin centros: ±0,2. (3) **Humanos propios:** resultados del equipo +0,09 ± 0,20 pts por humano (nada); la producción sí sube con menos humanos (calificación −0,31, G+A/90 −0,31, pases/90 −2,7 por humano): se mantiene la corrección (sin ella PinedaDS bajaría al 3.º en CILANTRO). (4) **Impacto que falta:** repartirlo de otra forma mueve ±0,2 (salvo nota 50: −0,9). (5) **Penales:** el código 203 (tirados) cuadra con lo que vio el usuario (Henoxerwtf 2-dic tiró y metió; Hecodes98 24-nov tiró y falló), pero el 46 ("goles de penal") a veces le sale a otro del mismo partido; hipótesis del usuario: se cambió el pateador antes de cobrar. Sin confirmar. (6) **Pestaña "Hallazgos":** propuesta de 5 bloques (qué decide los partidos, cuando él hace más X, combinaciones de humanos, tendencias, para la fórmula); el bloque 2 dio 9 efectos claros de 72 probados (~4 por azar): necesita filtro más estricto y quitar los obvios. Boceto visual pendiente de aprobación.
   - **v0.65.0 (2026-12-02, pedido del usuario):** ranking (Defensa, por defecto) "Fuera de posición %*" (`out_of_position_pct_exp`, fuera ÷ (en + fuera); reemplaza "En posición %*") y "Fuera grave/90*" (`oop_sev3_p90_exp`, código de nivel 3 `out_of_position_sev3_exp`, agregado a `EXTRA_COUNTERS`); también en Cara a cara, Comparar (tema Ubicación) y el detalle de un partido. Medido ese día de medio: AlxCampu 21,5 % y 2,83 nivel 3/90; Hecodes98 9,1 % / 0,26; X 6,0 % / 0,13; PinedaDS 0,3–0,8 % / 0. Con AlxCampu de medio, +10 puntos de % fuera = +0,40 ± 0,15 goles recibidos y +0,6 ± 0,3 tiros rivales desde el área (dentro de él). **v0.66.0 (aprobado por el usuario: "Aplica la A"):** Ubicación* frente a los demás de la posición (`POSITIONING_SPEC` con `roleIndex`, menos es mejor, solo campo; ya no `absolute`), peso 5. Simulado y verificado: Aston Hecodes98 62,3, PinedaDS 60,3, Henoxerwtf 57,4, X 40,7; CILANTRO AlxCampu 57,9, PinedaDS 54,4, Andresjimene 50,3 (todos bajan ~1–2 porque la nota se centra en 50; ningún puesto cambia; favorece a PinedaDS: menor distancia con el 1.º). Descartados por ahora: peso 10 y pesar el nivel grave (casi igual).
   - **Respetar la posición y tarjetas (2026-12-02, pedido del usuario: "siento que cuando cada uno respeta su posición somos mejores"; "algunos pueden abusar de las tarjetas").** Medido (121 partidos / 321 registros, nivel rival y humanos, efecto fijo): % fuera de posición* sobre lo normal de su posición (delanteros 8,1 %, medios 7,4 %, defensas 14,4 %) → puntos −0,007 ± 0,016 por partido de equipo y −0,003 ± 0,006 dentro de cada jugador; goles a favor y en contra, nada; solo baja la calificación de EA (−0,011 ± 0,004 por punto de %). "Fuera grave"* (solo CILANTRO) → goles recibidos +0,08 ± 0,05 (t 1,5, no claro). Tarjetas: 30 amarillas*, 3 rojas, 46 faltas*, 1 penal* en 323 registros; X_The_Unlucky_X 15 amarillas y las 3 rojas; ningún efecto medible en puntos ni goles recibidos (los 3 partidos con roja: 2,0 pts). Simulado: Juego limpio 10 → Aston Hecodes98 64,5, PinedaDS 62,5, Henoxerwtf 60,4, X 43,0 (no lo castiga más: su nota 42 ≈ su puntaje); CILANTRO AlxCampu 58,7, PinedaDS 56,3, Andresjimene 51,9. Ubicación 10 → sube a todos (notas 79–99, absoluta). **Decisión del usuario: no cambiar la fórmula; los dos temas van a la lista de cada revisión periódica** (si se confirma el daño: castigo que reste a quien sale / cada tarjeta resta, no subir pesos).
   - **v0.64.0 (2026-12-02, aprobado por el usuario: "A medias + ataque. Además, lo evaluaremos con las revisiones periódicas"):** la compensación por rotar cuenta × personas ÷ (personas + 1) (`rotationPeople`, `rotationTrust`; personas = las que tienen 3+ partidos fuera, mínimo 1: rotar solo nunca queda sin compensar). Ataque: `rotationAttackFactors` (cada dato de `SUB.attack` con baja CLARA del equipo, factor = 1 + baja ÷ índice medio en la posición principal × confianza, ≥ ×0,5), aplicado en `roleIndex` a los partidos `_rotated`. Defensa y pase no. Motivo: en Aston 11 de 12 partidos fuera de posición son de PinedaDS, así que "la baja del equipo" era la suya. **Simulado antes:** Aston Hecodes98 64,7, PinedaDS 61,3 → 61,4, Henoxerwtf 59,9, X 43,0 (calificación ×0,915 → ×0,957; ataque G+A, conversión y tiros a ×0,5–0,54); CILANTRO AlxCampu 59,8 → 59,7, PinedaDS 55,7 → 55,5, Andresjimene 51,8 (×0,943 → ×0,958; sin datos de ataque claros). Descartados: "todo o nada" con 2+ personas (dejaba sin compensar al único que rota) y compensar datos sin baja clara. En la lista de cada revisión periódica.
   - **v0.63.0 (2026-12-02, pedido del usuario: "que las rotaciones no solo sean por posición sino también en arquetipo"):** rotar de arquetipo = en su posición principal, con otro arquetipo que el habitual ahí (el de más minutos; `mainPositionAndArchetype`, `isArchRotated`); fuera de la posición principal cuenta como rotar de posición. `rotationEffectsLive(..., kind)` y `rotationRatingCost(timeline, kind)` con `'position'`/`'archetype'`; selector `state.rotFxKind` en las dos tablas; "Quién rota de posición o de arquetipo" con arquetipos y "Con otro arquetipo"; la fórmula divide la calificación por `archFactor` en esos minutos (en vivo, ×0,85–×1). **Medido el 2026-12-02 (efecto fijo persona×club, nivel rival y humanos):** cambiar de arquetipo sin cambiar de posición NO baja la calificación (+0,29 ± 0,21; CILANTRO +0,31 ± 0,21, 35 partidos, casi todos de Andresjimene entre Maestro y Rematador; Aston 0 partidos): factor 1, ningún puntaje cambió (Aston 64,7/61,3/59,9/43,0; CILANTRO 59,8/55,7/51,8). Ataque y defensa ya pesan según la familia del arquetipo de cada partido.
   - **Partido abandonado por el rival con 9,1 de Hecodes98 (Aston, 02-dic 03:47 UTC; preguntado por el usuario, 2026-12-02):** NO es un premio de EA por el abandono. Regresión con efecto fijo por persona (350 registros de 30+ min): con la producción puesta, ganar por abandono da −0,37 ± 0,12 (no +); la calificación la explican G+A/90 +0,53, quites/90 +0,11, pases/90 +0,021, regates/90 +0,019, victoria +0,25. Ese partido: 67 min, X_The_Unlucky_X salió al 7' (jugaron 2 humanos + IA casi todo, aunque `team_size` dice 3), Hecodes98 con 56 pases/90 (su media 22), 50 regates*/90 (26) y 6,7 quites/90 (4,7): mucho volumen. En la fórmula pesa 67/90 = 0,74. Idea anotada (sin proponer aún): humanos "efectivos" por minutos para el factor por humanos.
   - **⚠️ REGLA DEL USUARIO (2026-12-02): NUNCA escribir a mano en el código datos medidos que deberían ser dinámicos** ("Terrible esto, no podemos quemar este y otros datos que deberían ser dinámicos"). Lo medido se calcula en vivo con los datos (y los filtros); en el código solo van parámetros DECIDIDOS (pesos, topes, mínimos). **v0.62.0:** el factor por rotar (`rotationRatingCost`, antes `ROTATION_RATING_FACTOR` 0,935) y la tabla de Mejor jugador se calculan en vivo; los textos ya no citan cifras fijas. "Media (EA)": arquetipos del más usado al menos usado (`archLevelsByPerson`, pedido del usuario).
   - **⚠️ REGLA DEL USUARIO (2026-12-02): TODO el algoritmo del mejor jugador (cada criterio y cada dato) se evalúa CONSTANTEMENTE, no solo en revisiones puntuales: se pueden agregar o quitar criterios y datos, y cambiar sus pesos, según lo que muestren las evaluaciones. Objetivo: que sea lo más preciso posible para premiar al verdadero mejor jugador. Cadencia: cada 15 partidos nuevos de un club (decisión del usuario).** Sigue valiendo que nada se cambia sin su aprobación: se mide, se simula y se le propone. **Cómo:** el workflow diario "Revisión de la fórmula" (`.github/scripts/revision-formula.mjs`) abre la tarea "Revisión de la fórmula: <club> llegó a N partidos" cuando un club suma 15 desde el N más alto de las tareas con ese título (registros de partida: #28 Aston 51, #29 CILANTRO 92). Herramientas y pasos en `tools/evaluar-formula/README.md` (`datos.mjs`, `medir.mjs`, simulación en una copia del dashboard). **Al empezar cada sesión, revisar si hay una tarea de revisión abierta.** **Decidido el 2026-12-02: la votación con el equipo se descarta (tarea #6 cerrada); las decisiones pendientes (escala de notas A/B, corrección por rival por criterio, costo de rotar en ataque, contexto conjunto, factor de nivel, MVP × humanos, Ubicación, defensa, farmeo, peso del 212, disponibilidad) van en la lista de cada tarea de revisión periódica** (`revision-formula.mjs`) y se proponen al dueño ahí.
   - **v0.59.0 (2026-12-02, aprobado por el usuario):** (1) "Cuida el balón*" pasa a 15 (opción 3 de 4): `SUB.ballcare` = pérdidas por toque 67 + "⚠ Amarra y la pierde por toque*" (212) 33; los pesos suman 110. (2) **Rotar no se castiga en la calificación**: `ROTATION_RATING_FACTOR` 0,935 (medido: fuera de la posición principal −0,52 ± 0,17 de calificación, 321 registros; posición principal = la de más minutos en el rango, `t._rotated`). Medido por dato frente a los demás de la posición (mismo jugador): G+A −76 ± 22 y tiros −117 ± 21 puntos de índice, regates +19 ± 5, conducciones +19 ± 6, rival superado +47 ± 16; defensa y pase sin costo claro; "amarra y la pierde" +56 ± 17 (pierde más). **En ataque el costo existe pero su tamaño es incierto: no se ajustó (volver a medir).** (3) Tabla "Quién rota de posición" en Por posición (`renderRotation`): rotan PinedaDS (24–29 %) y AlxCampu (18 %, cuatro posiciones), casi siempre con un compañero en su posición; Henoxerwtf, X_The_Unlucky_X, Hecodes98 y Andresjimene casi nunca. **Descartado por el usuario: premiar la rotación** ("ya es muy exagerado").
   - **v0.60.0 (2026-12-02, pedido del usuario):** la tabla medida de "qué cambia al rotar" (`ROTATION_EFFECTS`, `rotationEffectsBlock`) se muestra en Mejor jugador → "¿Cómo se calcula?" y en "Quién rota de posición"; el desglose de cada jugador dice su % de minutos fuera de su posición principal. **Al repetir la medición en una revisión, actualizar `ROTATION_EFFECTS`, su fecha y `ROTATION_RATING_FACTOR`.** **v0.61.0 (pedido del usuario):** en Por posición la tabla se calcula en vivo (`rotationEffectsLive`, `olsFE` en el navegador; por club y con los filtros) para todo el equipo o para un jugador (`state.rotFxPerson`; mínimo 5 / 3 partidos fuera de posición); la de Mejor jugador sigue fija (es la base de la fórmula). Ojo: con un solo jugador que rota, los índices pueden pasar de ±100 (p. ej. Aston, G+A −203 ± 44: de medio estaba muy por encima de los medios y de delantero por debajo del delantero). El usuario dice que confirmar el 212 con un video es muy difícil: buscar otras formas. **Hecho (opción elegida: datos de los rivales), migración 033 aplicada el 2026-12-02 y verificada con la clave pública:** `v_opponent_player_stats.fb_use_the_ball_exp`. Con 435 registros de rivales el patrón se repite (detalle en `docs/datos-ea.md` §2c): pérdida con el balón en los pies, no por pase. Matiz: 1 arquero rival lo tuvo (no es "nunca"). v0.60.1 corrige los textos del dato (decían que no entraba en la fórmula). Otras opciones propuestas y no elegidas todavía: experimento en un amistoso; preguntar a la comunidad (solo con OK del usuario).
   - **Seguimiento de la revisión de los 50 (2026-12-02):** **v0.58.0** aplica la propuesta C (aprobada: `peerTrust(partidos, personas)` × personas ÷ (personas + 1), `BEST_PEER_PEOPLE_K`; Aston sin cambios, CILANTRO AlxCampu 64,3 → 61,2, PinedaDS 54,6, Andresjimene 48,5) y muestra el código 212 en "+ Añadir dato" como "⚠ Amarra y la pierde* (sin confirmar)" (total, /90, /100 toques; aviso `#unconfirmed-note` sobre la tabla; fuera de la fórmula). **Escala de notas (A "agrandar menos", B "regla fija") y la corrección por rival: el usuario quiere volver a evaluarlas con más partidos.** **Castigo del 212 en la fórmula: el usuario lo quiere ("me parece importante penalizar"), falta elegir la fuerza.** Simulado con C aplicada (Aston / CILANTRO): dentro de "Cuida el balón" 30 % → Hecodes98 66,5, PinedaDS 60,1, Henoxerwtf 60,1 / AlxCampu 60,7, PinedaDS 54,5, Andresjimene 50,9; 50 % → Henoxerwtf pasa a 2.º (60,6 frente a 60,0) / 61,0, 53,6, 52,3; +5 de peso → 64,7, 60,5, 60,0 / 59,5, 55,0, 51,7; +10 → 63,2, 60,7, 60,6 / 58,9, Andresjimene 2.º 54,3, PinedaDS 54,2.
   - **⏰ REVISIÓN DE LOS 50 PARTIDOS (2026-12-02; Aston 51, CILANTRO 92). Hecha y simulada; DECISIONES PENDIENTES del usuario, salvo las marcadas.** Scripts en el scratchpad de la sesión (copia del dashboard parcheada con interruptores `window.__x`: `lvl`, `pplK`, `ctx`, `ubiRel`, `riv` por criterio, `perSd`, `minSpread`). 320 registros de campo 45+ min, efecto fijo persona×club.
     - **Ninguna variante cambia el 1.º de ningún club.** Bootstrap (200 × 80 %): Aston Hecodes98 1.º 96 %, 2.º–3.º (PinedaDS/Henoxerwtf) empate técnico; CILANTRO AlxCampu 1.º ~100 %, PinedaDS 2.º 77 %.
     - **Decidido por el usuario:** datos experimentales (*) NO valen la mitad. "Empate técnico" en el dashboard: **v0.57.0** (`bestUncertainty`, 100 repeticiones × 80 %, semilla fija; empate si el orden de dos puestos seguidos se invierte ≥ 25 %), para ver la reacción del equipo.
     - **Regresiones:** humanos propios −0,31 ± 0,09 de calificación (Aston −0,24, CILANTRO −0,50); rivales −0,04 ± 0,05 (nada); nivel rival −0,15 ± 0,04 por 100 (puntos −0,44). Media del Pro +0,11 ± 0,04 sin control de tiempo, pero **+0,05 ± 0,04 con las semanas** (la calificación sube +0,36/semana): factor de nivel apagado se sostiene; encenderlo a 0,5 pasa a Henoxerwtf a 2.º en Aston.
     - **Rival por dato (mismo jugador, rival +100):** calificación −1,9 % (elasticidad justa 0,28), pases −2,6 % (0,38), G+A −9 %, tiros −10 %, entradas/intercepciones/recuperaciones −8 a −10 % (1,1–1,6), regates/conducciones −4 % (0,65); hoy 0,5 para todo. **Simulado (0, 0,25, 1, por criterio): casi nada cambia**, porque todos los del club juegan los mismos partidos contra los mismos rivales.
     - **Contexto conjunto** (un ajuste lineal por humanos y nivel en la calificación): ±0,5, mismo orden, con coeficientes comunes o de cada club.
     - **Pocas personas de referencia:** Aston delanteros = Henoxerwtf 35 frente a PinedaDS 13 (+Hecodes98 1); CILANTRO medios = AlxCampu 66 frente a PinedaDS 38. Multiplicar la confianza por P/(P+k): k=1 Aston igual, CILANTRO AlxCampu 64,3 → 61,2; k=2 → 59,6; mismo orden.
     - **Escala de notas:** con la dispersión mínima 5, diferencias chicas se agrandan (CILANTRO: calificación 104/97/99 → notas 63/41/48; ataque 107/100/98 → 70/49/44). Mínimo 10: AlxCampu 64,3 → 59,4. **Escala fija (10 % = 15 puntos) cambia el 2.º y 3.º de Aston** (Henoxerwtf 67,0, PinedaDS 62,6). Ubicación absoluta suma ~90–99 a todos.
     - **MVP:** en 120/121 partidos el MVP es el de **mayor calificación** del partido (los dos equipos): el MVP es "mejor calificación del partido", muy ligado a la calificación. Con la calificación puesta, los humanos no cambian la probabilidad (−0,13 ± 0,46); la regla ×humanos tiene base teórica (prob. ≈ 1/humanos a 4–5 humanos), nuestros ganan más de lo esperado con 6–9.
     - **Farmeo (amarrar el balón):** con la producción puesta (G+A, tiros, pases, entradas), conducciones/90 **no** suben la calificación (−0,013 ± 0,009) y bajan un poco los puntos (−0,05 ± 0,025); cada conducción suma +0,21 pérdidas/90; retención (conducciones/pase) baja la calificación (−0,42). Sin señal de farmeo. Después del 29-nov ("Cuida el balón") las pérdidas/90 bajaron en 4 de 6 jugadores (pocos partidos).
     - **Código 212** ("Match Feedback: Use the ball", comunidad, sin método publicado): ≤ pérdidas en 320/324 y ≤ conducciones en 323/324; r 0,65 con pérdidas dentro de cada persona, 0,37 con conducciones; nada con calificación ni puntos. Hipótesis: aviso del juego al perder el balón después de conducir. Ya castigado por "Cuida el balón": no agregarlo. Verificación posible: grabar un partido y contar los avisos "Use the ball" de un jugador.
     - **Defensa invisible:** contradictoria (Aston +1,13 ± 0,54 goles recibidos con PinedaDS de medio; CILANTRO −0,64 ± 0,26 tiros rivales). Sin evidencia.
   - **GitHub Flow formalizado (2026-12-01, pedido del usuario: "Aplica 1 y 2").** En `CONTRIBUTING.md` → "Cómo se trabaja": una sola rama permanente (`main`), ramas cortas **`tarea-<N>-<tema>`**, PR con "Closes #N", **squash merge**, versiones por etiqueta (no Git Flow). Repo: solo se permite *squash merge* (merge commit y rebase desactivados; título del commit = título del PR, cuerpo = descripción del PR) y la rama se borra sola al hacer merge.
   - **⚠️ TODO CAMBIO PASA POR TAREA Y PR, TAMBIÉN LOS DEL AGENTE (2026-12-01, decisión del usuario tras evaluar la opción 2: "Estoy a favor… Para todos, tú incluido").** Reemplaza la regla de abajo. Flujo obligatorio para cualquier cambio del repo: **(1) issue** con `gh issue create` (etiqueta adecuada); **(2) rama** `tarea-<N>-<tema>`; **(3) commits**; **(4) PR** con "Closes #N" en la descripción (**en inglés**: GitHub no reconoce "Cierra #N"; el primer intento, en el PR #13, falló por eso) (`gh pr create`); **(5) esperar la CI** (`gh pr checks <PR> --watch`) y **(6) merge** con `gh pr merge <PR> --squash --admin --delete-branch` (sin `--admin` GitHub lo rechaza: el administrador solo puede hacer merge sin una segunda aprobación usando su excepción; nunca con la CI en rojo); **(7)** si es una versión, etiqueta `vX.Y.Z` en el commit de main. **Ya no se puede hacer push directo a main** (ruleset "Proteger main": bypass del administrador en modo `pull_request`; checks obligatorios: Colector, Base de datos, Revisión de código, Dashboard y Tarea del PR). `.github/workflows/tarea.yml` ("Tarea del PR") exige una referencia de cierre a una issue abierta del repo; Dependabot exento por autor. Plantilla de PR y `CONTRIBUTING.md` actualizados. Tablero: "Auto-archive items" activo (`is:issue,pr is:closed updated:<@today-2w`: también archiva los PR). Primer cambio hecho así: tarea #12 / PR #13 (verificado: tarea cerrada sola, tablero en "Hecho", y un push directo a main rechazado con GH013).
   - **(Reemplazada) Regla de PR y tareas (2026-12-01, pedido del usuario: "Aplica"):** todo PR de función nueva, cambio de la fórmula o arreglo de un error debe cerrar su issue ("Closes #N"); textos, docs, arreglos de una línea y Dependabot no ("Sin tarea: motivo"). En la plantilla de PR y en `CONTRIBUTING.md`; no la bloquea la CI (distinguir un retoque de una función da falsos positivos): la verifica el dueño al revisar, y `/revisar-pr` avisa si falta. Decidido también: **NO cargar como tareas terminadas las funciones ya hechas** (el historial está en Novedades, las Releases y este archivo). Automatizaciones del tablero configuradas en la web el mismo día (por Chrome, a pedido del usuario): vista "Tablero" en diseño Board; Auto-add (`is:issue,pr is:open` del repo); Item added → Pendiente; PR linked to issue → En revisión; Item closed y PR merged → Hecho; Auto-close issue al pasar a Hecho.
   - **Tablero público (2026-12-01, pedido del usuario: "un tablero tipo scrum… Puedes armarlo"):** GitHub Projects [#1 "Stats de Clubes · tablero"](https://github.com/users/PinedaS/projects/1), público y enlazado al repo; columnas (campo Status) Pendiente · En curso · En revisión · Hecho. Plantillas `.github/ISSUE_TEMPLATE/` ("Reportar un error" → etiqueta `error`, "Idea o mejora" → `mejora`, enlace a la guía de auditoría). 8 etiquetas (error, mejora, fórmula, datos de EA, dashboard, colector, base de datos, planificación). Issues #6–#11 con lo pendiente (revisión de los 50, reinicio de la temporada 3, salida de la beta, arquetipos 7/9, Regates* y 212, media por arquetipo). **A propósito NO se publicaron los ajustes de seguridad pendientes del usuario** (repo público) **ni nombres de jugadores** en las issues. `gh` tiene el permiso `project` desde ese día. Pendiente en la web (no hay API): cambiar la vista a "Board", activar "Auto-add to project" y revisar que "Item closed" y "Pull request merged" muevan a "Hecho" (las opciones del campo Status se recrearon en español).
   - **v0.56.0 (2026-12-01, pedido del usuario: "¿cómo pueden auditar los demás que la información es verídica?" → "Haz las 3"): auditoría independiente.** (1) `collector/scripts/auditar.ts` (`npm run auditar`, sin claves): lee los clubes de la base con la clave pública, pide a EA los últimos partidos de cada tipo y compara marcador, resultado y 14 datos por jugador con `matches`/`player_match_stats`; además compara las huellas de hoy con `huellas.csv` de la rama `huellas` (raw.githubusercontent). Primera corrida real: 40 partidos y 109 actuaciones, todo coincide. (2) Migración **032** `raw_match_hashes(p_club_id)` (anon; solo match_id, club_id y SHA-256 de `payload::text`; aplicada, verificada con la clave pública: 126 huellas) y `huellas.yml` (diario 10:11 UTC, sin secretos, `.github/scripts/huellas.mjs`): agrega líneas nuevas a `huellas.csv` (rama `huellas`, append-only) y falla si una huella publicada no coincide o falta un partido, sin tocar las líneas viejas. Rama protegida con el ruleset de `backups`. (3) Guía `docs/auditoria.md` (4 formas, límites honestos), enlazada desde el README, el manual y el panel de verificación del dashboard. 5 pruebas SQL nuevas (176). Ojo: si Postgres cambiara cómo escribe jsonb como texto (p. ej. una actualización mayor), todas las huellas cambiarían a la vez; eso se distinguiría de una alteración porque cambiarían todas, no una.
   - **Versión única del proyecto (2026-12-01, pedido del usuario: "¿solo a nivel visual?" → "Aplica"):** la versión de `changelog.js` es la de todo el repo; `collector/package.json` y su lock dicen lo mismo (0.55.3). CI → "Revisión de código" corre `.github/scripts/check-version.mjs`: coinciden, formato X.Y.Z, orden, y si un PR (o push) cambia `dashboard/`, `collector/src/` o `supabase/migrations/` la versión debe subir (probado sembrando los dos errores en una copia). `release.yml`: cada etiqueta `vX.Y.Z` publica su *Release* con las notas de `changelog.js` de esa etiqueta (*pre-release* con 0.x); `workflow_dispatch` para etiquetas viejas. Ruleset de etiquetas "Proteger versiones" (`refs/tags/v*`: sin crear, mover ni borrar salvo el administrador). Cambios solo de docs/CI/pruebas no necesitan versión. **Al publicar una versión: etiqueta anotada `vX.Y.Z` en main y push de la etiqueta.**
   - **Beta (evaluado el 2026-12-01, pedido del usuario):** sigue en beta. Criterio 1 (reinicio real de temporada) pendiente: ~3-dic. Criterio 2 (50 partidos): cumplido en total (126) y en CILANTRO (82); Aston 44. Criterio 3 (dos semanas sin cambios de pestañas ni de fórmula): no; la fórmula cambió el 29 y el 30-nov, y la revisión de los 50 partidos de Aston la volverá a cambiar. Estimado: fin de la beta hacia finales de diciembre si después de esa revisión la fórmula queda congelada dos semanas. Salir de la beta = publicar la **1.0.0**.
   - **v2.62 (2026-12-01, pedido del usuario: "no quiero quitar esto, pero ocupa mucho espacio"):** "¿Los datos son confiables?" compacto: el resultado, la hora y "Verificar de nuevo" en una línea; la explicación en un `<details>` ("¿Cómo funciona y qué garantiza?"). De ~320 a 167 px en escritorio; a 375 px sin desbordes.
   - **Auditoría de seguridad (2026-12-01, pedido del usuario: "revisa si hay alguna vulnerabilidad … incluyendo Supabase") y v2.61 (aplicado con su OK: "Sí, aplícalas" a 1–5).**
     - **Sin hallazgos graves (verificado):** ninguna clave en todo el historial de git (todas las ramas); secret scanning y push protection activos; RLS en todas las tablas, solo políticas SELECT, anon no escribe en ninguna tabla de datos, `match_raw` no legible; 0 usuarios en Auth; el dashboard no usa `innerHTML`; workflows sin `pull_request_target` ni inyección, permisos mínimos, solo acciones `actions/*`; `npm audit` 0.
     - **Aplicado:** (1) migración **031**: `integrity_report` con caché de 5 min por club en `integrity_cache` (antes ~0,53 s por llamada, cualquiera podía llamarlo en bucle; el problema lo introdujo la 030 el mismo día) y diferencias calculadas una vez; (2) quitados `TRUNCATE/TRIGGER/REFERENCES` de anon y authenticated en las 5 vistas de la 025–029; (3) CSP en `dashboard/index.html` (verificado en local: datos, escudo, ícono de división y fotos cargan; ningún bloqueo en la consola); (4) aprobación de workflows para todos los PR desde forks (`all_external_contributors`); (5) solo acciones de GitHub (`allowed_actions: selected`, github_owned). 4 pruebas SQL nuevas (171).
     - **Pendientes del usuario (son ajustes de sus cuentas):** desactivar las claves *legacy* JWT de Supabase (siguen activas, incluida una `service_role`; ya no se usan), desactivar "Allow new users to sign up" en Supabase Auth (está activo, no se usa), activar Dependabot alerts y CodeQL (*default setup*) en GitHub.
     - **Riesgos aceptados que siguen:** fotos editables por cualquiera (decisión del 2026-11-15); 5 vistas "security definer" a propósito (exponen solo algunos campos de `ea_snapshots`/`match_raw`).
   - **v2.60 (2026-12-01, pedido del usuario: detectar si un aportante altera datos, "1, 3 y 4", y ser transparente con el equipo):**
     - **Migración 030 (aplicada y verificada: 124 partidos, 328 registros, 0 diferencias):** `integrity_mismatches(p_club_id)` (solo service_role) compara `matches` y `player_match_stats` con `match_raw`, con una implementación SQL independiente de `transform.ts` (si alguien cambia el colector, el chequeo no cambia con él); `integrity_report(p_club_id)` (jsonb, ejecutable con la clave pública). 7 pruebas SQL (167 en total). Ojo al editar el test con Node: `String.replace` convierte `$$` en `$` (usar una función como reemplazo).
     - **`integrity.yml`** (diario 09:41 UTC, entorno `produccion`, `collector/scripts/check-integrity.ts`): sale en rojo y avisa por correo si algo no cuadra.
     - **Transparencia:** `#verificacion` muestra "¿Los datos son confiables?" (`renderIntegrity`), que corre el chequeo en vivo para el club elegido; enlace al pie de todas las páginas. Explica qué garantiza y qué no (no detectaría a alguien con la clave de la base cambiando a mano el JSON y las tablas a la vez) y enlaza al código del chequeo y a sus ejecuciones.
     - **CI: job "Revisión de código"** (`.github/scripts/check-code.mjs`): nombres o IDs de cuenta en textos del código (los lee de `accounts` con la clave pública; los comentarios no cuentan), comparaciones con un ID fijo y dependencias nuevas del colector. Probado sembrando las tres trampas en una copia: las detectó.
     - **Rama `backups` protegida** (*ruleset* "Proteger backups": sin borrado ni *force push*, excepción solo para el administrador). `backup.yml` ya no reescribe la rama: agrega un commit encima (~280 KB por respaldo, ~15 MB al año), así que los que salen de la rotación de 12 siguen en el historial.
   - **v2.59 (2026-12-01, pedido del usuario: "inclúyelo"):** "+ Añadir dato" (tema Pase) suma `pass_attempts` ("Pases intentados", ya venía en `person_stats`), `should_have_passed_exp` ("Elige un pase peor*", código 182, sumado en `addExtraCounters` desde la línea de tiempo) y `should_have_passed_pct_exp` (avisos ÷ pases intentados de los partidos con el dato × 100). Verificado en local (Aston): PinedaDS 282 / 1.127 = 25,0 %, Hecodes98 39,6 % (igual al ~40 % de "Con el balón").
   - **v2.58 (2026-12-01, pedido del usuario): evolución del puntaje de mejor jugador.** Al abrir el desglose de un jugador en "Mejor jugador", `bestHistoryChart` (se calcula y dibuja la primera vez que se abre, porque oculto no tiene ancho) muestra `bestHistory(personId)`: para cada día con partidos (hora de Colombia) la MISMA fórmula (`computeBest(ranking, timeline)`, ahora con parámetros; sin ellos usa `state`) con los partidos de `state.timeline` hasta ese día; PJ y partidos del club salen de la línea de tiempo. Solo los días en que tenía el mínimo (30 %). Verificado en local (Aston): el último punto es igual al puntaje de hoy (Hecodes98 64,1); 7 días, de 61,9 (20-nov, 5 PJ de 15) a 67,9 (22-nov). El eje X es por punto, no proporcional al tiempo (como las demás gráficas de línea).
   - **v2.57 (2026-11-30, pedido del usuario: "muéstralos"; "en el celular lo puedes ocultar si favorece, en escritorio no"):** `positionShares` muestra todas las posiciones (antes ocultaba < 10 % y en el celular solo 2); en la tarjeta del celular (`compact`) quedan las 2 principales con 10 %+ y un "+N". `archLevelsByPerson` incluye todos los arquetipos jugados (antes solo los que tenían `pro_overall`), con `n` PJ; sin media se muestra solo el nombre (`archLevelText`, `archLevelTitle`). La cabecera del detalle muestra todas las posiciones y arquetipos. Verificado en local (CILANTRO): AlxCampu MED 77 / DEL 14 / DEF 8 / POR 2 y Chispa 80, Jefe 81, Paragoles; a 375 px, "+2" sin desbordes.
   - **v2.56 (2026-11-30, pedido del usuario: nombres de arquetipos en español y sin dudas):** `ARCHETYPES` usa los nombres **oficiales de EA en español de Latinoamérica** (nota de EA del 19-oct-2026 "Actualización de arquetipos", es-MX; sin la "/a"): porteros Paragoles y Portero líbero; defensas Precursor, Jefe y Acechador; medios Disruptor, Reciclador, Maestro y Creador; delanteros Chispa, Mago, Rematador y Objetivo (13). El inglés queda en el tooltip. **El nombre es oficial, pero qué NÚMERO es cada uno sigue siendo de la comunidad.** Verificado con el juego: 11 = Mago (PinedaDS). Números en nuestros datos: 1 (AlxCampu, 1 partido de arquero), 4 (AlxCampu, defensa), 5 (X_The_Unlucky_X, medio), 8 (Hecodes98 y Andresjimene), 9 (ayala14pv, 2 partidos), 10 (AlxCampu, medio), 11 (PinedaDS, Henoxerwtf), 12 (Andresjimene, Tavitoarco7). **Actualizado el mismo día (pedido del usuario: "usar los que ha confirmado la comunidad"), según el issue #5:** 2 = Portero líbero confirmado por un jugador; 1 = Paragoles y 4 = Jefe por descarte (EA confirma 13 nombres y son el único que queda para su posición); `how` en `ARCHETYPES` dice cómo se confirmó cada uno. **Único "?": 7 Reciclador y 9 Creador**, deducidos por estadísticas (podrían estar cruzados); se confirman si alguien del equipo usa uno de los dos. Ojo: `ARCH_FAMILY` (fórmula) pone Acechador como "equilibrado" aunque EA lo lista como defensa, y Creador como "ofensivo" aunque es medio; no se cambió (regla de no tocar la fórmula sin pedido).
   - **v2.55 (2026-11-30, pedido del usuario: "Sí, corrígelo"): división de los rivales con contadores de temporada.** Migración **029** (`v_opponent_snapshots` + `season_promotions`/`season_relegations` de `currentSeasonLeaderboard`; aplicada y verificada: 108 fotos, todas con contadores, `anon` lee). `api.js`: `loadDivisionContext(clubId)` (se llama al inicio de `refreshData`) y `resolveDivision(v, esperada)` con esperada = 6 − ascensos + descensos (club: `club_snapshots`; rival: su foto del día o la anterior): ≥ 7 → ⌈v/2⌉; si no, la lectura (v o ⌈v/2⌉) que coincide; sin contadores y ≤ 6 → null. Colector `club.ts`: `best_division` usa los mismos contadores (5 pruebas). Verificado en local con datos reales: Aston 4ª en la cabecera; rivales con EA 6 → 6 (GALACTICOS 593, 0 ascensos) y 6 → 3 (POCEANO FC) según sus contadores. Reemplaza la regla "÷2 si es par" de la v2.49.
   - **(Histórico) ¿Bajan de división al empezar cada temporada? (planteado por el usuario el 2026-11-30).** El usuario cree que sí, pero no recuerda si todos bajan a la 5ª o si depende de cada equipo. Búsqueda: EA no lo documenta en el *deep dive* de Clubes de FC 26; la frase "clubs return to their starting division" que un buscador atribuía al de FC 24 NO está en la página oficial; el resto son foros o guías de terceros, contradictorios o de otros modos (Division Rivals, FC Mobile). **Verificarlo con nuestros datos al empezar la temporada 3 (~3-dic):** `club_snapshots.current_division` antes y después en los dos clubes (¿bajan?, ¿a cuál?, ¿igual para los dos?) y si EA sigue mandando ×2. Impacto: la fórmula no usa la división (`DIV_STEP` 0; la dificultad es el nivel del rival), así que no se distorsiona; las gráficas de división mostrarán la caída (marcar el inicio de temporada si se confirma); una bajada junto con contadores en 0 podría reforzar `isSeasonReset`.
   - **v2.54 (2026-11-30, pedido del usuario): se quitó "Logros en play-off"** de la pestaña Club (v2.34; mostraba `playoffAchievements` en crudo). Se borraron `renderPlayoffs`, `api.getPlayoffs`, la tarjeta y el estado. Los datos siguen guardándose (`ea_snapshots`, vista `v_playoff_achievements`); su `divisionLabel` sigue siendo útil para verificar la traducción de divisiones.
   - **v2.53 (2026-11-30, pedido del usuario: filtrar todas las secciones por temporada, total y últimos partidos):** el período ya era global (temporada / todas / fechas); se agregó "Últimos" 5/10/20/30 en el menú "Fechas" (`#last-n`, `state.lastN`). `refreshData` calcula una vez la fecha del N-ésimo partido más reciente con los tipos, club y fechas (`api.getNthLatestMatchDate`) y la guarda en `state.lastFrom`; `readFilters` = `readBaseFilters` + ese corte, así cualquier lectura de los filtros lo usa. La gráfica "Nivel del club" ahora respeta el período; "Temporada actual" y las fichas de la cabecera siguen mostrando lo último (estado actual). Limitación: "últimos N" cuenta también los abandonados aunque estén excluidos. Verificado en local: últimos 10 = 10 partidos en Partidos, ≤ 10 PJ en Ranking y Mejor jugador, Club 1 + 9; solo liga = los últimos 10 de liga.
   - **Contexto conjunto (propuesta del usuario, medido el 2026-11-29; para la revisión de los 50 partidos).** Regresión con efecto fijo por persona y club, 277 registros de campo de 45+ min: calificación −0,35 ± 0,10 por humano propio, −0,02 ± 0,05 por humano rival (nada), −0,19 ± 0,05 por +100 de nivel rival; la DIFERENCIA de humanos explica peor (R² 0,055 frente a 0,103). Puntos: humanos propios +0,06 ± 0,13 y rivales −0,03 ± 0,06 (nada), nivel rival −0,47 ± 0,07. Conclusión: los humanos rivales no importan con el nivel ya puesto; los propios inflan la calificación sin cambiar el resultado (el descuento se justifica). Propuesta: reemplazar el factor por `team_size` (promedios del club) y el de dificultad por UN ajuste de contexto estimado dentro de cada persona (evita el sesgo de quién juega con 2 humanos). **Simulado el 2026-11-29 (solo en "Calificación frente a la posición": calificación − (−0,352) × (humanos − media) − (−0,189) × (nivel/100 − media), manteniendo el factor de nivel del Pro):** ningún puesto cambia. Aston: Hecodes98 65,4 → 65,7, Henoxerwtf 65,0 → 64,8, PinedaDS 58,1 → 57,7, X 43,6 → 43,7. CILANTRO: AlxCampu 65,8 → 66,2, PinedaDS 52,8 → 52,0, Andresjimene 45,5 → 46,3. A PinedaDS le baja un poco: el efecto medido dentro de cada persona es más fuerte que el factor actual. No aplicado.
   - **Humanos en cancha y disposición a jugar con 2 (planteado por el usuario, medido el 2026-11-29 en Aston, 45+ min sin abandonos).** Hecodes98 NO tiene partidos con 2 humanos (11 con 3, 12 con 4+); PinedaDS 12/13/13 y Henoxerwtf 9/8/13. Calificación de cada uno con 2 / 3 / 4+: PinedaDS 8,48 / 7,81 / 8,22; Henoxerwtf 8,53 / 7,90 / 7,78; Hecodes98 — / 8,15 / 8,59. Equipo: 1,42 / 1,14 / 2,00 pts por partido (con 2 humanos el rival trae 2,4 humanos de media, frente a ~3). Lectura: la calificación sí sube con 2 humanos para los MISMOS jugadores (+0,5 a +0,7), y el descuento de la fórmula (factor por `team_size`, ~4 % ≈ −0,33) es menor que eso: no los castiga de más. Lo que la fórmula NO premia es la disposición a jugar con pocos humanos (todo es por partido). Idea para la revisión de los 50 partidos: ¿premiar la disponibilidad? Ojo: el factor usa promedios del club por tamaño SIN efecto fijo por persona (sesgo de composición posible: quién juega con 2); con estos datos el efecto dentro de cada persona es incluso mayor que el factor.
   - **v2.51 (2026-11-29, aprobado por el usuario, opción B): Impacto que no se puede calcular = dato que falta.** Con menos de `BEST_IMPACT_MIN_WITHOUT` (5) partidos sin él, `o.impact = null` (antes 100 = nota 50) y su peso se reparte entre sus demás criterios, como cualquier criterio que falta; `impactNeutral` sigue marcando el caso para el mensaje del desglose. Verificado en local: igual a la simulación (Aston Hecodes98 65,4 pasa a 1.º, Henoxerwtf 65,0, PinedaDS 58,1, X 43,6; CILANTRO AlxCampu 65,8, PinedaDS 52,8, Andresjimene 45,5). La dispersión del Impacto se calcula solo con quienes lo tienen. **La propuesta de mostrar la incertidumbre ("empate técnico", bootstrap) no se implementa por ahora** (al usuario no le convenció); no está descartada: se puede evaluar en el futuro.
   - **Simulaciones del 2026-11-29 (pedido del usuario).** **1. Incertidumbre** (200 repeticiones con el 80 % de los partidos al azar; `computeBest` tarda ~1,5 ms, así que se puede hacer en vivo): Aston Henoxerwtf 65,0 (rango 80 % 59,8–68,7) y Hecodes98 63,9 (62,0–65,7) quedan 1.º la mitad de las veces cada uno = **empate técnico**; PinedaDS 3.º 97 %. CILANTRO AlxCampu 1.º 100 %, PinedaDS 2.º 94 %. **2. Impacto neutro:** la nota 50 de quien no tiene 5+ partidos sin él NO es neutra: acerca a 50 a quien rinde por encima (Aston: Hecodes98 y PinedaDS neutros; X con nota 29 por impacto real). Variantes: (A) quitar Impacto a todos en el club si alguien queda neutro → Aston Henoxerwtf 66,4, Hecodes98 65,4, PinedaDS 58,1, X 45,1; (B) quitarlo solo a quien queda neutro (su peso se reparte, como cualquier criterio que falta) → **Hecodes98 65,4 pasa a 1.º**, Henoxerwtf 65,0, PinedaDS 58,1, X 43,6. CILANTRO sin cambios de puesto en ninguna. Con cualquier variante el 1.º de Aston sigue siendo un empate técnico (35–65 %).
   - **¿Se "farmea" calificación amarrando el balón? (medido el 2026-11-29, pedido del usuario; decisión: NO cambiar nada).** Cada jugador contra sí mismo, 266 registros (delanteros y medios, 45+ min, dos clubes): toques/90 r 0,39 con la calificación y 0,05 con los puntos; retención (conducciones/pase) r −0,02 con la calificación; descontando G+A, +10 conducciones/90 = +0,15 de calificación (± 0,08) y +0,02 puntos; la variación típica de conducciones dentro de cada uno es 4/90 (≈ +0,06 de calificación, frente a una desviación de 0,96). La calificación la mueven los G+A (r 0,87). Simulado quitar "Conducciones/90*" y "Regates/90*" de `SUB.attack`: ningún puesto cambia, nadie se mueve más de 1 punto (máx. Andresjimene +1,0). **El usuario eligió dejarlo así por ahora; no está descartado: volver a evaluarlo más adelante** (en la revisión de los 50 partidos). Perderla ya se castiga con "Cuida el balón*".
   - **⚠️ REGLA DEL USUARIO (2026-11-29, v2.50): el dashboard de un club NUNCA hace referencia al otro, en ninguna parte. Única excepción aprobada: el selector de club (se conserva).** Lo que el usuario veía era su detalle en Aston con "En todo FC 27 (todos sus clubes)": se reemplazó por "En este club, según EA" (`careerTiles` con `members/stats` del club, `state.members`); el dashboard ya no pide `v_member_career` (la vista sigue en la base). Se quitaron el nombre de CILANTRO de las Novedades y los nombres de clubes y jugadores de los comentarios del JS público. Verificado en local, en todas las pestañas y el detalle de jugador de cada club: fuera del selector, el HTML no contiene el nombre del otro club ni de sus jugadores exclusivos. **Al agregar textos, Novedades o comentarios en `dashboard/`, no nombrar clubes ni jugadores de un club concreto.** v2.50 además recuerda el último club abierto en cada aparato (`localStorage` `proclubs.lastClub`) cuando el enlace no trae `?club`.
   - **⚠️ Reinicio de temporada FALSO del 26-nov-2026 (verificado en los logs de Actions el 2026-11-29).** A las 18:02 UTC EA devolvió UNA vez datos viejos de FC Aston Huila (23 partidos, 20 pts, división 4 = los del 24-nov) y el colector abrió la "temporada 3" ("32 → 23 partidos"); con CILANTRO pasó dos veces (temporadas 3 y 4). En la captura siguiente volvió lo correcto y los contadores siguieron subiendo (Aston 32 → 39, CILANTRO 64 → 82): **la temporada 2 sigue** (termina el 3-dic; los play-off del 27–29 son su última semana). **Arreglo del colector:** `isSeasonReset` exige además que la temporada nueva tenga ≤ `SEASON_RESET_MAX_GAMES` (5) partidos (2 pruebas nuevas con el caso real). **Base corregida el 2026-11-29 con el OK del usuario** (SQL Editor, en una transacción): se borraron las filas falsas de `club_seasons` (Aston 3; CILANTRO 3 y 4) y se reabrió la 2 de los dos clubes; partidos y estadísticas sin tocar. Verificado: el dashboard dice "Temporada 2". La temporada 2 de Aston no tiene `expected_end_at` (empezó con "inicio del registro"), así que el colector no avisará si EA no reinicia a tiempo; la de CILANTRO sí (3-dic). **El ×2 de la división coincide con los play-off, no con un reinicio:** revisar al empezar la temporada 3 si EA vuelve a la escala normal (entonces poner fecha de fin a `DIVISION_X2_FROM`).
   - **v2.49 (2026-11-29): "9ª división" corregida. Desde el reinicio del 26-nov-2026 EA manda `currentDivision` ×2.** Verificado: después del corte todos los valores (nuestros y de 25 rivales) son pares (4–12); antes, 3–6 mezclados. FC Aston Huila 5 → 10, y el juego muestra la **4ª** (captura del usuario en el lobby, durante los play-off); CILANTRO 3 → 6 (2ª, **también confirmada con captura del juego** el mismo día). `bestDivision` y `divisionLabel` de play-off siguen en la escala vieja ("Division 4" para 5). **Arreglo:** `api.js` → `normalizeDivisions` divide entre 2 los pares con fecha ≥ `DIVISION_X2_FROM` (2026-11-26T17:47Z) en `current_division`, `club_division` y `opponent_division` (guarda el original en `*_ea`); impares después del corte = valor viejo sin actualizar (Aston tuvo 5 hasta su primer partido del 29-nov). "Comparar → División" pasó al navegador (`clientSplitRows('division')`) porque el SQL agrupa el número crudo. Colector `club.ts`: la actual se lleva a la escala vieja solo para calcular `best_division` (4 pruebas en `test/club.test.ts`). **Hipótesis sin verificar:** por qué EA duplicó (¿subdivisiones o grupos?); si aparece un impar en un club que ya jugó, revisar.
   - **v2.48 (2026-11-29, pedido del usuario: llevar al dashboard las ideas 1 y 3):** Club → "La clave del partido" (`renderMatchKey`, `KEY_METRICS`, `KEY_MIN` 5: puntos por partido cuando ganamos cada dato frente a cuando lo gana el rival, por humano y por 90 o en proporción, sin arqueros) y "Por dónde nos hacen daño" (`renderWhereHurt`: goles de humanos/IA, por posición del rival, tiros por zona en victorias/derrotas). Base común `rivalGames()` (une por `played_at`, sin abandonados). Verificado en local con datos reales: los números coinciden con el análisis (Aston, tiros desde el área 2,37 frente a 0,74) y nada se desborda a 375 px.
   - **Dato nuevo de EA (visto el 2026-11-29 en "Logros en play-off"):** `playoffAchievements` ya trae elementos, con `divisionLabel` en texto ("Division 4" para `bestDivision` 5, temporada 2). Confirma la regla vieja (EA − 1) y es la fuente oficial para traducir la numeración nueva (pendiente del "9ª división").
   - **Análisis con datos de los rivales (2026-11-29, pedido del usuario: ideas 1, 2, 3 y precisión de la 5; nada publicado).** 104 partidos sin abandonos (CILANTRO 65, Aston 39). **1. Qué decide los partidos** (diferencia nuestra − rival, por humano/90, r con los puntos): tiros desde el área* r 0,47 (más que el rival: 2,08 pts; menos: 0,61), tiros r 0,42, % pase adelante* r 0,26; el % de pase, entradas y aéreos ≈ 0. En Aston, completar más pases que el rival va con MENOS puntos (r −0,28). **2. Rival:** su nivel es lo que más pesa (tercio bajo 2,12 pts, alto 0,53); juego directo (% pases largos*) 1,91 frente a 1,09; más humanos rivales, menos puntos (1,53 frente a 1,09); cuando el rival tira mucho de afuera nos va mejor (consecuencia de no dejarlo entrar al área). Por humano/90 depende de cuántos humanos tiene el rival: leer con cuidado. **3. Dónde nos hacen daño:** 91–93 % de los goles recibidos son de humanos rivales, la IA rival casi no marca; delanteros rivales 64 % (CILANTRO) y 72 % (Aston); ~80 % de los tiros rivales desde el área; en derrotas nos tiran ~6,8 desde el área frente a ~3,5 en victorias. **5. Esperado según nivel:** fuera de muestra (*leave-one-out*) R² 0,20; error medio 1,12 pts frente a 1,37 sin modelo; con un favorito claro acierta el ganador ~80 %; +100 de ventaja de nivel ≈ +0,59 pts/partido; la diferencia de humanos no agrega nada con el nivel ya puesto. Nivel propio = foto diaria (aproximado). **Idea 4 descartada por el usuario:** la referencia de la fórmula debe ser solo el equipo («la idea es elegir el mejor jugador del equipo»).
   - **"Defensa invisible" de PinedaDS (medido el 2026-11-29, pedido del usuario; NO entra en la fórmula).** El usuario defiende poco en volumen (como medio en Aston: 1,3 entradas/90, 1,2 intercepciones*/90; los otros medios ~2–3×) pero gana el 63 % de sus entradas (X 21 %, Hecodes98 46 %) y está 99,2 % en posición; cree que su aporte es tapar líneas de pase. Se midió si el rival juega peor cuando él es medio (pases %, filtrados*, pase adelante %*, tiros, goles). **Aston:** nada concluyente para ningún medio (todas p ≥ 0,10; casi nunca falta, así que no hay con qué comparar). **CILANTRO:** en bruto −1,18 goles recibidos y −0,97 tiros rivales/humano/90 con él de medio, pero sin él los rivales eran ~108 de nivel más fuertes y hubo más play-off. Con regresión (nivel del rival, humanos de cada lado, play-off): goles recibidos −0,22 ± 0,64 (desaparece); tiros del rival −0,94 ± 0,39 (t −2,4) frente a no jugar, pero con muchas comparaciones hechas puede ser casualidad. Los pases del rival no cambian. **Conclusión:** sin evidencia firme; repetir en la revisión de los 50 partidos.
   - **Migración 028 (2026-11-29): errores 500 "statement timeout" (57014) al cargar el dashboard.** Reproducido con la clave pública: cada RPC tardaba ~0,5 s sola, pero el dashboard lanza ~12 a la vez y en el cómputo Nano todas pasaban de 4 s. **Causa:** todas las funciones de análisis leen la fila completa de `v_player_match_stats` (`filtered_player_matches` devuelve `setof` la vista), y sus ~80 `event_sum()` por fila no se expandían en la consulta (*inlining*) por la subconsulta y el `set search_path`. **Arreglo:** `event_sum` sin subconsulta ni SET (hasta 4 códigos; más → `event_sum_many`, la versión vieja). Medido en local (Postgres 17, 1 CPU, 311 filas): ~130 → ~35 ms por consulta, vista y `person_stats` idénticas byte a byte. Prueba nueva: `EXPLAIN` no debe mostrar `event_sum` (si alguien le vuelve a poner SET, falla). El linter de Supabase puede avisar `function_search_path_mutable` sobre `event_sum`: es esperado. **Regla:** las funciones usadas por fila en vistas grandes deben poder expandirse (SQL simple, sin SET ni subconsultas).
   - **v2.46 (2026-11-25, pedido del usuario): migración 027** amplía `v_opponent_player_stats` (columnas al final: calificación, entradas, atajadas, rojas, MVP y los contadores de la 024 con los mismos nombres; sigue sin nombres ni IDs; 155 pruebas SQL; verificada con la clave pública). El dashboard carga los rivales en `refresh` (`state.oppPlayers`). "Puntos fuertes y para mejorar" con selector (`improveBlock`, `state.improveRef`). Club → "Nosotros contra los rivales" (`renderUsVsThem`, `VS_METRICS`; une por `played_at`; todos / victorias / derrotas). **Verificado:** el 16 % de entradas de los rivales es real (intentan el doble: mediana 4 por partido frente a 2, hasta 42), no un error de lectura. Tras aplicar la 027 hubo 4 errores 500 pasajeros mientras la base recargaba el esquema.
   - **v2.45 (2026-11-25, aprobado por el usuario): migración 026** `v_opponent_player_stats`: humanos rivales por partido SIN identificar (sin nombre, cuenta, club rival ni match_id; contadores leídos en la vista, sin funciones). Verificado con la clave pública: 275 registros, solo columnas numéricas; `match_raw` 401; pedir `playername` 400. 150 pruebas SQL. "Con el balón" compara por defecto con todos los humanos de la posición (`state.ballRef` 'all'/'team') y muestra "Lo que dicen nuestros resultados" (`ballOutcome`: tercio alto frente a bajo de cada uno contra sí mismo, puntos del equipo). **Verificado el 2026-11-25:** el juego empareja por nivel (2 de cada 3 rivales a ±100 de skillRating), no por división.
     - Ojo: en FC Aston Huila solo, "elige un pase peor" casi no se relaciona con los puntos (1,52 frente a 1,48); con los dos clubes juntos sí (1,14 frente a 1,60). El recuadro usa el club elegido.
   - **v2.42 (2026-11-25, aprobado por el usuario): se quitó "Regularidad"** de `BEST_CRITERIA` (y su cálculo en `bestIndices`). Los pesos suman 95 y se muestran en % del total (`x.share`, tabla de pesos). Resultado medido abajo.
   - **Regularidad (medida el 2026-11-25):** las diferencias entre jugadores son ruido (mitades par/impar r −0,21; rangos superpuestos), las caídas crecen con la media (r 0,59, premia calificaciones bajas) y un mal partido no cuesta más que lo que suma uno bueno (0,55 ±0,14 frente a 0,71 ±0,13). Simulado quitarla: CILANTRO AlxCampu 67,7 → 68,9, PinedaDS 53,0 → 52,0, Andresjimene 46,0 → 46,6; Aston Hecodes98 68,0 → 69,5, Henoxerwtf 62,9 → 63,3, PinedaDS 55,5 → 55,8, X 46,4 → 44,6. Mismo orden. Pendiente la decisión del usuario.
   - **v2.40 (2026-11-25, revisión de la fórmula con 91 partidos, aprobada por el usuario; la fórmula NO se congela todavía):**
     - **Error corregido:** `roleIndex` (ataque, defensa, pase) y el criterio de calificación multiplicaban por `_d` (dificultad × nivel) los partidos del jugador pero no el promedio de los demás; un club de división alta quedaba inflado (CILANTRO, índices 105–114 para todos). Corregido, el orden no cambió en ningún escenario: CILANTRO AlxCampu 81,6 → ~70, PinedaDS 62,3 → ~52, Andresjimene 59,1 → ~46; Aston Hecodes98 72,2 → ~68, Henoxerwtf 65,2 → ~64, PinedaDS 59,2 → ~55, X 51,3 → ~47 (simulado con todos los cambios).
     - **Medido (regresión con efecto fijo por persona, 221 registros de 45+ min):** calificación −0,29 por humano propio (±0,10, se sostiene el factor por humanos); humanos rivales ≈ 0; −0,24 por cada 100 de nivel del rival (±0,06) → `RIVAL_ELASTICITY` 0,5; +0,18 por división más alta (±0,08) → `DIV_STEP` 0; media del Pro +0,12/punto (±0,07, sin cambio: revisar).
     - **Pérdidas por toque*** (`SUB.passing`): pérdidas ÷ (pases completados + conducciones*), en vez de por 90.
     - **No aplicado (decisión):** bajar G+A (repite a la calificación, r 0,88, pero es de lo que más se relaciona con ganar, r 0,44) ni el MVP (r 0,37 con los puntos).
     - **Otros hallazgos:** MVP ≈ 1 ÷ total de humanos (se sostiene su peso); Ubicación* 90 % delanteros / 94 % medios; pase, defensa, pérdidas y Ubicación no se relacionan con los puntos (r ≈ 0); bootstrap (300 × 80 % de los partidos): AlxCampu 1.º 100 %, Hecodes98 95 %, 2.º–3.º se cruzan.
     - **⏰ Próxima revisión: cuando FC Aston Huila llegue a 50 partidos** (32 el 2026-11-25): factor de la media del Pro, Ubicación y repetir las regresiones.
   - **v2.39 (2026-11-23, pedido del usuario):** Partidos → jugadores de un partido → tocar uno muestra sus datos DE ESE PARTIDO (`toggleMatchPlayerDetail`, `matchPlayerDetail`, `api.getMatchPlayerDetail`), no el historial; "Ver su historial →" abre el detalle. `onActivate` ahora pasa el evento también con el teclado.
   - **v2.38 (2026-11-22, REGLA DEL USUARIO: nunca dos colores parecidos en ninguna gráfica).** `--s1..--s5` nuevos, validados con `validate_palette.js --pairs all` (las líneas se cruzan): oscuro `#3987e5,#bb3f00,#51aa3c,#d462b2,#5fd3c8` (peor par normal 18,6, daltonismo 8,0; el aguamarina queda fuera de la banda de claridad a propósito: uno más oscuro se confundía con el verde); claro `#2a78d6,#e16c10,#23690d,#971c65,#29a895` (19,2 / 9,8; el aguamarina < 3:1, mitigado con el nombre al lado). **Más de 5 colores no pasan los pisos**: del 6.º en adelante, gris. `personColor` asigna por club, ordenado por partidos según EA (`state.members`), no por aparición en la sesión (antes Aston quedó con los dos verdes, slots 3 y 6). Al agregar gráficas nuevas, usar `personColor` o colores validados; no inventar tonos.
   - **v2.37 (2026-11-22, pedido del usuario):** los filtros "Datos" (`passesKinds`) se aplican también a lo agregado con "+ Añadir dato"; lo oculto sigue en `addedCols` y el menú lo lista. El menú solo ofrece datos que pasan los filtros.
   - **v2.36 (2026-11-22, pedido del usuario):** indicadores de carga (`withLoading` envuelve `refresh` y `openPerson`; barra `#loading-bar`, contenido atenuado, esqueleto `#first-load` con `body.first-load`; aparecen tras 150 ms y respetan `prefers-reduced-motion`). **Dato del usuario:** el juego solo deja empezar partidos con 2+ humanos (`LINEUP_MIN_HUMANS`).
   - **v2.35 (2026-11-22, pedido y aprobado por el usuario): "Alineación sugerida · 4-3-3 (2)", experimental, arriba de "Por posición"** (`renderLineup`, `lineupData`, `LINEUP_METRICS` en `app.js`; todo en el navegador desde `state.timeline`).
     - **Verificado:** el JSON de EA no trae formación, puesto exacto ni lado; solo 4 posiciones. Izquierda/derecha es imposible.
     - **Paso 1, línea:** índice de calificación frente a los demás en esa línea − 1 error típico (`LINEUP_MIN_SD` 0,6) + contexto `LINEUP_CTX_WEIGHT` (8) × (pts/partido del equipo con él ahí − del club) × n/(n+5). Mínimo 3 PJ en la línea; cupos 3/3/4/1.
     - **Paso 2, puesto:** ajuste por datos del puesto (volumen por 90 y % acercado al promedio de la línea con k intentos; pedido del usuario: "todos los datos útiles", volumen y eficacia), z frente a compañeros de línea; con 2+ humanos en la línea se llena primero el 9 o el pivote.
     - **Código 174 ("Regates*") fuera de la alineación:** 19/90, más que los pases completados en 133/176 registros, r 0,82 con pases y 0,89 con conducciones. La comunidad (issue #1) dice que coincidió exacto con "regates completados" de la pantalla del juego (1 partido, 8 jugadores): **pendiente que el usuario lo compare con la pantalla del juego** (valores enviados el 2026-11-22). Sigue en el ranking y en la fórmula sin cambios.
     - Códigos sin nombre investigados (8, 114, 178, 195, 196, 98): ninguno mide "pedir el balón"; ver la conversación del 2026-11-22 (8 ≈ pase de cabeza, 195/196 = tipos de tiro desviado, 178 ⊂ aviso "sin buena opción", 114 ⊂ pases adelante completados).
   - **v2.34 (2026-11-22, pedido del usuario: "1, 6, 9, 10, 11, 12, 13, 14" + conducciones):** migración **025** con vistas de solo lectura (`v_member_career`, `v_member_profile`, `v_playoff_achievements`, `v_opponent_snapshots`); detalle del jugador → "En todo FC 27" (carrera de EA, **de todos sus clubes**, verificado: PinedaDS 56 = 34 + 22) y "Su Pro"; Partidos → foto de EA del rival al abrir un partido y en "Rivales repetidos" (solo hay fotos desde el 16-nov); Club → "Logros en play-off" (EA aún no da ninguno; se muestra cada campo tal cual hasta conocer su forma); "+ Añadir dato" → pases hacia atrás y hacia los lados, conducciones/90, y "sin confirmar": malos pases (151), penales tirados (203), goles de penal (46), goles de cabeza (125). Nada entra en la fórmula.
   - **BETA (decidido con el usuario el 2026-11-16, v2.10):** etiqueta "Beta" junto a la versión.
     - **Qué es beta:** solo la forma de mostrar y analizar (pestañas, gráficas y fórmula). **Los datos de EA no.** El texto lo aclara.
     - **Criterios de salida (las tres condiciones):**
       1. La detección de temporadas funciona en un reinicio real, alrededor del 3-dic-2026.
       2. Hay al menos 50 partidos capturados.
       3. Pasan dos semanas sin cambios de estructura: pestañas nuevas o quitadas, o cambios en la fórmula. Las correcciones no cuentan.
     - **Revisar a mediados de diciembre de 2026.** Para quitarla: borrar el `.beta-tag` de `index.html` y la nota de `renderChangelog`.
   - **v2.11 (2026-11-16):**
     - **Gráficas a elección:** cada `[data-chart]` tiene un botón para mostrarla u ocultarla, recordado en `prefs.hiddenCharts`. "Vista → Gráficas" pone `body.no-charts` y oculta todas las `.chart-card`.
     - **App instalable (PWA):**
       - Archivos: `manifest.webmanifest`, `icons/` (generados con un script de Node propio, sin dependencias) y `sw.js`.
       - El service worker **no guarda nada en caché** a propósito: todo va a la red, así nunca se ve una versión vieja.
       - Solo se registra en https. **No se probó la instalación en un celular real.**
     - **Celular:** en Partidos se ocultan las columnas secundarias (`.m-hide`). El mensaje de las tablas vacías queda fijo a la izquierda.
   - **Documentación (2026-11-16):** `README.md`, `docs/manual-de-usuario.md` (para el equipo) y `docs/arquitectura.md` (técnica, con diagramas Mermaid). Actualizarlas al cambiar funciones.
   - **v2.7 (2026-11-16, pedidos del usuario):**
     - **Ranking:**
       - Botones "Datos": Totales / Proporciones / Oficiales / Experimentales.
       - "+ Añadir dato" para datos menos importantes, que se quitan con la ×. Se guardan en `localStorage`.
       - Se quitó el interruptor "Métricas avanzadas".
       - "Posiciones": todas, con el % de minutos, en vez de una sola.
       - Gráfica del dato ordenado.
     - **Cara a cara:** el jugador B puede ser el "Promedio del equipo". Los totales se suman y las tasas se recalculan; ver `teamAverageRow`.
     - **Duplas unificada,** calculada en el navegador: el equipo con y sin cada jugador, con gráfica divergente, y por jugador elegido las secciones "Con él" (junto a cada compañero) y "Sin él".
     - **Club:** resultados por semana y goles por partido.
     - **Datos parciales** (pedido del usuario): etiqueta "Parcial" si un dato falta en algunos partidos, y la columna se oculta si falta en más del 50 % (`coverage()`).
     - **Textos para el equipo:** sin códigos de EA.
     - **Fechas de Novedades:** se usa la hora de Colombia. La v2.4–2.6 decía 16/11 y era el 15/11.
     - **Ni goles de penal ni % de regates:** EA no los da. Ver `datos-ea.md` §2b.
   - **Mejoras del 2026-11-11 (noche):**
     - **Vista simple:** "Métricas avanzadas" arranca apagada y "Experimentales" activa (decisión del usuario). Cada navegador recuerda lo elegido en `localStorage`.
     - **Guía:** botón "Cómo leer esto" en la cabecera, un `<dialog>` con la explicación de cada pestaña.
     - **Título:** "EA SPORTS FC NN" sale de la temporada del club.
     - **Avisos de fallas:**
       - **Correo:** verificado en la configuración del usuario, *Actions: Email, Failed workflows only*. Los disparos van con su token, así que los correos le llegan a él.
       - **Discord, opcional:** `collector/scripts/notify.ts` (lógica en `src/alerts.ts`, con tests) avisa a la 3.ª falla seguida, cada 24 fallas después, y cuando el colector se recupera. Solo actúa si existe el secreto `DISCORD_WEBHOOK_URL`, que debe crear el usuario.
     - **API de GitHub `2026-03-10` (015):** la `2022-11-28` vence el 10-mar-2028. En la versión nueva el disparo responde 200, no 204.
     - **Dependabot:**
       - PR #1 (acciones v7) integrado.
       - Del PR #2 solo se aplicó `zod` 4.6.7.
       - `@types/node` queda en 22.x mientras el colector use Node 22: `dependabot.yml` ignora sus saltos mayores.
     - **Cambio de club y de temporada:** paso a paso en `docs/cambio-de-temporada.md`.
     - **Cara a cara** (pestaña nueva): compara dos jugadores dato por dato, de forma **visual**, sin texto de "es mejor en…" (pedido del usuario).
       - **Filas:** barras enfrentadas desde el centro, azul (A) y naranja (B). La paleta pasó `validate_palette.js` en los dos modos. Quien gana el dato lleva su barra en color fuerte y la del otro va atenuada.
       - **Marcador arriba:** datos ganados, empates y datos perdidos.
       - **Qué se juzga:** solo tasas (por partido, por 90 min, %), nunca totales. Primero va el rendimiento y después los índices relativos al rol.
       - **Empate (2026-11-15, pedido del usuario):** solo si los dos valores son iguales redondeados a los decimales que se muestran. Antes había un margen del 3 %, que el usuario cerró: 6,90 contra 6,70 debe tener ganador.
       - **Experimentales (*) dentro de cada tema** (ataque, pase, defensa, disciplina), no en una sección aparte. Llevan fondo teñido y aviso al pasar el cursor. El ranking ordena sus columnas igual.
       - El enlace `?a=ID&b=ID` sirve para compartir, y el detalle de cada jugador tiene un botón "Comparar con…".
     - **Podio y puesto (#):** siguen siempre al **mejor** de cada dato, no al orden de la tabla. Así el peor no sale "1º" al ordenar de menor a mayor.
       - Las columnas llevan `better`: `'low'` en rojas, variación, pérdidas, faltas, fueras de juego, penales y amarillas; `null` (sin podio) en nivel del rival, jugadores en cancha e incompletos.
       - Los empates comparten puesto. Sin podio si más de 3 empatan en el primero.
       - Solo suben al podio quienes tienen 3 o más PJ.
     - **Mejor división (verificado el 2026-11-11):** EA manda dos `bestDivision` contradictorios: `overallStats` = 4 y ranking de la temporada = 3, con la actual también en 3. La 1 es la más alta.
       - Hipótesis sin confirmar: la de `overallStats` cuenta otra cosa o está desactualizada.
       - `club.ts` ahora guarda la más alta entre las dos y la actual. Las fotos de días anteriores conservan el 4.
     - **"Nivel y división" en el detalle del jugador (2026-11-15, pedido del usuario):** contexto para valorar su rendimiento. **No** entra en ninguna fórmula; eso sigue pendiente.
       - **Fichas:**
         - Media al entrar y media actual, de la primera y la última foto de `member_snapshots`, tomando la más alta si tiene varias cuentas.
         - Si en la primera foto EA ya contaba partidos que no capturamos, la ficha dice "al iniciar registro".
         - División del primer partido con división registrada.
         - Nivel medio de los rivales.
       - **Tabla por división:** PJ, calificación media, V-E-D y nivel del rival.
     - **⚠️ División del juego = número de la API − 1 (confirmado por el usuario el 2026-11-16, v2.6).**
       - **Evidencia:** 100 D CILANTRO empezó en la 5ª del juego (API: 6) y hoy está en la 4ª (API: `currentDivision` 5, con 1 ascenso).
       - Por encima de la 1ª del juego está la **División Élite** (API: 1), identificada por el ícono que mostró el usuario (escudo morado con león). El análisis de Clubes de EA para FC 24 describe la pirámide "de la División 5 a la División Élite". En el código es `TOP_DIVISION_NAME` en `app.js`.
       - **En la base se guarda el número de EA tal cual**; `gameDivision()` traduce solo al mostrar, y el tooltip dice cómo lo envía EA.
     - **Divisiones (verificado en la respuesta de EA):** hay **6**. `overallStats` trae `finishesInDivision1..6`, y la 1 es la más alta.
       - 100 D CILANTRO, con su primer partido, quedó en 6ª.
       - No hay documentación oficial que lo confirme.
     - **Idea del usuario para la fórmula futura:** pesar el rendimiento según el nivel con que cada uno entra y la división.
       - Recomendación dada: usar el **nivel del rival por partido**, que es más fino que la división.
       - No usar la media del Pro para ponderar sin pensarlo, porque mide progreso del personaje, no rendimiento.
     - **Rediseño v2.0 (2026-11-15):**
       - **Paleta "grafito y azul eléctrico"**, elegida por el usuario entre 4 muestras.
       - **Cabecera:** 4 fichas (nivel, división, temporada y forma de los últimos 5) y la racha calculada con los partidos capturados.
       - **Filtros:** en una franja con menús "Fechas" y "Vista".
       - **Pocos datos:** aviso con menos de 10 partidos. Los jugadores con menos de 3 PJ se ven atenuados, y el podio vacío muestra un mensaje.
       - **Ranking en el celular:** tarjetas con un selector "Ordenar por", y mini tendencia de las últimas 5 calificaciones.
       - **Detalle del jugador:** pestañas Resumen, Rendimiento, Contexto y Partidos.
       - **Partidos:** goleadores y MVP de cada uno.
       - **Evolución semanal:** del equipo en Club y del jugador en Rendimiento.
       - **Duplicados quitados:** el nivel del rival en Avanzadas, y en Club la división, el V-E-D y los puntos.
     - **Versiones:** `dashboard/changelog.js` guarda la lista de versiones. La cabecera muestra la versión ("v2.0 · Novedades") y abre una ventana con los cambios de cada una.
       - **Al publicar un cambio visible, agregar una entrada arriba.**
       - **No atribuir funciones a personas** en lo que ve el equipo (pedido del usuario, 2026-11-15). Nada de "sugerencias de X": se describe lo que cambia.
     - **Fotos de jugadores (v2.1, migración 016, 2026-11-15):** bucket público `player-photos` de Supabase Storage, con un archivo `<person_id>.webp` por persona.
       - **Decisión del usuario, con el riesgo explicado:** cualquiera con el enlace puede subir, cambiar o quitar cualquier foto, **sin iniciar sesión**.
       - **Límites:** webp/jpeg/png de hasta 200 KB. Solo se aceptan nombres de personas que existen (`is_valid_player_photo_name`). El dashboard achica la imagen a 256 px webp antes de subirla.
       - **Verificado con la clave pública el 2026-11-15:**
         - Subir, listar, descargar y borrar funciona.
         - Una persona inexistente se rechaza (403), un archivo de otro nombre se rechaza y uno de 300 KB también (413).
         - La foto de prueba se borró.
       - **Costo:** el plan Free incluye 1 GB de Storage y 5 GB de transferencia; si se superan, no cobra.
       - Las fotos de personas borradas con `purge_club` quedan huérfanas; se pueden borrar desde Storage.
     - **Orden por importancia (pedido del usuario):** en Cara a cara y en la pestaña Rendimiento del detalle va primero el rendimiento y después "Relativo a su rol". La posición recomendada va al final.
     - **Gráficas del jugador (v2.2, 2026-11-15):**
       - **Rendimiento:** calificación vs. nivel del rival (dispersión con tendencia desde 3 PJ) y regularidad (histograma de calificaciones).
       - **Contexto:** dónde juega (minutos por posición) y calendario (días coloreados por calificación).
       - Las de ejes se dibujan al ancho real al mostrarse la pestaña, para que el texto no se encoja en el celular.
       - **El usuario autorizó usar los datos experimentales** en comparaciones y gráficas, siempre marcados con *.
     - **⚠️ REGLA DEL USUARIO (2026-11-16, v2.5, migración 018): guardar y mostrar los datos TAL CUAL los da EA. No ajustarlos.** Lo especial se señala con etiquetas, sin tocar los números.
       - 018 deshace la ponderación por minutos de 017: la calificación media y el % MVP vuelven a ser los de EA.
       - Los partidos abandonados vuelven a contar por defecto ("Excluir partidos abandonados" está apagado). Muestran el marcador de EA con la etiqueta "Abandonado".
       - **Etiquetas "↑ Entró X'" y "↓ Salió Y'"**, en Partidos, en el detalle del jugador y al desplegar los jugadores de un partido. Se deducen de `secondsPlayed` y `gameTime` (columna `player_match_stats.game_time`):
         - `gameTime` parece ser el reloj del partido cuando terminó la participación del jugador. Entró tarde si `gameTime − secondsPlayed > 60 s`; salió antes si su `gameTime` está más de 60 s por debajo del mayor del partido.
         - **Verificado en 2 casos reales:** AlxCampu, 2.845 s con `gameTime` 5.545 (entró al 45'); Andresjimene, 1.120 s con `gameTime` 1.120 cuando el partido llegó a 5.487 (salió al 19'). **No está documentado por EA.**
       - Lo que sigue de abajo sobre la ponderación y la exclusión por defecto quedó **reemplazado** por esta regla.
     - **Banca, abandonos e IA (v2.4, migración 017, 2026-11-16; verificado con datos reales de 100 D CILANTRO):**
       - **Banca:** un jugador jugó 47 de 92 min. `person_stats` pondera la calificación media y el % MVP por segundos jugados; los PJ siguen contando enteros.
         - Partidos y el detalle del jugador marcan "Parcial" con menos del 75 % del tiempo.
         - EA no dice si entró tarde o salió antes.
       - **Abandonos:** hubo partidos cortados en 29 y 65 min, con marcadores asignados por EA (3-0 y 0-3). En el de 0-3 un jugador había marcado.
         - "Excluir incompletos" viene **activado por defecto**.
         - Si se incluyen, el marcador se muestra como "por abandono".
       - **IA:** EA solo da las estadísticas de los humanos, pero `goals_for` incluye los goles de la IA (por ejemplo, en un 5-2, 3 fueron de la IA). Goles de la IA = `goals_for` − goles humanos, sin abandonos.
         - Se muestran en Partidos y en Club ("Goles: jugadores / IA").
         - **No se cambió el denominador de "Participación en goles"**, que sigue usando todos los goles del equipo. Con solo los goles humanos podría pasar del 100 %, porque una asistencia a un gol de la IA cuenta como G+A pero ese gol no estaría en el denominador. EA no dice qué gol asistió cada uno.
     - **Escudo real:** EA manda `details.customKit.crestAssetId` (99020510 para 100 D CILANTRO) y `crestColor`. **Desde la v2.8 (020) sí se usa:** la dirección de la imagen sale de la investigación de la comunidad, se verificó (HTTP 200) y el usuario confirmó que es su escudo.
     - **Nombres de arquetipos:** mapeo de la comunidad (Interactive-63, issue #5, nov. 2026), no oficial.
       - Los deducidos sin confirmar llevan "?": 1 y 2 (porteros), 4 (Boss), 7 y 9.
       - Contrastado con nuestros datos: 4, 5 y 8 cuadran con las posiciones jugadas. El 13 (Target Man) aparece sobre todo en el medio, aunque la comunidad lo ve un 95 % de las veces como delantero.
       - El número 30 aparece en porteros y no tiene nombre conocido.
   - **Cambios del 2026-11-11 (tarde):**
     - La pestaña "Por posición" se unió a "Por rol", con un selector "Relativo al rol / Valores reales por posición", porque era redundante.
     - Se eliminó `ea-probe.yml`.
     - La cabecera muestra un aviso del disparo desde Supabase (`dispatch_status()`, 014) solo si falta el token, si GitHub lo rechaza o si no hay respuestas recientes.
     - **División al capturar (014):** el colector anota `matches.club_division` en partidos **nuevos** de menos de 6 h, con la división leída en esa misma ejecución. Nunca la pisa después. La vista usa esa división y, si falta, la foto diaria.
     - Revisado en celular (375 px): ninguna pestaña desborda la página.

### Por qué así (no reabrir sin un motivo nuevo)

- **Postgres en vez de archivos JSON en el repo.** El espacio no es el motivo: son ≈12 KB por partido, unos 12 MB por año con 1.000 partidos. Se eligió por la **flexibilidad de consultas** (SQL), las varias temporadas y la posibilidad de un repo privado.
- **Cada 30 min y no cada 15:**
  - En repos privados, GitHub Free incluye 2.000 min/mes de Actions y redondea cada ejecución al minuto entero. Cada 15 min serían ≈2.880 min, por encima del límite; cada 30 min, ≈1.440.
  - 30 min es seguro frente al límite de 10 partidos: cada partido dura ~20 min reales, así que 10 partidos son ~3 h.
  - En repos públicos los minutos son ilimitados, y se podría bajar a 15 min.
- **Nube y no la PC del usuario:** él no está presente en todos los partidos.

## 4. Hallazgos verificados de la API de EA (2026-11-10)

No hay API oficial. Se usan los endpoints públicos que lee la web de Clubes de EA.
- **Base:** `https://proclubs.ea.com/api/fc/`. Peticiones GET sin clave, cuenta ni cookie.
- **Plataforma:** `common-gen5` (PS5, Xbox Series y PC). `common-gen4` devuelve HTTP 400 desde FC 27.
- **⚠️ Límite crítico:** EA devuelve **máximo 10 partidos por tipo**, aunque se pidan más. Un partido que salga de esa ventana sin haberse guardado **se pierde para siempre**.
- **Endpoints útiles:**
  - `allTimeLeaderboard/search?platform&clubName`: buscar el club por nombre.
  - `clubs/matches?platform&clubIds&matchType&maxResultCount`: partidos. `clubIds` acepta **un solo** ID, aunque el nombre esté en plural.
  - `members/stats?platform&clubId`: totales por miembro, útiles para conciliar contra la suma de partidos.
- **Los IDs de club cambian cada año.** Hay que buscar el club por nombre y no guardar un ID fijo de una temporada a otra.
- **Prueba real:** una consulta desde un servidor de Anthropic recibió HTTP 200 con datos de FC 27.
  - La documentación de `proclubs-sdk` reporta 403 y tiempos de espera intermitentes desde servidores, y que `curl` falla mientras `fetch` de Node funciona.
  - **Verificado desde GitHub Actions (2026-11-11, una ejecución):** el workflow `ea-probe.yml` (eliminado el 2026-11-11 por redundante: el colector ya lo comprueba en cada ejecución; runner `ubuntu-latest`, `proclubs-sdk` 0.3.4) buscó el club y descargó sus 10 partidos de liga sin 403.
    - Es una sola muestra. Si EA bloquea de forma intermitente, se verá en `collector_runs` cuando el colector corra cada 30 min.

### Forma de un partido (`clubs/matches`)

- **Nivel partido:** `matchId` (string), `timestamp` (Unix, segundos), `clubs`, `players`, `aggregate`.
- **`clubs[clubId]`:** `goals`, `goalsAgainst`, `wins`, `losses`, `ties`, `result`, `winnerByDnf` (victoria porque el rival abandonó), `details.name`, etc.
- **`players[clubId][playerId]`:**
  - El `playerId` es un **ID numérico de cuenta, estable**. Úsalo como llave, no el nombre.
  - Campos: `playername`, `pos` (`forward` / `midfielder` / `defender` / `goalkeeper`), `archetypeid`, `rating` (string, p. ej. `"7.40"`), `goals`, `assists`, `shots`, `passattempts`, `passesmade`, `tackleattempts`, `tacklesmade`, `mom` (MVP, `"0"`/`"1"`), `redcards`, `saves`, `goalsconceded`, `cleansheetsdef`, `cleansheetsgk`, `secondsPlayed`, `gameTime`.
  - Atajadas detalladas: `parrySaves`, `punchSaves`, `reflexSaves`, `crossSaves`, `ballDiveSaves`, `goodDirectionSaves`.
  - Además: `match_event_aggregate_0..3`, `wins`, `losses`, `realtimegame`, `realtimeidle`, `vproattr`, `vprohackreason`.
- **Casi todos los números llegan como string.** Hay que convertirlos.
- **`match_event_aggregate_*`:** cadenas como `"0:1,1:4,100:2,..."` (código de evento : cantidad), **sin documentar**. Puede partirse en varios campos.
  - **Hipótesis sin confirmar:** podrían contener regates u otras acciones que la API no expone directamente.
  - Guárdalas crudas; descifrarlas queda pendiente.
- **No existen** campos directos de regates, duelos, posesión ni distancia recorrida. La comunidad le pide a EA que los exponga.

### `proclubs-sdk` (Node.js) — lo leído en su documentación

- **Docs:** https://proclubs-sdk.mintlify.app. Repo: https://github.com/alex-jordan547/proclubs-sdk.
- `new ProClubsClient()`: usa un perfil de red tipo Chrome, valida con Zod y hace reintentos acotados (`maxAttempts` de 1 a 5).
- `proclubs.clubs.search({ name, platform })` → `ClubSummary[]` con `clubId`, `clubName`, etc.
- `proclubs.matches.list({ clubId, type, limit, platform })` → `ClubMatch[]`, con la forma de la sección anterior. Los campos crudos se preservan.
- **Errores (extienden `ProClubsError`, con propiedad `code`):** `ProClubsHttpError` (`status`, `endpoint`, `retryAfterMs`), `ProClubsNetworkError`, `ProClubsTimeoutError`, `ProClubsResponseError`, `ProClubsValidationError`, `ProClubsAbortError`.
- Reintenta 429/502/503/504 y fallas de red. **No envuelvas el cliente en un bucle de reintentos ilimitado.**
- **Verificado (2026-11-10, v0.3.4 ejecutada):**
  - La firma de `clubs.search` y `matches.list` coincide con lo de arriba.
  - `clubId` llega como string.
  - La búsqueda por nombre es **parcial**: hay que filtrar por nombre exacto.
  - Desde una PC doméstica, el SDK recibe datos, mientras `Invoke-WebRequest` recibe 403 (el SDK usa `impit`).
  - `clubs[id].result` es un código (1 victoria, 2 derrota, 4 empate, 10 abandono con derrota): el resultado se toma de `wins` / `losses` / `ties`.
  - `secondsPlayed` está en segundos de juego.
  - Detalle completo en `collector/README.md`.

### Proyecto de Supabase real (creado el 2026-11-11)

- **Organización:** "FC Aston Huila", plan **Free**.
- **Proyecto:** `proclubs-stats`, ref `lubikomzgxzuxdaosqxb`, URL `https://lubikomzgxzuxdaosqxb.supabase.co`, región `us-east-1`, cómputo Nano (gratis).
- **Opciones de creación:**
  - *Data API*: activada.
  - *Automatically expose new tables*: **desactivada**, la recomendación de Supabase. Por eso existe la migración 004 de permisos explícitos.
  - *Automatic RLS*: desactivada.
- **Migraciones 001–004:** aplicadas en el SQL Editor el 2026-11-11, en una sola ejecución (una transacción).
- **Verificado con consultas al catálogo:**
  - Las 7 tablas tienen RLS. Hay 1 política de lectura por tabla, salvo `match_raw`, que no tiene ninguna.
  - `anon` no escribe en ninguna tabla. No lee `match_raw`, y de `collector_runs` solo lee algunas columnas.
  - `service_role` escribe en todas las tablas.
  - `anon` no ejecuta `merge_persons`, `purge_club` ni `accounts_assign_person`.
- **Primera ejecución real (2026-11-11, `workflow_dispatch` de `collect.yml`): éxito.**
  - Guardó, del club de prueba, 10 partidos con su JSON crudo, 50 filas de stats y 7 cuentas/personas.
  - Resultados: 5 derrotas, 3 empates y 2 victorias. Coinciden con el fixture.
  - `collector_runs` la registró como `success`, con 10 partidos vistos y 10 nuevos.
  - Desde entonces corre sola cada 30 min (minutos 7 y 37).
- **Secretos del repo:** `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`, cargados el 2026-11-11.
- **Variables del repo:** `EA_CLUB_NAMES` (obligatoria desde el 2026-11-15: sin ella el colector falla con un error claro) y `SEASON` (opcional, `FC27` por defecto).
  - **Valor actual (2026-11-15):** `EA_CLUB_NAMES` = `100 D CILANTRO`.
  - **Varios clubes (2026-11-11):** el usuario seguirá un **segundo equipo propio**, con otras personas; el nombre aún no está definido.
    - `EA_CLUB_NAMES` acepta varios nombres exactos separados por **`;`** (un nombre puede tener comas), p. ej. `FC Aston Huila;Otro Club`. `EA_CLUB_NAME` se sigue aceptando.
    - El colector registra una ejecución en `collector_runs` por club. La falla de uno no impide capturar los demás, pero sale con código 1.
    - El dashboard muestra un **selector de club** si hay más de uno. La URL lleva `?club=ID` para compartir; todo se filtra por `p_club_id` o `club_id`.
    - Las **personas son globales**: si alguien juega en los dos clubes, se une igual con `merge_persons`, y sus números se separan por club gracias al filtro.
- **Protección para invitar colaboradores (2026-12-01, pedido del usuario: "invitarlo y proteger main").** En un repo personal todo colaborador tiene escritura, y los secretos del repo los puede leer un workflow subido en CUALQUIER rama. Hecho:
  - **Ruleset "Proteger main"** (id 28517241): PR obligatorio con 1 aprobación, revisión de CODEOWNERS, la aprobación cae si hay pushes nuevos, sin borrado ni *force push*. **Excepción: el rol administrador** (el usuario, y por eso este agente con su `gh`) puede seguir subiendo directo a main.
  - **`.github/CODEOWNERS`**: `* @PinedaS`.
  - **Entorno `produccion`** con política de despliegue **solo rama `main`**; `collect.yml` (job `collect`) y `backup.yml` (job `backup`) lo declaran. Cada ejecución queda registrada como un "deployment" del entorno (es normal).
  - Token de los workflows: solo lectura por defecto y sin poder aprobar PR (ya estaba así).
  - **Secretos: movidos al entorno el 2026-12-01 y BORRADOS del repo** (el repo tiene 0 secretos). El usuario cargó `SUPABASE_SERVICE_ROLE_KEY` (sacada del panel de Supabase; su `collector/.env` local tiene la clave vacía) y `BACKUP_PASSPHRASE` en su terminal; `SUPABASE_URL` (pública) la cargó el agente. Los valores solo los tiene el usuario: **nunca pedirlos ni escribirlos en el chat**. Si la contraseña de respaldos es nueva, los respaldos anteriores al 2026-12-01 necesitan la vieja.
  - **Verificado el 2026-12-01:** colector y respaldo en `success` usando solo el entorno (respaldo nuevo en la rama `backups`); una rama de prueba con un workflow `on: push`: el job que pidió `produccion` fue rechazado y el que no lo pidió no tenía secretos (rama y ejecución borradas después).
  - **Primer colaborador: Hecodes98** (Hector Cardona, compañero del equipo), invitado por el usuario el 2026-12-01 (el agente no pudo enviar la invitación: el clasificador de permisos la bloqueó). Su aprobación en un PR no basta: CODEOWNERS exige la del dueño.
  - **Documentación para aportantes (2026-12-01):** `CONTRIBUTING.md` (flujo de PR, entorno local sin claves, pruebas, reglas del proyecto resumidas de este archivo) y `.github/PULL_REQUEST_TEMPLATE.md`. Al cambiar una regla del proyecto, actualizar también `CONTRIBUTING.md`.
- **Clave del colector:** en proyectos nuevos, la clave *secret* (`sb_secret_...`) reemplaza a la `service_role` antigua y actúa con ese rol. Va **solo** en los secretos de GitHub y en el `.env` local, nunca en el repo.

### Supabase plan gratis (fuentes de 2026)

- 500 MB de base de datos y 2 proyectos activos.
- **Se pausa tras 7 días sin actividad.** Conserva los datos, pero hay que restaurarlo a mano.
  - **Inferencia:** el colector escribiendo cada 30 min lo mantiene activo.
  - **Riesgo residual:** si EA se cae más de una semana, no hay escrituras y el proyecto se pausa. Considerar un *heartbeat* (registro de cada ejecución en una tabla `collector_runs`, incluso cuando no haya partidos nuevos).

## 5. Clubes seguidos y datos de prueba

**Estado (2026-11-15):**

- **Se sigue "100 D CILANTRO"**, el equipo secundario del usuario con otros amigos, `clubId` 2240695, `common-gen5`.
  - EA lo encontró por nombre exacto.
  - La primera captura (ejecución manual del 2026-11-15, 17:34 UTC) guardó su único partido: liga, 0-5. Jugaron PinedaDS, Andresjimene y ayala14pv.
- **El club de prueba "Aston Huila" (1330384) fue borrado** con `purge_club(1330384)` el 2026-11-15, a pedido del usuario.
  - Verificado después: 0 partidos, 0 JSON crudo y 0 fotos de ese club.
  - Quedaron 3 cuentas y 3 personas, todas de 100 D CILANTRO. El registro `collector_runs` se conservó.
  - Lo de abajo sobre el club de prueba queda como historia.
- **FC Aston Huila se sigue desde el 2026-11-16** (`clubId` **2171706**, `common-gen5`).
  - **Primer partido:** liga, 2026-11-16 20:52 UTC, derrota 3-6 contra Miralys FC. Jugaron PinedaDS y Henoxerwtf.
  - **Confirmado:** la búsqueda de EA solo lista clubes con partidos jugados. Antes del primer partido daba 0 resultados; después, 1 con coincidencia exacta.
  - **`EA_CLUB_NAMES` = `FC Aston Huila;100 D CILANTRO`.** El usuario la cambió el 2026-11-16 desde su Chrome; GitHub pidió confirmar con su passkey.
  - **Verificado en la captura de las 21:02 UTC:**
    - partido, jugadores y foto del club guardados;
    - división API 6 (5ª del juego) y división del rival API 4;
    - **escudo:** el propio (`crestAssetId` 99160313, flor de lis) **no es** el del club, según el usuario. Trae `customKit.dCustomKit` "0", y 100 D CILANTRO trae "3".
      - **Regla:** `dCustomKit` 0 = no usa escudo propio, sino el de `teamId`. **Confirmada por el usuario el 2026-11-16** en los dos clubes: con 0, el de Atlético Nacional (101100) es el correcto; con 3, el propio de 100 D CILANTRO.
      - `crestOf()` en `club.ts` deja `crest_asset_id` en null en ese caso, y el dashboard usa el `teamId`;
    - temporada 2 heredada de 100 D CILANTRO;
    - PinedaDS es la misma persona (`person_id` 9) en los dos clubes.
  - El dashboard muestra el selector de club.


**Club del equipo: "FC Aston Huila"** (creado el 2026-11-10; todavía sin partidos jugados).
- **Verificado (2026-11-10):** `clubs.search("FC Aston Huila")` devuelve `[]`.
  - **Hipótesis sin confirmar:** la búsqueda (`allTimeLeaderboard/search`) solo lista clubes con partidos jugados. Hay que volver a buscarlo después del primer partido.
  - Mientras no aparezca, el colector falla con `ClubNotFoundError` y sale con código 1.
- **Nombre casi igual al del club de prueba.** Buscar "Aston Huila" ya devuelve "Aston Huila" y "Aston Huila FC", y devolverá también "FC Aston Huila". La coincidencia **exacta** del colector es la que evita mezclarlos; no la quites.
- **Mientras tanto:** desarrollar y probar con un club ajeno real de FC 27.
  - "Aston Huila", `clubId` **1330384**, `common-gen5`.
  - **NO es el club del equipo.** Sus jugadores son terceros: no pongas sus gamertags ni sus IDs de cuenta en el repo, que es **público**.
  - Los fixtures de `collector/test/fixtures` se guardan anonimizados con `scripts/anonymize.ts`, que `npm run fetch-fixture` ya aplica.
- **Club e ID por configuración** (variables de entorno, nada fijo en el código).
- Cuando creen su club: cambiar la configuración y borrar los datos de prueba.
- **Activar el colector ANTES de que empiecen a jugar con el club nuevo**, por el límite de 10 partidos.

## 6. Identidad de jugadores

- **Llave:** el `playerId` de EA. El `playername` puede cambiar.
- Se necesita una tabla de **personas** que agrupe varias cuentas. Ejemplo conocido: **Hecodes98 juega con dos cuentas (PS5 y PC) y es una sola persona.** Los rankings se calculan por persona.
- **Jugadores conocidos del equipo** (FC 26; confirmar en FC 27): PinedaDS (el usuario), Henoxerwtf, Andresgj061298, Hecodes98 (dos cuentas), X_The_Unlucky_X, Andresjimene.

## 6b. Plataformas (PC + PS5)

- El equipo mezcla PC y PS5. `common-gen5` agrupa PS5, Xbox Series y PC en un solo grupo de juego cruzado: un club, un solo `platform` en todas las llamadas.
- Cada jugador trae su ID de cuenta sin importar la plataforma. El colector no distingue plataformas.
- Las cuentas múltiples de una misma persona (p. ej. Hecodes98 en PC y PS5) se unen en la tabla de personas.

## 6c. Contingencia y detección de fallas

| Falla | Contingencia |
|---|---|
| EA bloquea las IPs de GitHub (403) | Plan B: el mismo colector en un dispositivo de casa siempre encendido. El *upsert* idempotente permite correr **nube + casa a la vez** como redundancia. Diseñar el colector para ejecutarse igual en ambos sitios (solo variables de entorno). |
| GitHub Actions se retrasa o salta ejecuciones | **⚠ Verificado (2026-11-11): el cron NO es confiable.** Entre las 03:50 y las 16:28 UTC hubo **1 sola ejecución programada** de ~25 esperadas (el workflow estaba activo). El margen de 30 min **no** basta. **Pendiente:** un disparador externo gratuito (ver pendiente 8). |
| La API de EA cae por completo | Los partidos que salgan de la ventana de 10 **se pierden**. Mitigación: conciliar contra `members/stats` (totales por jugador que mantiene EA) para recuperar al menos los totales de la temporada. Último recurso: capturas manuales de la Plantilla del juego. |
| EA cambia campos o el SDK se rompe | JSON crudo en `jsonb`, versión del SDK fijada, error claro (no fallar en silencio). |
| Supabase se pausa | Se restaura desde el panel; los datos se conservan. |
| Cambio de ID del club (nueva temporada) | Buscar el club por nombre desde la configuración. |

**Detección (obligatoria):**
- Tabla `collector_runs` con cada ejecución (inicio, fin, estado, partidos nuevos, error).
- El dashboard muestra "última captura exitosa hace X" con alerta visual si supera un umbral.
- El proceso debe terminar con código de salida distinto de 0 cuando EA o Supabase fallen, para que GitHub marque la ejecución como fallida.
- Opcional: aviso a un *webhook* de Discord tras N fallas consecutivas.

## 7. Pendientes y decisiones abiertas

1. ~~Repo público o privado.~~ **Decidido (2026-11-10): público.**
   - Dashboard en GitHub Pages, y minutos de Actions ilimitados.
   - **Riesgo:** GitHub desactiva los workflows programados de un repo público tras **60 días sin actividad** en el repo. Hay que mitigarlo en el paso 4 (p. ej. un *keepalive*).
2. **Fórmula de "mejor jugador": EXPERIMENTAL desde la v2.10 (2026-11-16, aprobada por el usuario).** Pestaña "Mejor jugador" (`computeBest` en `app.js`). **No cambiar criterios, pesos ni el mínimo sin que el usuario lo pida.**
   - **Pesos fijos, iguales para todos** (decisión del usuario; v2.12, 2026-11-16): calificación frente al rol **25** (era 30 hasta la v2.15), ataque frente al rol 15, defensa frente al rol 15, pase frente al rol 10, impacto (% de victorias con él − sin él) 10, MVP frente al promedio 10, **juego limpio 5**, regularidad 5 y **ubicación* 5**. "Ante rivales fuertes" se quitó: lo cubre el ajuste por dificultad.
   - **Ubicación* (v2.15, 2026-11-16, decisión del usuario):** % en posición = en / (en + fuera), con los contadores `in_position_exp` / `out_of_position_exp`. **Absoluto, a pedido del usuario:** no se compara con el rol, no se corrige por pocos partidos ni por dificultad, y la nota es el % tal cual (`absolute: true`).
     - Se le mostró antes que depende mucho de la posición (con 42 registros: delanteros 75,6 %, medios 99,2 %, defensas 96 %, arquero 100 %) y eligió igual medirlo por su cuenta.
   - **Ajuste por dificultad (v2.12, aprobado por el usuario, opción B):** en calificación, ataque, defensa y pase, cada partido se multiplica por división × rival.
     - **División:** +5 % por división sobre la 5ª (API 6 = ×1,00; Élite = ×1,25).
     - **Rival:** su nivel / el nivel medio de los rivales del club, recortado a 0,85–1,15.
     - Lo malo (pérdidas, entradas peligrosas) se **divide** por el factor.
   - **Factor de nivel del jugador (v2.13, pedido y aprobado por el usuario):** la misma actuación vale más con una media del Pro más baja.
     - **Cálculo:** factor por partido = media del equipo / su media ese día, recortado a 0,90–1,10. Se multiplica con la dificultad, en los mismos cuatro criterios.
     - **Fuente:** la foto diaria `member_snapshots`, por cuenta (`playername`), del día del partido o la anterior más cercana. Antes de la primera foto se usa la primera; sin fotos, ×1.
     - **Se eligió la media de cada día y no la de entrada** (decisión del usuario): así no se pierde el mérito de los partidos jugados con nivel bajo.
     - **Media por arquetipo (v2.14, migración 022, pedido del usuario):**
       - **Verificado el 2026-11-16:** EA da **una sola** `proOverall` por miembro y club, sin decir de qué arquetipo es. Los partidos traen `archetypeid`, pero no la media.
       - **Hipótesis sin confirmar:** esa media es la del arquetipo de su último partido en ese club. Indicio: PinedaDS tenía 76 en 100 D CILANTRO y 77 en FC Aston Huila, con el mismo arquetipo y un partido más reciente en Aston.
       - **Captura:** el colector anota `player_match_stats.pro_overall` en el partido nuevo y reciente (< 6 h) más nuevo de cada jugador, justo después de capturarlo. Nunca la pisa.
       - **Dashboard:** el factor de nivel usa esa media. Sin ella, usa la foto diaria y lo avisa ("exacta en N de M"). "Media (EA)" muestra una media por arquetipo si hay datos (`archLevelsByPerson`).
       - **Pendiente: verificar la hipótesis** con partidos en los que alguien cambie de arquetipo.
       - **Intervalo de 15 min:** un partido dura ~20 min reales, así que no caben dos partidos completos entre dos capturas. No hace falta acortarlo.
   - **Criterios compuestos (v2.12, datos y pesos aprobados por el usuario):** cada dato es un índice frente al rol (por posición y por minutos), con un recorte de ×0,25–×2,5. Ver `SUB` en `app.js`.
     - **Ataque (v2.15):** G+A/90 30, conversión 15, regates*/90 10, rival superado*/90 10, 2ª asistencias*/90 10, tiros/90 10, tiros a puerta %* 5, conducciones*/90 5, faltas recibidas*/90 5.
     - **Defensa (v2.15):** entradas/90 20, % de entradas 15, intercepciones*/90 20, recuperaciones*/90 15, balones quitados*/90 10, aéreos*/90 10, % de entradas limpias* (limpias / ganadas) 5, entradas peligrosas*/90 (menos es mejor) 5.
     - **Defensa del arquero (v2.14, aprobada por el usuario):** % de atajadas 50, goles recibidos/90 (menos es mejor) 20, atajadas/90 15, vallas invictas por partido 15.
       - **Se aplica por posición:** los minutos de arquero usan la defensa de arquero y no cuentan en el ataque. Si alguien jugó de arquero y de campo, su defensa combina las dos según sus minutos.
       - Si hay un solo arquero en el club, sus índices dan 100, y la pestaña lo avisa.
     - **Pase (v2.15):** precisión 25, pases/90 15, filtrados*/90 15, pérdidas*/90 (menos es mejor) 15, pase adelante %* 10, pase largo %* 5, primer toque*/90 5, decisiones %* 5, pases a fuera de juego*/90 (menos es mejor) 5.
   - **v2.16 (2026-11-17, pedido y aprobado por el usuario tras revisar su diferencia con AlxCampu):**
     - **Comparar con los demás:** en calificación, ataque, defensa y pase, el promedio de la posición excluye al propio jugador. Sin nadie más en esa posición, esos minutos no cuentan; si no hay con quién compararlo en ninguna de sus posiciones, el criterio queda en 100 (neutro, `neutral`). Con pocos partidos de los demás, la razón se acerca a 1: `1 + (r − 1) × n / (n + 5)` (`peerTrust`).
     - **Arquetipo:** ataque + defensa = 30 %, repartido por minutos de campo según la familia (`ARCH_FAMILY`): ofensivo (9, 10, 11, 12, 13) 20/10, equilibrado (6, 8) 15/15, defensivo (3, 4, 5, 7) 10/20; desconocido = equilibrado. Comparar solo contra el mismo arquetipo no sirve: cada persona tiene uno distinto.
     - **Nota según la dispersión:** `50 + 15 × (adj − 100) / máx(desv. típica del criterio entre los del ranking, 5)`, recortada a 0–100. Antes era `50 + (adj − 100)`, y el MVP (10 %) movía más que la calificación (25 %). Ubicación sigue absoluta.
     - **Efecto con datos reales:** en 100 D CILANTRO la diferencia con AlxCampu **creció** (de 69,6–55,2 a 74,8–54,8), porque él también tiene más calificación y ahora pesa su 25 %. Antes de aprobar la normalización se le avisó que en CILANTRO agrandaría la diferencia. En FC Aston Huila bajó (de 57,4–49,5 a 54,8–51,7).   - **v2.17 (2026-11-17, aprobado por el usuario):**
     - **Impacto:** la corrección usa `min(partidos con él, sin él)` en vez de sus PJ (`impactN`); con menos de 5 partidos sin él (`BEST_IMPACT_MIN_WITHOUT`) queda en 100 (`impactNeutral`).
     - **Amistosos ×0,5** (`BEST_FRIENDLY_WEIGHT`, `matchWeight`) en todos los criterios de la fórmula, en la corrección por pocos partidos (PJ efectivos) y en el impacto. MVP y regularidad se calculan ahora desde la línea de tiempo, con ese peso. Los datos y las demás pestañas no cambian.
     - Con datos reales de CILANTRO (sin amistosos capturados) casi no cambió: PinedaDS 58,8 → 59,1; Andresjimene 48,1 → 49,3 (impacto neutro: 2 partidos sin él).   - **v2.18 (2026-11-17, aprobado por el usuario):**
     - **Dificultad en todos los criterios:** MVP = Σ MVP × `_d` (división × rival × nivel); juego limpio divide las sanciones por `_d`; regularidad sobre calificación × `_d`; impacto pondera cada victoria por división × rival (`_diff`, sin el nivel: es resultado del equipo). Ubicación sigue absoluta.
     - **Regularidad:** semidesviación (solo partidos por debajo de su media).
     - **Jugadores en cancha** (`teamSizeFactors`): para cada dato por 90, factor = producción del club por 90 con ese `team_size` ÷ producción general, acercado a 1 con n ÷ (n + 5) partidos y recortado a 0,5–2; el dato del partido se divide por el factor. Los % no se ajustan.
     - **Abandonados:** `_mw` × mín(1, mayor `seconds_played` del partido ÷ 5400).
     - **Verificado (2026-11-17):** EA no da el nivel del arquetipo (1–50); `members/stats` solo trae `proOverall`. Y la media por partido de AlxCampu fue 80–81 con el arquetipo 4 y 79 con el 10, un buen indicio de que EA manda la media del arquetipo del último partido.
     - **Fuerza del factor de nivel:** se queda proporcional (tope ±10 %). Recomendación dada: revisarla con ~50 partidos, midiendo con los datos cuánto sube la calificación de una persona por punto de media; hoy no se ve relación (Andresjimene 7,39 con 81 y 6,84 con 82).
   - **v2.19 (2026-11-18, aprobado por el usuario):** cada MVP pesa además `team_size / promedio de humanos del rango` (con 3 humanos vale 1,5 veces lo que con 2). Hallazgo del 2026-11-18: la calificación media de EA es 8,13 con 2 humanos y 7,17 con 3 (31 partidos); **la calificación todavía no se ajusta por humanos** (propuesta A, pendiente de decidir). Con división × rival aplicados la diferencia sigue: 8,37 frente a 7,69, y dentro de cada persona también (AlxCampu +1,0; PinedaDS +0,85; Andresjimene +0,57).
   - **v2.33 (2026-11-22, aprobado por el usuario):** Ataque suma "Tiros desde el área %*" (w 5: área ÷ (área + afuera), tiros por zona verificados). De los datos nuevos de la 024 fue el único relacionado con los puntos del equipo (r 0,20, con efecto fijo por persona y posición) y que casi no repite lo ya contado (0,21 con G+A/90); goles de afuera, al primer toque y asistencias de córner repiten goles/asistencias, y aéreos y pases hacia adelante no se relacionan (r ≈ 0). Los aéreos que ya están en Defensa tampoco (−0,00): revisar a los 50 partidos. Efecto: CILANTRO AlxCampu 77,4 → 77,7, PinedaDS 64,7 → 64,6, Andresjimene 55,2 → 55,1; Aston sin cambios de más de 0,1.
   - **Escudo de FC Aston Huila (2026-11-22):** EA manda ahora `teamId` 243 (antes 101100, Atlético Nacional) con `dCustomKit` 0, también en el partido de las 20:35 UTC; el dashboard muestra el escudo de 243 según la regla. Pendiente que el usuario confirme si cambiaron el equipo base en el juego.
   - **v2.32 (2026-11-22, pedido del usuario: "verifica todo, corrige lo equivocado, muestra lo útil y guarda el resto"):** migración **024** (contadores con nombre en la vista) y verificación completa en `docs/datos-ea.md` §2c.
     - **Corregido:** 164 no son "entradas limpias" sino las entradas ganadas (168/176); 163 no son "entradas peligrosas" sino una parte de las perdidas (175/176 ≤ código 1). Quitados del ranking y de `SUB.defense` (los otros pesos se reparten solos, suman 90). Efecto medido: CILANTRO AlxCampu 77,6 → 77,4, PinedaDS 65,0 → 64,7, Andresjimene 55,1 → 55,2; Aston Hecodes98 71,6 → 70,2, Henoxerwtf 61,6 → 61,0, PinedaDS 56,6 → 56,1, X_The_Unlucky_X 54,6 → 53,8. Mismo orden.
     - **Nuevos en "+ Añadir dato":** goles de afuera (238+239+48, verificado), goles en el área (derivado), goles al primer toque (128), asistencias de córner (117, verificado), pases hacia adelante % (30 ÷ (30+32+34), verificado) y aéreos en ataque/defensa (265/266). **No entran en la fórmula** (decisión pendiente del usuario).
     - **Regla de trabajo (pedido del usuario):** verificar todo contra datos oficiales antes de usarlo, y cuidar las fuentes (la comunidad no es EA).
   - **v2.31 (2026-11-22, pedido del usuario):** Partidos → "Rivales repetidos" (`renderRepeatRivals`): agrupa por `opponent_club_id` (o el nombre si falta), 2+ partidos con los filtros; despliega los partidos y el rendimiento de cada jugador contra ese rival (calificación frente a su media del rango). Al 2026-11-22 había 2: FURIA LATINA B (CILANTRO) y Pepe Tola FCE (Aston).
   - **v2.30 (2026-11-22, pedido del usuario):** "qué mejorar" en gráficas: barras divergentes (`divergingBars`) y puntos por partido con raya en el promedio.
   - **v2.29 (2026-11-22, pedido del usuario, paso 1 de 2): qué mejorar.**
     - Detalle del jugador (Resumen): `improveSection`, datos de `SUB` + calificación, tal cual (sin ajustes), frente a los demás en su posición principal con 3+ partidos ahí; 5+ partidos de cada lado; diferencias ≥ 10 %; prioridad = |ln(razón)| × importancia (ataque y defensa según la familia del arquetipo, pase 0,5). Dice cuántas personas son la referencia.
     - Club: `renderTeamImprove`, victorias frente a derrotas por humano y por 90 (sin abandonos) y situaciones con 4+ partidos (±0,15 puntos por partido del promedio).
     - **Paso 2 pendiente (aprobado como idea, no implementado):** migración para exponer las estadísticas del rival desde `match_raw` y comparar "nosotros contra ellos".
   - **v2.28 (2026-11-22, pedido del usuario):** Club: "División partido a partido" (`renderDivisionPath`, con `club_division` de cada partido) y "El equipo según los humanos rivales" (`renderTeamByOppHumans`). Comparar: grupo `opp_humans` calculado en el navegador (`clientSplitRows`, mismas cuentas que `person_split_stats`). **Verificado el 2026-11-22:** la fila del ranking de la temporada de EA (`rankings.searchCurrentSeason`) no trae un puesto en la tabla general: solo puntos, división, ascensos y resultados. Primer dato: en CILANTRO, contra 5 o más humanos rivales, 0 puntos en 6 partidos.
   - **Pages en dos trabajos (2026-11-22):** `deploy-pages` falló 3 veces en un día con "No artifacts named github-pages were found" (subía y desplegaba en el mismo trabajo). Desde el commit 093251d, `pages.yml` separa `build` (sube) y `deploy` (`needs: build`), como la plantilla oficial de GitHub; la primera ejecución así funcionó.
   - **Pages solo se despliega si cambia `dashboard/**`** (o `pages.yml`): un commit vacío no redespliega. El 2026-11-22 `deploy-pages` falló una vez por un error pasajero de GitHub ("No artifacts named github-pages"); se resolvió con el siguiente cambio del dashboard.
   - **v2.27 (2026-11-22, aprobado por el usuario): factor de nivel a la mitad** (`LEVEL_ELASTICITY` = 0,5: factor = (media del equipo / su media) ^ 0,5, tope ±10 % igual).
     - **Medido el 2026-11-22** con 128 partidos con media exacta, efecto fijo por persona y controlando humanos (propios y rivales) y nivel del rival: **+0,045 de calificación por punto de media (error típico ≈ 0,08)**; el factor proporcional suponía ~0,10. Simulado: Aston PinedaDS 52,5 → 54,2 y X_The_Unlucky_X 55,4 → 53,2; CILANTRO PinedaDS 66,9 → 65,0. Se le mostró al usuario que no lo favorece en general.
     - En la misma regresión: −0,29 por humano propio y −0,32 por cada 100 de nivel del rival (el ajuste por rival compensa ~0,5: revisar a los 50 partidos).
   - **v2.26 (2026-11-22, aprobado por el usuario): migración 023, humanos del rival (`matches.opponent_humans`).**
     - **Verificado** en los 10 partidos del fixture: un solo MVP por partido, elegido entre los humanos de los dos equipos (4 del club, 6 del rival, nunca la IA).
     - El colector lo cuenta en `players[<rival>]` (`opponentHumansOf` en `transform.ts`); la 023 rellenó los 63 partidos existentes desde `match_raw` (rivales con 2 a 7 humanos) y lo agregó al final de la vista.
     - MVP: cada uno pesa `(team_size + opponent_humans) / promedio`; sin dato del rival, se usa el promedio de los rivales. Reemplaza al `team_size / promedio` de la v2.19.
   - **v2.25 (2026-11-22, aprobado por el usuario): Impacto estratificado por `team_size`.** Para cada número de humanos con partidos con y sin él, diferencia de % de puntos, ponderada por n_con × n_sin / (n_con + n_sin). Neutro si hay menos de 5 partidos sin él comparables. Motivo (datos del 2026-11-22): en CILANTRO 2,11 puntos por partido con 2 humanos y 0,96 con 3; en Aston 1,00 / 1,29 / 1,40 con 2 / 3 / 4 (muestras chicas). Los partidos sin un jugador tienen menos humanos, así que el impacto mezclaba el efecto del tamaño. El usuario creía que con pocos humanos es más difícil ganar; en CILANTRO los datos dicen lo contrario, por eso no se agregó un premio fijo.
     - Efecto: CILANTRO AlxCampu 74,2 → 77,7 (impacto 94 → 115), PinedaDS 62,9 → 66,5 (75 → 101); Aston Hecodes98 73,1 → 70,3 (137 → 100, neutro), Henoxerwtf 61,0 → 58,9.
   - **v2.24 (2026-11-18, decisión del usuario):** la pestaña "Duplas" pasa a llamarse **"Compañeros"** (la vista interna sigue siendo `pairs`; la sección de la matriz conserva el título "Duplas"). Se descartaron "Química" e "Impacto" porque sugieren causa y los datos son correlación.
   - **v2.23 (2026-11-18, pedido del usuario): Comparar con más datos.** Además de los 4 de `person_split_stats` (base), 13 datos de ataque, pase y defensa (`METRIC` con `p90` o `num`/`den`) calculados en el navegador desde `state.timeline` con los mismos grupos (`splitBucket`, que replica el SQL de la 011). Verificado: goles/90 + asistencias/90 = G+A/90 de la base en cada celda. Menú "Dato" (`<select>` con `optgroup`) en vez de botones.
   - **v2.22 (2026-11-18, decisión del usuario): "rol" → "posición" en todos los textos.** EA solo da 4 posiciones generales (delantero, medio, defensa, arquero) y no distingue extremo de delantero centro; además, "rol" choca con los Roles de las tácticas del juego. Se eligió "posición" (con esa aclaración en la ayuda) en vez de "línea", que es más exacta pero rara para el arquero y choca con "la línea de 100". Los nombres internos del código (`roles`, `roleMode`, `relative_stats.roles`) no cambiaron. Las entradas viejas de Novedades conservan "rol".
     - **Ojo con PowerShell 5.1:** lee los .ps1 como Windows-1252; un script con tildes escribió "posiciÃ³n" en 37 lugares (reparado). Para reemplazos con tildes, usar Node.
   - **v2.21 (2026-11-18, aprobado por el usuario):**
     - **Calificación según humanos:** factor por `team_size` = calificación media del club con ese número ÷ la general, acercado a 1 con n ÷ (n + 5) partidos y recortado a 0,8–1,25; `_rat` = calificación ÷ factor, usado en "Calificación frente a su rol" y en Regularidad.
     - **Promedios solo con jugadores habituales** (`peerRows`/`peerIds`): ≥ 15 % de los partidos del club y ≥ 5 PJ (`BEST_PEER_SHARE`, `BEST_PEER_MIN`; el 5 es el mismo de la corrección por pocos partidos). Decisión del usuario tras comparar 3 PJ fijo, 10 %/3, 15 %/5, 20 %/5 y 30 %. Error mío: primero publiqué el 30 % sin aprobación, cuando el usuario solo quería reflexionarlo. Los factores por humanos, nivel y rival siguen usando todos los partidos.
     - Efecto en CILANTRO: AlxCampu 72,7 → 71,5; PinedaDS 61,6 → 61,4; Andresjimene 48,9 → 46,5.
   - **v2.20 (2026-11-18, aprobado por el usuario):** Impacto usa % de puntos (3/1/0) con y sin él, no % de victorias. La propuesta D (corrección más fuerte para el MVP) no se aplicó.   - **Juego limpio:** sanción/90 = 3·roja + amarilla* + penal* + 0,25·falta*. Índice = (media + ε) / (suya + ε) × 100, con ε = máx(0,05; 10 % de la media).
   - **Cálculo:** índice (100 = promedio) → corrección por pocos partidos `100 + (i − 100) × PJ / (PJ + 5)` → nota `50 + 15 × (i − 100) / dispersión` (v2.16; antes `50 + (i − 100)`), recortada a 0–100 → promedio ponderado. Si falta un criterio, su peso se reparte entre los demás, con aviso.
   - **Mínimo para entrar:** 30 % de los partidos del club en el rango filtrado (decisión del usuario).
   - **Efectos observados con 12 partidos (2026-11-16):**
     - A quien jugó todos los partidos le falta "Impacto", porque no hay partidos sin él.
     - El índice relativo al rol de quien más juega tiende a 100, porque él mismo pesa mucho en el promedio de su posición. Revisarlo con más jugadores y partidos.
   - Lo de abajo queda como historia del diseño.
   - **Antes (2026-11-11):** POSPUESTA por decisión del usuario.
   - **Requisito de justicia (usuario, 2026-11-11):** varios jugadores cambian de **posición y arquetipo**. Ninguna métrica ni la fórmula debe penalizar a quien rota, sobre todo hacia **roles defensivos** (p. ej. un defensa no debe quedar abajo por marcar pocos goles). Las comparaciones deben ser **relativas a la posición o arquetipo** de cada partido.
   - Ideas para entonces:
   - Métricas por partido (G+A, calificación media, % MVP).
   - Mínimo de partidos para entrar al ranking.
   - Comparación dentro de cada posición.
   - Hacerla transparente y configurable.
2b. **⏰ REVISIÓN PENDIENTE DE LA FÓRMULA (pedido del usuario, 2026-11-22): cuando un club llegue a ~50 partidos capturados, avisarle y revisar juntos.** Al 2026-11-22: 100 D CILANTRO 44 y FC Aston Huila 19 (contar con `matches` por `club_id`). Al empezar cada sesión, comprobarlo.
   - El usuario quiere **seguir cambiando la fórmula mientras tanto**; la recomendación de congelarla queda para esa revisión.
   - **Agregado el 2026-11-29 (pedido del usuario) para la revisión de los 50 partidos:** (a) calificación contada varias veces (calificación 25 + MVP + G+A, r 0,87): medir el peso REAL de cada criterio en el resultado y que la tabla de pesos lo diga; (b) comparación con pocos compañeros: acercar a 100 según el número de PERSONAS de referencia, no solo de partidos; (c) Ubicación* absoluta frente a la posición (delanteros más bajos); (d) Defensa: volumen (75) frente a eficacia (15), cuál se relaciona con recibir menos goles; (e) volver a evaluar quitar "Conducciones/90*" y "Regates/90*"; (f) **evaluar quitar el factor de nivel (media del Pro)**. Dato del usuario (2026-11-30): la XP de un arquetipo también se consigue con consumibles (comprados con monedas del juego, que se ganan jugando o se compran con dinero real) y jugando otros modos, dentro y fuera del equipo; y el nivel se congela al llegar al límite de la temporada. Matiz: la lógica del factor (Pro más fuerte = menos mérito) no depende de cómo se consiguió la media; lo que decide es si la media cambia el rendimiento, y lo medido no lo muestra. **Simulado sin el factor (2026-11-30):** ningún puesto cambia. Aston: Hecodes98 65,4 → 64,5, Henoxerwtf 65,0 → 63,1, PinedaDS 58,1 → 61,0 (su media 80,8, la más alta; el factor lo bajaba ×0,976), X 43,6 → 41,2 (media 70,4, el factor lo subía ×1,046). CILANTRO: AlxCampu 65,8 → 66,4, PinedaDS 52,8 → 51,1 (media 78,2, ahí la más baja), Andresjimene 45,5 → 47,5. **APLICADO en la v2.52 (2026-11-30, pedido del usuario: "aplícalo y también revisamos a los 50"):** `LEVEL_FACTOR_ON = false` en `app.js` (el cálculo sigue en el código; `true` lo vuelve a usar), líneas del desglose ocultas, textos de ayuda, guía y manual actualizados. Verificado en local: igual a la simulación. **Volver a medirlo en la revisión de los 50 partidos.** Entonces la media no mide solo progreso en el club (puede reflejar consumibles o grindeo) y tiende a igualarse en el tope. Encaja con lo medido el 2026-11-22: +0,045 ± 0,08 de calificación por punto de media (sin efecto claro). Al 2026-11-30: Aston 39 partidos, CILANTRO 82.
   - Temas a revisar con datos: fuerza del factor de nivel (cuánto sube la calificación por punto de media dentro de cada persona); MVP según humanos calculado con datos en vez de ×1,5 fijo (CILANTRO: ~34 % por persona con 2 humanos y ~15 % con 3); Ubicación absoluta frente a la posición; calificación contada varias veces (calificación + MVP + ataque/defensa/pase); datos experimentales a la mitad; escala fija de las notas; margen de error (*bootstrap*); si los ajustes por humanos, rival y división se sostienen con más partidos.
3. ~~Validar el colector desde GitHub Actions contra EA.~~ **Primera prueba OK (2026-11-11), sin 403.** Hay que vigilar fallas intermitentes en `collector_runs`. El plan B (un dispositivo en casa) sigue disponible.
4. **Descifrar `match_event_aggregate`** (opcional, futuro). **Investigado el 2026-11-11:**
   - **No está cifrado.** Son contadores sin documentar con el formato `código:cantidad`. En nuestros datos solo `_0` y `_1` traen valores.
   - **Hay un mapeo de la comunidad para FC 27,** sin respaldo oficial de EA: [Interactive-63/eafc-pro-clubs-api-research](https://github.com/Interactive-63/eafc-pro-clubs-api-research). Según ese mapeo:

     | Dato | Código |
     |---|---|
     | Regates completados | 174 |
     | Intercepciones | 6 |
     | Posesión perdida | 105–107 |
     | Posesión ganada | 108–110 |
     | Duelos aéreos ganados | 265–266 |
     | Faltas cometidas | 2 + 3 |
     | Amarillas | 95 + 213 |

     **No hay código para distancia recorrida.**
   - **Lo contrasté contra los campos oficiales en 96 registros reales (jugador × partido):**

     | Campo oficial | Código | Coincidencia |
     |---|---|---|
     | Goles | 214 | 94/96 |
     | Asistencias | 11 | 94/96 |
     | Tiros | 217+218 | 86/96 |
     | Pases completados | 215 | 65/96 |
     | Entradas | 0 | 80/96 |
     | Atajadas | 202 | 0 de 33 casos con valor (**mapeo incorrecto**) |

   - **Conclusión:** los códigos dan aproximaciones útiles, no valores exactos. Si se muestran, marcarlos como **experimentales**. El JSON crudo ya se guarda, así que se pueden calcular después, también para partidos ya capturados.
5. ~~Conciliación contra `members/stats`.~~ **Hecho (migración 006):**
   - Foto diaria en `member_snapshots`. La vista `v_member_latest` compara los partidos que EA sumó desde la primera foto con los capturados.
   - Además, `matches.opponent_skill_rating` guarda la fuerza del rival, y `person_stats` incluye métricas por 90 min, conversión, presencia, forma, regularidad y otras.
   - CI (`ci.yml`) y Dependabot están activos.
6. **Respaldos: cifrados en la rama `backups`** (decidido el 2026-11-11).
   - `backup.yml` corre los domingos. Exporta (`collector/src/backup.ts`), comprime y cifra con AES-256 (GPG simétrico, `collector/scripts/encrypt-backup.sh`).
   - Conserva los últimos 12, en un solo commit con *force push*.
   - La contraseña es el secreto `BACKUP_PASSPHRASE`. Solo la tiene el usuario: **nunca** escribirla ni pedirla en el chat.
   - **Nunca publicar datos sin cifrar en el repo, que es público.** Un primer intento sin cifrar fue bloqueado por esa razón.
   - La restauración (`npm run restore-sql`) está probada en CI: se restaura en una base vacía y queda idéntica.
   - Contexto, verificado el 2026-11-11: el plan Free de Supabase **no incluye respaldos automáticos accesibles**, según su página de precios y su documentación. Los partidos no se pueden recuperar de EA, así que conviene una exportación periódica gratuita, por ejemplo con un workflow de GitHub Actions.
8. ~~**Confiabilidad del cron (URGENTE antes de que juegue el club real).**~~ **Resuelto con la opción (a); ver abajo.** GitHub ejecutó 1 de ~25 corridas programadas en 12,5 h.
   - Alternativas gratuitas:
     - **(a)** `pg_cron` + `pg_net` en Supabase Free, que dispare `workflow_dispatch` cada 15 min con un token *fine-grained* guardado en Supabase Vault;
     - **(b)** cron-job.org, que llame a la misma API;
     - **(c)** un dispositivo en casa (plan B).
   - Las tres requieren que el usuario cree un token de GitHub con permiso de *Actions* solo sobre este repo. **Nunca** pedírselo por chat.
   - **Elegida la (a) (2026-11-11), migración 010 aplicada:** `pg_net` 0.20.4 y `pg_cron` 1.6.4 activos; la tarea `dispatch-collector` (minutos 2, 17, 32 y 47) llama a `public.dispatch_collector()`, que solo ejecuta `postgres`/`pg_cron`.
     - **✅ Funcionando (verificado el 2026-11-11, 19:09 UTC):** el usuario guardó el token *fine-grained* (solo este repo, *Actions: Read and write*) en Vault como `github_dispatch_token`.
       - Un disparo manual recibió HTTP 204 de GitHub.
       - La ejecución `workflow_dispatch` de `collect.yml` terminó con `success` y `collector_runs` la registró sin fallas.
     - El token **vence** (fecha elegida por el usuario). Al vencer, GitHub responde 401 y el dashboard muestra en rojo "Disparo falló…" (`dispatch_status()`). Para renovarlo: crear otro token igual y reemplazar el valor en Vault con el mismo nombre.
7. **Catálogo de datos de EA:** ver `docs/datos-ea.md`. Recoge los endpoints y campos verificados, los no usados y los que EA no expone.

9. ~~Separar JUEGO y TEMPORADA.~~ **Hecho el 2026-11-16 (migración 020, v2.8).**
   - **Modelo:**
     - `clubs.season` es el **juego** (FC27).
     - `club_seasons` guarda las temporadas dentro del juego: `season_no` **con el número del juego** (migración 021, corrección del usuario: la actual es la 2 de FC 27, desde el 22-oct, según el calendario de PRO11; un club nuevo hereda la temporada en curso de los demás clubes del mismo juego), `started_at`/`ended_at`, `detected_by` y `expected_end_at`.
   - **Investigado:**
     - EA (glosario oficial): los Play-offs son la última semana de cada temporada.
     - PRO11 (guía no oficial): las temporadas van por fecha y son iguales para todos. La temporada 2 de FC 27 va del 22-oct al 3-dic-2026.
     - EA **no** da el número ni las fechas de la temporada en la API.
   - **Detección:** `collector/src/seasons.ts`.
     - Si bajan los partidos de `currentSeason` y no suben los puntos, empezó una temporada nueva. Su inicio es la captura anterior.
     - Si pasa un día del `expected_end_at` sin reinicio, solo se avisa en el log.
     - **Sin verificar con un reinicio real: revisar alrededor del 3-dic-2026** que se haya abierto la temporada 2.
   - **Dashboard:**
     - Selector "Temporada" en "Fechas", que filtra por el rango de fechas con los mismos `p_from`/`p_to`.
     - La cabecera dice "FC 27 · Temporada N".
     - La ficha de temporada siempre es la temporada en curso (la da EA).
   - **También en la 020:**
     - Escudo real: `clubs.crest_asset_id` y `team_id`.
     - Íconos de división de EA: `divisioncrest{n}.png` con n = número de EA. Verificado: el 1 es la Élite (león morado) y el 5 muestra un "4".
     - 35 contadores más en la vista (pases por distancia, tiros por zona, barridas, tipos de atajada…), que se suman en el navegador para "+ Añadir dato".
   - **Escudo confirmado por el usuario (2026-11-16):** el de `crestAssetId` 99020510 (balón con aros de colores) es el de 100 D CILANTRO.
10. ~~Capturar todos los datos de EA.~~ **Hecho el 2026-11-16 (migración 019):**
    - `ea_snapshots` guarda crudos `clubs/info`, play-off, carrera y la foto de cada rival.
    - `matches.opponent_division` guarda la división del rival.
    - La guía del dashboard explica qué se guarda sin mostrarse.
    - Queda opcional: mostrar atajadas por tipo y más contadores.

## 8. Orden sugerido de trabajo

1. Crear el proyecto de Supabase (lo hace el usuario) y el esquema SQL: migraciones, RLS de solo lectura para `anon`, vistas de totales y de stats por persona.
2. Colector:
   - Configuración validada.
   - Cliente de EA.
   - Transformación **pura** de partido crudo a filas, con tests usando un JSON real guardado como *fixture* (dato de prueba fijo).
   - Repositorio de Supabase con *upsert* idempotente.
   - Registro de ejecuciones.
3. Probar localmente contra el club de prueba.
4. Workflow de GitHub Actions:
   - *cron* cada 30 min, más `workflow_dispatch` para ejecutarlo a mano.
   - `concurrency` para evitar ejecuciones solapadas.
   - Secretos `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`; la clave *service role* **solo** en el colector, **nunca** en el dashboard.
5. Dashboard:
   - Filtros por tipo de partido y fechas.
   - Tabla de totales y promedios por persona.
   - Ranking de mejor jugador.
   - Detalle y evolución por jugador.
   - Lista de partidos.
