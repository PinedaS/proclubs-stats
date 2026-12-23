export const REVIEW_EVERY_MATCHES = 15;

export const REVIEW_DAMAGE_MATCHES = 2 * REVIEW_EVERY_MATCHES;
export const REVIEW_DAMAGE_T = 2;
// Caída media mínima, en puntos: volver a puntuar siempre mueve algo.
export const REVIEW_DAMAGE_FALL = 1;
export const REVIEW_CANDIDATES_DATE = '2026-12-15';
// Reparto candidato de los 30 puntos de ataque y defensa (2026-12-17). Solo se simula: el vigente es ARCH_SPLIT.
export const REVIEW_ARCH_SPLIT = { offensive: { attack: 18, defense: 12 }, balanced: { attack: 15, defense: 15 }, defensive: { attack: 12, defense: 18 } };
const { attack: archMain, defense: archOther } = REVIEW_ARCH_SPLIT.offensive;
// Pases de más (2026-12-23). Solo se simula: parte que contaría cada pase por encima de lo normal en la posición, y pases fáciles por partido con que se prueba.
export const REVIEW_PASS_EXCESS = 0.25;
export const REVIEW_PASS_FARM = 5;
export const REVIEW_CANDIDATES = [
  'Filtrados* con peso 25 dentro de Pase.',
  'Conversión con peso 20 y tiros con peso 10. Conversión = (goles + 20 × referencia) ÷ (tiros + 20).',
  'Pase con peso base 15.',
  'Referencia por arquetipo.',
  `Ataque y defensa ${archMain}/${archOther} para los arquetipos ofensivos y ${archOther}/${archMain} para los defensivos (agregada el 2026-12-17).`,
];
export const REVIEW_DAMAGE_RULE = `A los ${REVIEW_DAMAGE_MATCHES} partidos nuevos por club solo se juzgan daños claros. Lo demás se acumula. Se revierte un componente si, en los dos bloques de ${REVIEW_EVERY_MATCHES}, el puntaje medio de una misma posición cae al menos ${REVIEW_DAMAGE_FALL} punto y más de ${REVIEW_DAMAGE_T} errores típicos, o si empeora el error de predicción con |t| ≥ ${REVIEW_DAMAGE_T} en cada club.`;

export const REVIEW_TOPICS = [
  {
    id: 'scale',
    title: 'Escala de las notas',
    question: 'Vigilar cuánto se separan las notas con el multiplicador × 1,5. La revisión compara los mínimos de dispersión de 5 y 10 con los mismos partidos.',
    review:
      'Comparar 0.103.3, solo escala, solo el ajuste por el pase de sus compañeros y los dos ajustes en los mismos partidos. Mostrar orden, movimiento diario, notas en 0 y 100, fiabilidad y predicción hacia adelante.',
  },
  {
    id: 'defense',
    title: 'Defensa: eficacia o cantidad',
    question: 'Comprobar qué se relaciona con sumar puntos y recibir menos goles: ganar las entradas o hacer más acciones defensivas.',
    review: 'Separar eficacia y volumen. Incluir tiros rivales desde el área, goles recibidos y puntos.',
  },
  {
    id: 'attack',
    title: 'Ataque · tiros, acierto y conducciones*',
    question: 'Revisar el aporte de tiros, definición, regates y conducciones a los resultados.',
    review: REVIEW_CANDIDATES[1],
  },
  {
    id: 'archetype-split',
    title: 'Ataque y defensa según el arquetipo',
    question: `¿Cuánto más debe pesar la tarea principal de cada arquetipo? Comparamos el reparto actual con uno más parejo, de ${archMain} y ${archOther}.`,
    review:
      'Comparar en `measure.mjs` la fórmula vigente con la del reparto candidato en cada club: puntajes, puestos, fiabilidad y predicción, también en los últimos 15 partidos. Decir a quién favorece. Solo se propone si cumple la regla de evidencia.',
  },
  {
    id: 'passing',
    title: 'Pase · precisión, cantidad y avance',
    question: 'Comparar la precisión y el volumen con los pases que progresan el balón y crean ocasiones.',
    review: `${REVIEW_CANDIDATES[0]} ${REVIEW_CANDIDATES[2]}`,
  },
  {
    id: 'supply',
    title: 'El pase de sus compañeros',
    question: 'Comprobar si se repite la relación entre la precisión de pase de los compañeros y la calificación.',
    review: `Comparar la precisión oficial, la precisión más filtrados/90* (primera candidata) y la precisión más balones recibidos (estimados)*. Contar cuántas posiciones se activan en cada variante. ${REVIEW_DAMAGE_RULE}`,
  },
  {
    id: 'volume-cap',
    title: 'Escala de los datos de cantidad y porcentaje',
    question: 'Comprobar si medir cada dato en su propia escala predice mejor que la fórmula actual. Hoy un dato de cantidad puede mover el puntaje más que un porcentaje con más peso.',
    review:
      'Comparar la variante congelada el 2026-12-14 con la fórmula actual en el bloque de 15 partidos nuevos del club. Medir la calificación por persona y los puntos por partido. Se descarta si no mejora en los dos bloques de cada club.',
  },
  {
    id: 'humans',
    title: 'Jugadores en cancha',
    question: 'Revisar cuánto influye el número de humanos propios y rivales en el rendimiento y en el resultado.',
  },
  {
    id: 'position',
    title: 'Ubicación* · avisos fuera de posición',
    question: 'Medir si respetar la posición mejora los resultados y si la señal se mantiene por posición y por jugador.',
    review: 'Medir goles a favor, goles recibidos y puntos. Comparar dentro de la posición y cada jugador consigo mismo.',
  },
  {
    id: 'lineup-profiles',
    title: 'Alineación sugerida · perfiles nuevos*',
    question: 'Revisar los pesos iniciales de mediapunta, volante por banda, central y lateral.',
    review:
      'Comparar las métricas dentro de cada línea en ambos clubes y en dos tramos. Revisar si los pesos distinguen las tareas de cada puesto y contrastar los puestos inferidos con lo que muestre el juego cuando haya referencia.',
  },
  {
    id: 'cards',
    title: 'Tarjetas y faltas',
    question: 'Revisar si las sanciones perjudican al equipo y si se justifica ajustar Juego limpio.',
    review: 'Revisar qué sanciones concentran los jugadores y si se relacionan con goles recibidos o puntos. Si se sostiene, simular una resta directa por tarjeta.',
  },
  {
    id: 'level',
    title: 'Ajuste por media del Pro',
    question: 'Comprobar si la media del Pro se relaciona con el rendimiento al tener en cuenta el paso de las semanas.',
  },
  {
    id: 'prediction',
    title: '¿El puntaje ayuda a anticipar el rendimiento?',
    question: 'Comprobar si el puntaje de un tramo anticipa la calificación y los puntos del equipo en el siguiente, frente a lo esperado por el nivel del rival.',
    review: 'Calibrar lo esperado por dificultad solo en el primer tramo y usarlo para evaluar el siguiente.',
  },
  {
    id: 'rivals',
    title: 'Nivel y experiencia del rival',
    question: '¿Conviene ajustar cada criterio según el nivel del rival? ¿Cómo se relaciona la experiencia del rival con el rendimiento y los goles de su IA?',
    review:
      'Separar rivales con <10, 10–29, 30–99 y 100+ partidos. Excluir abandonos. Para los goles de su IA, descontar los de los humanos rivales y revisar cuántos partidos permiten hacer la comparación.',
  },
  {
    id: 'skill-gap',
    title: 'Diferencia de nivel con el rival',
    question: 'Comprobar si la diferencia entre el nivel del rival y el nuestro explica los resultados mejor que el nivel del rival solo.',
    review: `Se aplicó en la 0.106.0 por decisión del dueño, antes de cumplir la regla de evidencia. Comparar la fórmula de 0.106.0 con la de 0.105.0 y el error al predecir partidos nuevos en cada club, con \`--desde\` y la fecha del cambio. Revisar el efecto del nivel propio con el mismo rival, sin y con las semanas como control, y si el límite para considerar parejo a un rival separa bien los tres grupos. ${REVIEW_DAMAGE_RULE}`,
  },
  {
    id: 'context',
    title: 'Ajuste por diferencia de nivel y jugadores en cancha',
    question: 'Simular un ajuste único que tenga en cuenta la diferencia de nivel con el rival y la cantidad de humanos.',
  },
  {
    id: 'rotation',
    title: 'Rotación y referencias por posición',
    question: '¿Cómo cambian los puntajes de quienes alternan posiciones y quienes se especializan? Revisamos los minutos sin referencia y el efecto del arquetipo.',
    review:
      'Comparar MI-100 con 0.90.0 en measure.mjs por club. Revisar fiabilidad, estabilidad, predicción, cuidado del balón, media del Pro y posiciones sin pares. Ejecutar `node tools/evaluate-formula/lineup.mjs <carpeta>` con la misma captura. Revisar la estabilidad y comparabilidad entre humanos propios y rivales. Los resultados rivales no entran en los pesos de producción. Candidata: referencia por arquetipo.',
  },
  {
    id: 'unpaired',
    title: 'Minutos sin compañeros en la posición',
    question: '¿Está bien el margen para jugar donde nadie más juega? Revisamos si ayuda a quien cambia de posición por el equipo sin premiar a quien se queda solo ahí.',
    review: `Se aplicó en la 0.125.0 por decisión del dueño, por equidad, antes de cumplir la regla de evidencia y con una segunda revisión independiente pendiente. Mirar en \`measure.mjs\` qué parte de los minutos de cada persona es sin compañeros, quién pasa del margen, cuánto cambia su puntaje y si eso favorece al dueño. Simular otros márgenes con la opción \`unpairedFree\` de \`computeBest\`. Si alguien sube por acumular esos partidos o entra al ranking gracias a ellos, llevarlo al dueño. Cuando otro empiece a jugar ahí, comprobar que el puntaje no salta y que puede superar a quien lleva más partidos. Revisar también si la calificación de los defensas baja por los goles recibidos con las mismas acciones defensivas. ${REVIEW_DAMAGE_RULE}`,
  },
  {
    id: 'rival-reference',
    title: 'Rivales como referencia en la posición',
    question: '¿Es justo comparar con los rivales a quien juega solo en su posición? Revisamos si distingue jugar bien de jugar mal sin inflar ni hundir a nadie.',
    review: `Se aplicó en la 0.127.0 por decisión del dueño, antes de cumplir la regla de evidencia y con una segunda revisión independiente pendiente. Comparar en \`measure.mjs\` la fórmula vigente con la de la 0.126.0 en cada club, también con filtros de pocos partidos, donde más cambia. Decir a quién favorece, también si es al dueño. Repetir la comprobación: esconder a los compañeros de quienes sí los tienen y medir cuánto se acerca cada opción a su puntaje real. Simular otras partes de la diferencia con la opción \`rivalTrust\` de \`computeBest\`. Cuando otro compañero juegue de defensa, comparar su referencia con la de los rivales. ${REVIEW_DAMAGE_RULE}`,
  },
  {
    id: 'mvp',
    title: 'MVP y jugadores en cancha',
    question: 'El MVP vale más cuando juegan más humanos entre ambos equipos. Revisamos si ese ajuste es adecuado.',
  },
  {
    id: 'impact',
    title: 'Impacto en el equipo',
    question: '¿Cuánto debería pesar Impacto? Comparamos partidos con y sin cada jugador, teniendo en cuenta la diferencia de nivel con el rival y cuántos humanos jugaron.',
    review:
      'Desde la 0.107.0 usa los puntos menos los esperados según la diferencia de nivel. Comparar la fórmula vigente con la de 0.106.0, que multiplicaba los puntos por la dificultad. Comparar los pesos base 10 y 5. Mostrar partidos comparables con y sin cada jugador, dificultad, humanos, alineaciones repetidas y cambios de puntaje y puesto. Comprobar ambos clubes, partidos completos y un tramo posterior.',
  },
  {
    id: 'rating-weight',
    title: 'Peso de la calificación',
    question: '¿La calificación premia más a quien ataca que a quien defiende? Revisamos su peso y cuánto la baja recibir goles que no dependen solo de la defensa.',
    review: `Bajó de 25 a 20 en la 0.126.0 por decisión del dueño, por criterio, antes de cumplir la regla de evidencia y con una segunda revisión independiente pendiente. Comparar en \`measure.mjs\` la fórmula vigente con la de la 0.125.0 en cada club y simular otros pesos con la opción \`ratingWeight\` de \`computeBest\`. Decir a quién favorece, también si es al dueño. Revisar por posición cuánto suben la calificación un gol o una asistencia y una acción defensiva, y cuánto la baja un gol recibido. Candidata: devolver al defensa 0,05 de calificación por cada gol recibido sobre la media del club, con tope de 0,25. Se propone solo si otro compañero ya juega de defensa, el efecto se repite en los dos clubes y mueve algún puntaje medio punto o más. ${REVIEW_DAMAGE_RULE}`,
  },
  {
    id: 'easy-passes',
    title: 'Pases fáciles de más',
    question: '¿Se puede subir en el puntaje solo por sumar pases fáciles? Vigilamos si alguien hace muchos más sin que el equipo mejore.',
    review: `Mirar en \`measure.mjs\` los pases por 90 min de cada persona antes y en los últimos ${REVIEW_EVERY_MATCHES} partidos, y cuánto ganaría con ${REVIEW_PASS_FARM} más por partido. Candidata: los pases por encima de la media de la posición cuentan ${REVIEW_PASS_EXCESS} en la cantidad de Pase y en Cuida el balón*. El valor se eligió para probar, no sale de los datos. Se propone solo si alguien sube mucho sus pases sin que mejoren los resultados con esa persona en cancha, y si la candidata no empeora la predicción. Decir a quién favorece, también si es al dueño.`,
  },
  {
    id: 'finishing',
    title: 'Fallos de los compañeros al definir',
    question: '¿Cuánto baja la calificación de quien crea ocasiones cuando los compañeros las fallan? Revisamos si en la media de cada jugador se compensa.',
    review:
      'Mirar en `measure.mjs` cuánto cambia la calificación por cada gol de más o de menos de los compañeros frente a su conversión habitual, y el efecto en la media de cada persona. EA no da ocasiones creadas ni quién dio el pase, y no se sabe qué tan clara era cada ocasión. Tampoco detecta a quien juega siempre con compañeros que definen mal. Llevar una corrección al dueño solo si el efecto en la media de alguien llega a 0,1 de calificación en dos revisiones seguidas.',
  },
  {
    id: 'overlap',
    title: 'Goles y asistencias en varios criterios',
    question: '¿Cuánto cuentan en total los goles y las asistencias? Revisamos qué aportan además de la calificación, los tiros y la conversión de tiros.',
    review: 'Ejecutar el bloque de solapamiento de `measure.mjs` y comprobar ambos clubes en dos tramos antes de proponer otras ponderaciones.',
  },
  {
    id: 'ballcare',
    title: 'Cuida el balón*: pérdidas y pases fallidos',
    question: '¿Cómo cambia la tasa de pérdidas si contamos los toques de otra forma? Seguimos comprobando qué significa «Amarra y la pierde*».',
    review:
      'Comparar por actuación los pases fallidos y las pérdidas y simular otros denominadores. Consultar el [repertorio comunitario](https://github.com/Interactive-63/eafc-pro-clubs-api-research#decoded-stat-formulas) para el código 212. Distinguir el aviso «Use the ball» de la interpretación de pérdida por retener. Registrar la fuente y la fecha de cualquier validación reproducible. Conservar el indicador, el denominador y el peso vigentes hasta una decisión aprobada.',
  },
  {
    id: 'creation',
    title: 'Pases que generan un tiro',
    question: 'Buscamos un dato fiable que vincule un tiro con el pase que lo generó.',
    review: 'Buscar documentación de EA o de la comunidad reproducible. Incorporar el indicador solo si se puede enlazar un pase concreto con el tiro.',
  },
  {
    id: 'crosses',
    title: 'Precisión de pase sin centros',
    question: 'Comprobar cuánto cambia la precisión al calcularla con los pases cortos, medios y largos*.',
  },
  {
    id: 'availability',
    title: 'Participación cuando faltan compañeros',
    question: 'Medir si jugar cuando hay pocos humanos aporta información que el puntaje debería tener en cuenta.',
  },
  {
    id: 'weights',
    title: 'Pesos y resultados',
    question: 'Revisar qué añade cada dato para explicar los resultados en distintos tramos y clubes antes de proponer cambios.',
    review: 'Validar con partidos que no se usaron para ajustar los pesos y contrastar los dos clubes. Proponer ajustes moderados.',
  },
];
