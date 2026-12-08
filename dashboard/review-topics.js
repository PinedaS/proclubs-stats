export const REVIEW_TOPICS = [
  {
    id: 'scale',
    title: 'Escala de las notas',
    question:
      'Comparar las escalas 5 y 10 con los mismos partidos. Revisar la fiabilidad entre impares y pares, la estabilidad diaria, los cambios de líder, los puestos y los puntajes. La escala de regla fija se mantiene como alternativa para simular.',
  },
  {
    id: 'defense',
    title: 'Defensa: eficacia o cantidad',
    question: 'Comprobar qué se relaciona con sumar puntos y recibir menos goles: ganar las entradas o hacer más acciones defensivas.',
  },
  {
    id: 'attack',
    title: 'Ataque: terminar o conducir',
    question: 'Revisar el aporte de tiros, definición, regates y conducciones a los resultados y si se sostiene en dos tramos.',
  },
  {
    id: 'passing',
    title: 'Pase: avanzar o acumular',
    question: 'Comparar la precisión y el volumen con los pases que progresan el balón y crean ocasiones.',
  },
  {
    id: 'humans',
    title: 'Jugadores en cancha',
    question: 'Revisar cuánto influye el número de humanos propios y rivales en el rendimiento y en el resultado.',
  },
  {
    id: 'position',
    title: 'Ubicación: salir de posición',
    question: 'Medir si respetar la posición mejora los resultados y si la señal se mantiene por posición y por jugador.',
  },
  {
    id: 'cards',
    title: 'Tarjetas y faltas',
    question: 'Revisar si las sanciones perjudican al equipo y si se justifica ajustar Juego limpio.',
  },
  {
    id: 'level',
    title: 'Media del Pro (factor de nivel)',
    question: 'Comprobar si la media del Pro se relaciona con el rendimiento al tener en cuenta el paso de las semanas.',
  },
  {
    id: 'prediction',
    title: 'Validez predictiva',
    question: 'Comprobar si el puntaje de un tramo anticipa la calificación y los puntos del equipo en el siguiente, frente a lo esperado por el nivel rival.',
  },
  {
    id: 'rivals',
    title: 'Nivel y experiencia del rival',
    question: 'Revisar la corrección por nivel para cada criterio. Comparar el rendimiento y los goles de la IA rival según cuántos partidos ha jugado el rival.',
  },
  {
    id: 'context',
    title: 'Ajuste conjunto de la dificultad',
    question: 'Simular un ajuste único que tenga en cuenta el nivel del rival y la cantidad de humanos.',
  },
  {
    id: 'rotation',
    title: 'Rotación y referencias por posición',
    question: 'Revisar la compensación al rotar de posición y arquetipo, los perfiles de la alineación y la comparación cuando hay pocos compañeros de referencia.',
  },
  {
    id: 'mvp',
    title: 'MVP y jugadores en cancha',
    question: 'Comprobar si el MVP debe valer más cuantos más jugadores humanos disputan el partido.',
  },
  {
    id: 'impact',
    title: 'Impacto en el equipo',
    question: 'Comparar pesos y comprobar que los partidos con y sin cada jugador sean comparables por dificultad, número de humanos y alineación.',
  },
  {
    id: 'overlap',
    title: 'Goles y asistencias en varios criterios',
    question: 'Medir cuánto se repiten los goles y las asistencias en el puntaje y qué añaden al comparar con la calificación, los tiros y la conversión.',
  },
  {
    id: 'ballcare',
    title: 'Cuida el balón: pérdidas y pases fallidos',
    question: 'Revisar cómo cambia la tasa de pérdidas al cambiar el denominador y buscar evidencia que permita interpretar el aviso «Amarra y la pierde».',
  },
  {
    id: 'creation',
    title: 'Creación sin asistencia',
    question: 'Buscar un contador validado o eventos que permitan saber qué pase dio origen a un tiro.',
  },
  {
    id: 'crosses',
    title: 'Precisión de pase sin centros',
    question: 'Comprobar cuánto cambia la precisión al calcularla con los pases cortos, medios y largos*.',
  },
  {
    id: 'availability',
    title: 'Disponibilidad con pocos jugadores',
    question: 'Medir si jugar cuando hay pocos humanos aporta información que el puntaje debería tener en cuenta.',
  },
  {
    id: 'weights',
    title: 'Pesos y resultados',
    question: 'Revisar qué añade cada dato para explicar los resultados en distintos tramos y clubes antes de proponer cambios.',
  },
];
