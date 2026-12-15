export const REVIEW_EVERY_MATCHES = 15;

export const REVIEW_TOPICS = [
  {
    id: 'scale',
    title: 'Escala de las notas',
    question:
      'Vigilar cuánto se separan las notas con el multiplicador × 1,5. La ficha compara los mínimos de dispersión de 5 y 10 con los mismos partidos.',
    review:
      'Comparar la fórmula vigente con la 0.103.3 en los mismos partidos y con la escala ampliada. Mostrar puestos, movimiento diario, notas en 0 y 100, fiabilidad y correlaciones con la calificación y los puntos posteriores.',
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
    question: 'Revisar qué aporta dar más peso a convertir los tiros en goles y menos a la cantidad de tiros.',
    review: 'Comparar los pesos vigentes con los de 0.103.3 sobre los mismos partidos. Medir por separado tiros, conversión, regates, rivales superados, conducciones y faltas recibidas*. Revisar la señal en dos tramos.',
  },
  {
    id: 'passing',
    title: 'Pase · precisión, cantidad y avance',
    question: 'Revisar el mayor peso de Pase y cuánto aportan el acierto hacia adelante* y las mejores decisiones de pase*.',
    review: 'Comparar los pesos vigentes con los de 0.103.3 sobre los mismos partidos. Contrastar filtrados, acierto hacia adelante, decisiones, pases largos y primer toque frente a goles y puntos.',
  },
  {
    id: 'supply',
    title: 'Suministro al delantero*',
    question: 'Revisar el ajuste del puntaje según cuánto balón recibió el delantero y cómo pasaron sus compañeros.',
    review: 'Contrastar el puntaje vigente con el de 0.103.3 sobre los mismos partidos. Revisar puestos, movimiento diario, notas en 0 y 100, fiabilidad y correlaciones con la calificación y los puntos posteriores.',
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
    id: 'context',
    title: 'Ajuste por nivel del rival y jugadores en cancha',
    question: 'Simular un ajuste único que tenga en cuenta el nivel del rival y la cantidad de humanos.',
  },
  {
    id: 'rotation',
    title: 'Rotación y referencias por posición',
    question: '¿Cómo cambian los puntajes de quienes alternan posiciones y quienes se especializan? Revisamos los minutos sin referencia y el efecto del arquetipo.',
    review:
      'Comparar MI-100 con 0.90.0 en medir.mjs por club. Revisar fiabilidad, estabilidad, predicción, cuidado del balón, media del Pro y posiciones sin pares. Ejecutar `node tools/evaluar-formula/alineacion.mjs <carpeta>` con la misma captura. Revisar la estabilidad y comparabilidad entre humanos propios y rivales. Los resultados rivales no entran en los pesos de producción.',
  },
  {
    id: 'mvp',
    title: 'MVP y jugadores en cancha',
    question: 'El MVP vale más cuando juegan más humanos entre ambos equipos. Revisamos si ese ajuste es adecuado.',
  },
  {
    id: 'impact',
    title: 'Impacto en el equipo',
    question: '¿Cuánto debería pesar Impacto? Comparamos partidos con y sin cada jugador, teniendo en cuenta el nivel del rival, cuántos humanos jugaron y quiénes estuvieron en la alineación.',
    review:
      'Comparar los pesos base 10 y 5. Mostrar partidos comparables con y sin cada jugador, dificultad, humanos, alineaciones repetidas y cambios de puntaje y puesto. Comprobar ambos clubes, partidos completos y un tramo posterior.',
  },
  {
    id: 'overlap',
    title: 'Goles y asistencias en varios criterios',
    question: '¿Cuánto cuentan en total los goles y las asistencias? Revisamos qué aportan además de la calificación, los tiros y la conversión de tiros.',
    review: 'Ejecutar el bloque de solapamiento de `medir.mjs` y comprobar ambos clubes en dos tramos antes de proponer otras ponderaciones.',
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
