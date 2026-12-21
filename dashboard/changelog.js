// Versiones del dashboard (la primera es la actual). Al publicar un cambio visible
// para el equipo, agregar una entrada arriba: versión, fecha y cambios en lenguaje simple.
// La fecha es la de Colombia (UTC−5), no la UTC: de noche ya es "mañana" en UTC.
//
// Versionado semántico (SemVer 2.0.0), adoptado el 2026-12-01; ver CONTRIBUTING.md:
//   - En beta, 0.MINOR.PATCH. MINOR: función o sección nueva, cambio de la fórmula de
//     "Mejor jugador" o de qué datos se muestran o cómo se calculan. PATCH: arreglos,
//     correcciones, textos, nombres, diseño y rendimiento.
//   - 1.0.0 = fin de la beta (fórmula congelada). Desde ahí, MAJOR = cambio de la fórmula
//     o algo que se quita; MINOR = función nueva; PATCH = arreglo.
//   - internal: true = versión técnica (CI, pruebas, seguridad interna, numeración): no se
//     muestra en Novedades (pedido del usuario, 2026-12-02), pero sí en las Releases de GitHub.
//     Si una versión mezcla las dos cosas, en "changes" va solo lo que nota el equipo.
//   - "formerly" guarda el número viejo (v1.0–v2.62), que es el que usan los commits y
//     CLAUDE.md hasta esa fecha.
export const CHANGELOG = [
  {
    version: '0.109.0',
    date: '2026-12-21',
    title: 'Partidos que faltan en Mejor jugador',
    changes: ['Mejor jugador indica si a un jugador le faltan partidos según EA y enlaza a su detalle. Los puntajes no cambian.'],
  },
  {
    version: '0.108.4',
    date: '2026-12-21',
    title: 'Mejor uso del espacio en ventanas anchas',
    changes: [
      'En ventanas de más de 1920 px de ancho, el contenido usa más espacio y Ranking muestra más columnas.',
      'Desde 2200 px, como en un monitor 1440p sin escala, Cara a cara, Hallazgos y los motivos de Alineación sugerida se ven en dos columnas.',
    ],
  },
  {
    version: '0.108.3',
    date: '2026-12-21',
    internal: true,
    title: 'Huellas por páginas',
    changes: ['La publicación y la auditoría piden las huellas en páginas de 100 partidos (migración 042), para no superar el límite de tiempo de la base.'],
  },
  {
    version: '0.108.2',
    date: '2026-12-21',
    title: 'Más ancho en monitores grandes',
    changes: ['En monitores grandes el contenido usa más ancho: las tablas de Compañeros y Partidos se ven completas y Ranking muestra más columnas.'],
  },
  {
    version: '0.108.1',
    date: '2026-12-21',
    title: 'Contenido centrado en PC',
    changes: ['En pantallas anchas, el contenido queda centrado en el espacio libre junto al menú lateral.'],
  },
  {
    version: '0.108.0',
    date: '2026-12-21',
    title: 'Nuevo panel del club',
    changes: [
      'Cambia de club desde la lista y consulta el balance de liga y la evolución reciente del nivel.',
      'Mira los últimos partidos y abre la vista Partidos desde el panel.',
      'La comparación de los registros con EA pasa a Avisos.',
    ],
  },
  {
    version: '0.107.2',
    date: '2026-12-21',
    internal: true,
    title: 'Nueva huella de contenido de partidos',
    changes: ['La publicación y la auditoría usan contenido-v2 (migración 041). Un cambio de nombre de usuario se informa como aviso.'],
  },
  {
    version: '0.107.1',
    date: '2026-12-17',
    title: 'Nuevo tema en evaluación',
    changes: ['En Mejor jugador, «Valores en evaluación» suma un tema: cuánto deben pesar el ataque y la defensa según el arquetipo. Los puntajes no cambian.'],
  },
  {
    version: '0.107.0',
    date: '2026-12-17',
    title: 'Impacto tiene más en cuenta al rival',
    changes: [
      'En Mejor jugador, Impacto compara los puntos del equipo con los que suele sacar ante un rival de esa diferencia de nivel. Empatar contra uno muy superior suma y empatar contra uno muy inferior resta.',
      'Así no favorece a quien jugó contra rivales más fáciles. Los puntajes cambian muy poco.',
    ],
  },
  {
    version: '0.106.0',
    date: '2026-12-17',
    title: 'Rivales superiores, parejos e inferiores',
    changes: [
      'La fuerza del rival se mide por la diferencia entre su nivel y el nuestro en ese partido. Un mismo rival puede ser superior al principio de la temporada e inferior más adelante.',
      'Comparar pasa de rival fuerte y débil a tres grupos: superior, parejo e inferior.',
      'Mejor jugador ajusta cada partido con esa diferencia. Los puntajes cambian un poco, y el ajuste sigue en evaluación.',
      'Partidos, Compañeros, Hallazgos y el detalle de cada jugador muestran la diferencia junto al nivel del rival. En los partidos antiguos es aproximada.',
    ],
  },
  {
    version: '0.105.0',
    date: '2026-12-16',
    title: 'Formaciones que encajan con quienes juegan',
    changes: [
      'En Alineación sugerida, el menú Formación señala con ⭐ las que mejor encajan con quienes juegan, según cómo ha rendido cada uno en su posición. Tu formación no cambia sola y puedes elegir cualquiera.',
      'Si muchas encajan parecido, no se señala ninguna. La sugerencia no predice el resultado.',
    ],
  },
  {
    version: '0.104.4',
    date: '2026-12-16',
    title: 'Mejor reparto con pocos partidos en una posición',
    changes: [
      'En Alineación sugerida, si alguien tiene pocos partidos en una posición, se tiene en cuenta cómo rinde en las demás. Antes, una mala calificación en pocos partidos podía contar menos que una mejor en muchos.',
    ],
  },
  {
    version: '0.104.3',
    date: '2026-12-16',
    title: 'Todas las fichas de la alineación a la vista',
    changes: [
      'En Alineación sugerida, en el computador ves las fichas de todos al abrir. En el celular se abre una, y el menú indica quién tiene un aviso.',
      'En el celular, las fichas van justo debajo de la cancha y los resultados quedan después.',
      'Tu elección en «Motivos por jugador» se recuerda en cada club. Con todas las fichas a la vista, tocar a alguien en la cancha resalta la suya.',
    ],
  },
  {
    version: '0.104.2',
    date: '2026-12-16',
    title: 'Elige el puesto de cualquier jugador',
    changes: [
      'En Alineación sugerida, el menú Puesto aparece siempre, sin tener que elegir antes un arquetipo. Se habilitan los puestos de las líneas donde el jugador tiene suficientes partidos.',
      'Si dos puestos tienen un encaje parecido, un aviso junto al menú lo destaca. También avisa si el puesto que eliges encaja peor.',
    ],
  },
  {
    version: '0.104.1',
    date: '2026-12-16',
    title: 'Todos los empates técnicos a la vista',
    changes: [
      'En Mejor jugador, los empates técnicos se ven en la clasificación en cualquier puesto, no solo en el liderato. Quienes empatan aparecen juntos y sin medalla.',
      'En un empate, el porcentaje de pruebas de cada jugador se refiere al mismo puesto: el primero en disputa.',
    ],
  },
  {
    version: '0.104.0',
    date: '2026-12-15',
    title: 'Diferencias más visibles en Mejor jugador',
    changes: [
      'Ampliamos la escala de las notas para que las diferencias se vean mejor.',
      'Para el puntaje, la calificación tiene en cuenta qué tan bien pasaron sus compañeros en cada partido, en cualquier posición con suficientes partidos.',
      'Recalculamos el historial con los mismos partidos. Un puntaje distinto refleja ese recálculo, no un cambio en cómo jugó alguien.',
    ],
  },
  {
    version: '0.103.3',
    date: '2026-12-15',
    title: 'Filtros al abrir el tablero',
    changes: ['Si abres «Filtros» mientras carga el tablero, el botón «Listo» se mantiene dentro de la pantalla.'],
  },
  {
    version: '0.103.2',
    date: '2026-12-15',
    title: 'Los filtros de Ranking en un solo lugar',
    changes: ['En Ranking, abre «Filtros» y toca la posición y el arquetipo en «Solo Ranking». El contador incluye ambos y puedes quitar cada uno desde la lista de filtros activos.'],
  },
  {
    version: '0.103.1',
    date: '2026-12-15',
    title: 'Escala de parejas en el celular',
    changes: ['En Alineación sugerida, «Peor» y «Mejor» se leen completos sobre la gráfica de cada pareja.'],
  },
  {
    version: '0.103.0',
    date: '2026-12-15',
    title: 'Ranking por posición y arquetipo',
    changes: ['Ranking se puede filtrar por posición, por arquetipo o por los dos a la vez. La tabla, el podio, «Dispersión» y «Mapa de calor» cuentan solo los partidos que cada jugador jugó así.'],
  },
  {
    version: '0.102.5',
    date: '2026-12-15',
    title: 'Parejas de la alineación más fáciles de comparar',
    changes: [
      'En «Cómo nos fue con esta alineación», cada pareja tiene su fila y una gráfica que muestra si rinde mejor o peor de lo esperado, con su margen. En verde o rojo quedan las diferencias que superan dos veces el margen.',
      'Si esa alineación exacta aún no ha jugado, se dice en una línea en lugar de mostrar casillas vacías. La explicación pasó a «¿Cómo se lee?».',
    ],
  },
  {
    version: '0.102.4',
    date: '2026-12-15',
    title: 'Partidos completos en el celular',
    changes: [
      'En el celular, el rival, el marcador y el resultado de cada partido se ven sin deslizar hacia los lados.',
      'Al abrir un partido ves la posición, la calificación, los goles y las asistencias de cada jugador. Toca a uno para ver el resto de sus datos, que ahora incluyen los regates.',
      'En el celular, el partido abierto también muestra la división del club y cuántos jugadores del club había en cancha.',
    ],
  },
  {
    version: '0.102.3',
    date: '2026-12-15',
    title: 'Menos botones en las gráficas',
    changes: ['El botón «Ocultar gráfica» queda en las gráficas que comparten tarjeta con una tabla. En «Filtros» puedes ocultarlas todas.'],
  },
  {
    version: '0.102.2',
    date: '2026-12-14',
    title: 'División y últimos resultados a la vista',
    changes: [
      'En el computador, la división del club y sus últimos 5 resultados se ven siempre en la cabecera. El más reciente está a la derecha. No cambian con los filtros.',
      'Cómo leer esto y Novedades están al pie del menú lateral. En el celular siguen en el panel del club, al tocar el escudo.',
    ],
  },
  {
    version: '0.102.1',
    date: '2026-12-14',
    title: 'Ajustes de la barra inferior en el celular',
    changes: [
      'El aviso de novedades aparece encima de la barra de abajo, sin taparla. La barra y el menú también respetan la franja del sistema y la cámara del teléfono, con la pantalla vertical u horizontal.',
    ],
  },
  {
    version: '0.102.0',
    date: '2026-12-14',
    title: 'Navegación nueva en el computador y el celular',
    changes: [
      'En el computador, las nueve vistas están en un menú a la izquierda. En pantallas anchas ves los nombres. En las demás ves los iconos, y los nombres aparecen al pasar el cursor o tocar ☰.',
      'En el celular, Ranking, Mejor jugador y Partidos quedan a un toque en la barra de abajo. Las otras seis vistas están en Más.',
      'Los filtros están en el botón Filtros, que indica cuántos tienes activos. Restablecer filtros vuelve a todos los partidos.',
      'Con Buscar (Ctrl + K) vas directo a una vista o sección, por ejemplo Rotación.',
      'La campana reúne los avisos del club y la última actualización. Toca el escudo para cambiar de club y ver su nivel, división, resultados recientes, la guía y Novedades.',
    ],
  },
  {
    version: '0.101.1',
    date: '2026-12-14',
    title: 'Menú de vistas en el celular',
    changes: [
      'Toca ☰ o el nombre de la vista para abrir el menú lateral. La vista actual está marcada y puedes pasar a cualquiera de las nueve sin deslizar la barra. En escritorio siguen las pestañas.',
    ],
  },
  {
    version: '0.101.0',
    date: '2026-12-14',
    title: 'Acceso directo a cada análisis',
    changes: [
      'Ranking, Por posición, Compañeros, Partidos, Club y Hallazgos tienen botones para cambiar de sección sin perder los filtros. Partidos abre en el historial.',
      'Abre Resumen y estado del club para ver el nivel, la división, la temporada y los resultados recientes. En la alineación, toca a un jugador para ver los motivos de su puesto o elige Ver todos.',
      'En Cara a cara puedes saltar a cada grupo de datos. El perfil muestra primero los 20 partidos más recientes y permite ampliar el historial.',
    ],
  },
  {
    version: '0.100.0',
    date: '2026-12-14',
    title: 'Su aporte por posición',
    changes: [
      'En el detalle del jugador, Su aporte se puede ver también por posición: los resultados del equipo cuando marca, asiste o supera su calificación media, separados según dónde jugó.',
      'En Compañeros vuelve la columna del nivel medio del rival, junto a «Frente a lo esperado». Las tres vistas explican mejor qué significa esa columna.',
    ],
  },
  {
    version: '0.99.1',
    date: '2026-12-14',
    title: 'Más clara la columna de otro arquetipo',
    changes: [
      'En Por posición → "Quién rota de posición o de arquetipo", la columna se llama ahora "Otro arquetipo en su posición principal": cuenta solo los partidos en esa posición. Lo que se usó en otras posiciones va en "Fuera de su posición".',
      'En Arquetipos, el habitual en la posición principal sale en negrita, y "(fuera)" marca los que solo se usaron en otras posiciones.',
    ],
  },
  {
    version: '0.99.0',
    date: '2026-12-14',
    title: 'Resultados por alineación, posición y aporte',
    changes: [
      'En Alineación sugerida puedes ver cómo le fue al equipo con los humanos ubicados en la cancha. Si jugaron poco así, se muestran también los resultados de las parejas con más partidos.',
      'En Compañeros puedes agrupar con o sin posiciones y comparar los puntos por partido con lo esperado según el nivel del rival.',
      'En el detalle del jugador, Su aporte compara los resultados del equipo según si marcó, asistió o superó su calificación media. También puedes verlo por arquetipo.',
      'Los arquetipos Creador y Reciclador ya están confirmados y dejan de mostrar el signo de pregunta.',
    ],
  },
  {
    version: '0.98.1',
    date: '2026-12-14',
    title: 'Tema en evaluación actualizado',
    changes: [
      'En Mejor jugador → Valores en evaluación, el tema sobre los datos de cantidad ahora pregunta si medir cada dato en su propia escala predice mejor. La fórmula y los puntajes no cambian.',
    ],
  },
  {
    version: '0.98.0',
    date: '2026-12-14',
    title: 'Porcentajes sin intentos en Mejor jugador',
    changes: [
      'En Mejor jugador, un partido sin intentos de un dato en porcentaje (por ejemplo, sin tiros para la conversión) ya no cuenta para ese dato. Antes sumaba como partido de referencia y daba más confianza de la cuenta. Los puntajes casi no cambian.',
    ],
  },
  {
    version: '0.97.0',
    date: '2026-12-12',
    title: 'Referencias progresivas por posición',
    changes: [
      'En Mejor jugador, tus minutos cuentan desde el primer partido. Al medir cuántos compañeros sirven de referencia, cada uno gana peso hasta completar 10 partidos efectivos en ese puesto.',
    ],
  },
  {
    version: '0.96.0',
    date: '2026-12-12',
    title: 'Compara desde el debut de cada jugador',
    changes: [
      'Compañeros permite alternar entre Desde su debut y Todo el período. Muestra el tamaño de la muestra y avisa cuando dos jugadores suelen faltar juntos.',
      'En Mejor jugador, Impacto conserva los 15 partidos equivalentes y reduce su peso base de 10 a 5.',
    ],
  },
  {
    version: '0.95.0',
    date: '2026-12-12',
    title: 'Impacto gana peso poco a poco',
    changes: [
      'Mejor jugador compara partidos cercanos desde que debutaste en el período elegido, con igual número de humanos. El peso de Impacto crece hasta 15 partidos equivalentes.',
      'El desglose y la comparación por posición muestran cuánto pesa Impacto para cada jugador.',
    ],
  },
  {
    version: '0.94.0',
    date: '2026-12-12',
    title: 'Compara los puntos en una posición',
    changes: ['En Mejor jugador, abre Comparar jugadores por criterio y elige una posición para ver los partidos y puntos de cada jugador en ese puesto. Todas conserva la comparación general.'],
  },
  {
    version: '0.93.1',
    date: '2026-12-12',
    internal: true,
    title: 'Formato de fechas compartido',
    changes: ['Se reutilizan los formatos de fecha y hora en Partidos, filtros y fichas del club.'],
  },
  {
    version: '0.93.0',
    date: '2026-12-12',
    title: 'Resultados recientes y estado de los datos',
    changes: [
      'Abre el resumen debajo de las fichas del club para consultar los últimos marcadores y comparar dos grupos de cinco partidos cuando haya diez disponibles.',
      'Consulta cuántos registros por jugador coinciden con EA y usa el aviso de posibles faltantes para revisar el detalle.',
    ],
  },
  {
    version: '0.92.2',
    date: '2026-12-12',
    internal: true,
    title: 'Partidos en un módulo del dashboard',
    changes: ['Se traslada la vista Partidos a su propio módulo y se comparten las utilidades de dibujo.'],
  },
  {
    version: '0.92.1',
    date: '2026-12-12',
    title: 'Todas las vistas a un toque en el celular',
    changes: [
      'Los controles de Ranking ya no tapan el menú de fechas.',
      'Usa el menú Vistas para cambiar de pestaña sin deslizar. En Por posición y Hallazgos, toca los títulos con + para abrir los detalles.',
    ],
  },
  {
    version: '0.92.0',
    date: '2026-12-12',
    title: 'Compara los puntajes de Mejor jugador',
    changes: [
      'Mira cómo cambió la clasificación en cinco partidos y compara la evolución de varios jugadores o sus puntos por criterio.',
      'Abre una ficha para ver fortalezas y rendimiento por posición y arquetipo. Los datos asociados a ganar pasan a Hallazgos. La fórmula sigue igual.',
    ],
  },
  {
    version: '0.91.0',
    date: '2026-12-12',
    title: 'Mejor jugador compara cada posición con el contexto del partido',
    changes: [
      'El historial se recalcula con los compañeros de la misma posición en el partido y en el período elegido. Si nadie más ocupa esa posición, los minutos con datos reciben una referencia neutral.',
      'Cambiar de posición deja de dar compensaciones en ataque y calificación. Se modera el efecto de valores extremos en datos donde menos es mejor, como las pérdidas por toque.',
    ],
  },
  {
    version: '0.90.0',
    date: '2026-12-11',
    title: 'Encuentros sospechosos en la verificación',
    changes: ['En Posibles partidos sin guardar puedes ver el rival probable, la fecha y el marcador deducido de los encuentros investigados.'],
  },
  {
    version: '0.89.0',
    date: '2026-12-10',
    title: 'Menor porcentaje para entrar en Mejor jugador',
    changes: ['Para entrar a Mejor jugador basta con jugar el 15 % de los partidos del club en el periodo elegido. Sigue haciendo falta jugar al menos cinco.'],
  },
  {
    version: '0.88.2',
    date: '2026-12-10',
    title: 'Novedades al volver al tablero',
    changes: [
      'La tarjeta también aparece si abres el tablero y tienes novedades pendientes. Solo ofrece recargar si la pestaña sigue en una versión anterior.',
      'Si cierras la tarjeta, puedes consultar las notas después desde Novedades.',
    ],
  },
  {
    version: '0.88.1',
    date: '2026-12-10',
    title: 'Más respaldo para la alineación sugerida',
    changes: [
      'Al repartir las líneas, los partidos escasos pesan menos cuando el jugador tiene mucho más historial en otra línea.',
      'La estrella distingue el arquetipo más usado y el punto verde marca los demás que el jugador ya usó. Automático usa el historial en la línea del puesto sugerido.',
      'Si eliges un arquetipo, el menú Puesto muestra sus posiciones compatibles con la formación aunque Automático no asigne ninguna.',
    ],
  },
  {
    version: '0.88.0',
    date: '2026-12-10',
    title: 'Radar de rendimiento por jugador',
    changes: [
      'Abre cualquier jugador y consulta el radar en su Resumen. Muestra calificación, precisión de pase, tiros, entradas ganadas, victorias, asistencias y goles para los partidos que seleccionaste.',
    ],
  },
  {
    version: '0.87.0',
    date: '2026-12-09',
    title: 'Avisos de temporada y play-off',
    changes: ['El tablero te avisa cuando se confirma una nueva temporada y cuando queda registrado su primer partido de play-off. Puedes cerrar el aviso y seguir consultando el tablero.'],
  },
  {
    version: '0.86.0',
    date: '2026-12-09',
    title: 'Entérate de las novedades desde el tablero',
    changes: [
      'Un punto junto a la versión indica que hay cambios por leer. Toca el botón para ver las novedades.',
      'Si sale una versión mientras tienes el tablero abierto, verás una tarjeta para leer los cambios, recargar o cerrar el aviso.',
    ],
  },
  {
    version: '0.85.0',
    date: '2026-12-09',
    title: 'Arquetipos y carrileros en la alineación sugerida',
    changes: [
      'Puedes elegir el arquetipo que llevará cada jugador. Se propone el más usado en los partidos del filtro. Sus posiciones sugeridas ayudan a desempatar puestos de encaje parecido.',
      'La alineación sugerida distingue al carrilero del volante de banda. En las formaciones de tres centrales, para el carrilero cuentan la cobertura defensiva, los centros y el desborde.',
      'Los volantes de banda se distinguen por centros y desborde. Si un jugador queda claramente por debajo de la referencia en ambos, el reparto busca un puesto por dentro.',
      'Si se llena el ataque, un delantero seleccionado puede ocupar un puesto del mediocampo con confianza baja. Si la plaza libre encaja mejor con un compañero, el reparto puede moverlo y darle al delantero su puesto.',
      'Un jugador que lleve Mago puede pasar de pivote a un puesto libre de creación si el encaje es parecido.',
      'Los menús marcan el historial con símbolos en color. Los arquetipos de portería solo se ofrecen en la ficha del arquero.',
      'La ayuda de la alineación resume lo esencial y permite abrir el detalle técnico.',
      'La explicación de encajes parecidos muestra el nombre del otro puesto.',
    ],
  },
  {
    version: '0.84.0',
    date: '2026-12-09',
    title: 'Creación por toque y Defensa sin balón',
    changes: [
      'En Con el balón puedes comparar pases filtrados y rivales superados por toque aproximado. Toca un punto para ver las tasas del jugador y de su referencia, con el número de actuaciones.',
      'La gráfica explica el índice 100 y el tamaño de los puntos. Los resultados del equipo se consultan en «Ver los números».',
      'Defensa sin balón compara entradas intentadas, intercepciones y acierto en las entradas frente a los demás jugadores de la misma posición.',
    ],
  },
  {
    version: '0.83.4',
    date: '2026-12-09',
    title: 'Una marca más simple para «Amarra y la pierde»',
    changes: ['«Amarra y la pierde» lleva el mismo asterisco que los demás datos experimentales. Su ayuda explica qué falta comprobar en el juego.'],
  },
  {
    version: '0.83.3',
    date: '2026-12-09',
    title: 'Filtros más visibles en Compartir',
    changes: ['Los filtros usados aparecen ahora arriba de la imagen, como pastillas, en lugar de una línea pequeña al pie.'],
  },
  {
    version: '0.83.2',
    date: '2026-12-09',
    title: 'Gráficas más claras en el celular',
    changes: [
      'En «Con el balón», los nombres se acomodan alrededor de los puntos para evitar cruces con otros nombres y textos.',
      'En «Rivales repetidos», la tabla de cada rival se desplaza dentro de su tarjeta y la página ya no se mueve hacia los lados.',
      'En «Rendimiento por posición», las etiquetas largas de cada fila ya no tocan el borde.',
    ],
  },
  {
    version: '0.83.1',
    date: '2026-12-09',
    title: 'Filtros en las imágenes de Compartir',
    changes: ['Las imágenes de Compartir indican al pie los filtros usados: tipos de partido, fechas, mínimo de partidos de las tablas y si se excluyen los abandonados.'],
  },
  {
    version: '0.83.0',
    date: '2026-12-09',
    title: 'Menos partidos para entrar a Mejor jugador',
    changes: [
      'Para entrar a Mejor jugador ahora basta con jugar el 20 % de los partidos del club (antes, el 30 %), así quien llega a mitad de temporada aparece antes.',
      'Hacen falta al menos 5 partidos: al empezar una temporada ya no entra nadie con 1 o 2.',
    ],
  },
  {
    version: '0.82.1',
    date: '2026-12-08',
    title: 'Mejor encaje en los puestos libres',
    changes: ['Si dos puestos tienen un encaje parecido y hay lugar para quienes prefieren el de mejor encaje, Alineación sugerida les da ese puesto.'],
  },
  {
    version: '0.82.0',
    date: '2026-12-08',
    title: 'Elige entre puestos con encaje parecido',
    changes: ['En Alineación sugerida puedes elegir el puesto de un jugador cuando dos opciones tienen un encaje parecido.'],
  },
  {
    version: '0.81.1',
    date: '2026-12-08',
    title: 'Desempates de puestos en Alineación sugerida',
    changes: ['Un desempate mínimo ya no manda a un jugador a un puesto con peor encaje inicial.'],
  },
  {
    version: '0.81.0',
    date: '2026-12-08',
    title: 'Elijan la formación de la alineación sugerida',
    changes: [
      'En Por posición pueden elegir la formación y quién juega. Los datos ayudan a ubicar a los humanos y la formación se recuerda por club.',
      'El puesto dentro de cada línea lo decide solo el encaje de cada uno. Ya no se llena primero el pivote o el 9.',
    ],
  },
  {
    version: '0.80.1',
    date: '2026-12-08',
    title: 'Tamaños de letra uniformes',
    changes: ['Las pestañas del tablero usan los mismos tamaños de letra para títulos, datos y etiquetas.'],
  },
  {
    version: '0.80.0',
    date: '2026-12-08',
    title: 'Partidos nuevos sin recargar la página',
    changes: [
      'El dashboard revisa cada minuto si llegaron partidos nuevos y, si llegaron, actualiza los datos solo, sin cambiar el club, la pestaña ni los filtros.',
      'Si hay una ventana abierta, avisa «Hay partidos nuevos · Actualizar» en vez de recargar.',
    ],
  },
  {
    version: '0.79.1',
    date: '2026-12-08',
    title: 'Tiros del rival en Valores en evaluación',
    changes: ['Mejor jugador → Valores en evaluación: la medición de entradas ganadas frente a los tiros del rival desde el área* ya tiene datos (antes no encontraba los partidos).'],
  },
  {
    version: '0.79.0',
    date: '2026-12-08',
    title: 'Puntos fuertes según el arquetipo',
    changes: [
      'En el detalle de cada jugador, «Puntos fuertes y para mejorar» lo compara con quienes juegan su posición con el mismo tipo de arquetipo (ofensivo, equilibrado o defensivo). Así, un jugador de perfil goleador no sale «para mejorar» en lo que hace otro perfil. Si no hay suficientes partidos de ese tipo, se compara con la posición completa y el texto lo dice.',
    ],
  },
  {
    version: '0.78.21',
    date: '2026-12-08',
    internal: true,
    title: 'Pruebas de los cálculos del dashboard',
    changes: ['Traslada los cálculos de las tablas, el historial y los hallazgos al módulo sin DOM y agrega pruebas con datos inventados.'],
  },
  {
    version: '0.78.20',
    date: '2026-12-08',
    title: 'Pérdidas en Alineación con nombre propio',
    changes: [
      'Alineación sugerida llama «Pérdidas por oportunidad*» a sus pérdidas, porque las calcula con los pases intentados y no con los completados, como las pérdidas por toque* de Mejor jugador y Con el balón.',
    ],
  },
  {
    version: '0.78.19',
    date: '2026-12-08',
    title: 'Textos más claros en todas las pestañas',
    changes: [
      'Comparar, Cara a cara, Compañeros, Partidos, Club, Hallazgos y el detalle de cada jugador usan textos más cortos y claros.',
      'Hallazgos aclara que muestra relaciones con los filtros elegidos, no causas.',
    ],
  },
  {
    version: '0.78.18',
    date: '2026-12-08',
    title: 'Ranking y Por posición más claros',
    changes: ['Ranking y Por posición explican con textos más cortos qué muestra cada tabla y gráfica.', 'Los datos por partido se escriben igual en todo el dashboard: «por 90 min».'],
  },
  {
    version: '0.78.17',
    date: '2026-12-08',
    title: 'Comprobación del esquema del colector',
    internal: true,
    changes: ['El colector habilita el seguimiento de temporadas solo cuando están completas sus migraciones.'],
  },
  {
    version: '0.78.16',
    date: '2026-12-08',
    title: 'Mejor jugador más fácil de leer',
    changes: [
      'Mejor jugador y Valores en evaluación explican con textos más cortos cómo se calcula el puntaje y qué significa cada criterio.',
      'Los nombres de los datos de la fórmula coinciden con los del resto de las pestañas.',
    ],
  },
  {
    version: '0.78.15',
    date: '2026-12-08',
    title: 'Cuándo cambia la fórmula',
    changes: ['Mejor jugador → Valores en evaluación: "¿Cómo se leen las mediciones?" aclara que una alerta pide revisar un tema, no cambiarlo, y qué hace falta para cambiar la fórmula.'],
  },
  {
    version: '0.78.14',
    date: '2026-12-08',
    title: 'Nombres y avisos más claros',
    changes: [
      'La posición se llama Arquero en todas las pestañas y los datos experimentales se distinguen con un asterisco.',
      'La guía, los filtros y los avisos explican mejor de dónde salen los datos y qué se pudo verificar.',
      'Las mismas estadísticas usan los mismos nombres en las distintas vistas, como Precisión de pase y Media del Pro.',
    ],
  },
  {
    version: '0.78.13',
    date: '2026-12-08',
    internal: true,
    title: 'Errores agrupados por partido en la revisión de la fórmula',
    changes: ['tools/evaluar-formula: las regresiones de medir.mjs agrupan el error típico por partido (ols.mjs) y tienen pruebas propias.'],
  },
  {
    version: '0.78.12',
    date: '2026-12-08',
    title: '«Cuida el balón» explicado',
    changes: ['Mejor jugador: el desglose de cada jugador explica cómo se calcula «Cuida el balón», con un ejemplo, cómo leer su índice y por qué no se usan los pases intentados.'],
  },
  {
    version: '0.78.11',
    date: '2026-12-08',
    title: 'Goles de la temporada actual',
    changes: ['Club → "Temporada actual": "Goles: jugadores / IA" cuenta solo los partidos de la temporada en curso, como el resto de la tarjeta (antes sumaba todo el período elegido).'],
  },
  {
    version: '0.78.10',
    date: '2026-12-08',
    title: 'Inicio de temporada en la gráfica de división',
    changes: [
      'Club → "División partido a partido" marca con una línea dónde empieza cada temporada. Al empezar, todos los clubes vuelven a la 5ª, así que esa bajada ya no se dibuja como un descenso.',
      'Club → "Temporada actual": los ascensos y descensos son los de la temporada (antes sumaban los de todo el juego), y "Mejor división histórica" aclara que esa es la mejor de todo el juego.',
    ],
  },
  {
    version: '0.78.9',
    date: '2026-12-08',
    title: 'División del club corregida',
    changes: ['Desde la temporada 3, el dashboard podía mostrar una división más alta que la del juego. Ya se muestra la división correcta.'],
  },
  {
    version: '0.78.8',
    date: '2026-12-08',
    title: 'Ayuda actualizada de Mejor jugador',
    changes: ['La ayuda muestra la escala vigente, explica el empate técnico y aclara cómo leer las mediciones en vivo y el seguimiento periódico.'],
  },
  {
    version: '0.78.7',
    date: '2026-12-08',
    title: 'Tablas completas al compartir Duplas',
    changes: ['La imagen de Duplas incluye las dos tablas completas cuando aparecen una al lado de la otra.'],
  },
  {
    version: '0.78.6',
    date: '2026-12-08',
    title: 'Etiquetas más legibles y controles más fáciles de tocar',
    changes: [
      'Las etiquetas pequeñas y los encabezados de tabla tienen letra más grande. Mejoró el contraste del texto secundario y de la marca Experimental en la pestaña activa.',
      'Los controles compactos, como los desplegables y Quitar fechas, tienen más espacio para tocarlos en el celular.',
      'Los nombres de las pestañas ya no se enciman en el celular.',
      'En la ficha del jugador puedes recorrer las pestañas con el teclado.',
    ],
  },
  {
    version: '0.78.5',
    date: '2026-12-07',
    title: 'Cabecera más compacta y menús visibles',
    changes: [
      'La cabecera ocupa menos espacio en el celular y el contenido se mueve menos al cargar.',
      'Los menús de filtros y de columnas tienen en cuenta el espacio que ocupa la barra de pestañas.',
    ],
  },
  {
    version: '0.78.4',
    date: '2026-12-07',
    title: 'Imágenes sin franjas vacías',
    changes: ['Al compartir una tarjeta con una tabla ancha abierta, el contenido usa todo el ancho de la imagen. Los desgloses cerrados no cambian su tamaño.'],
  },
  {
    version: '0.78.3',
    date: '2026-12-07',
    title: 'Compartir como imagen en el celular',
    changes: [
      'Puedes revisar, descargar o compartir la imagen desde el celular, incluso si el navegador no abre el menú de envío.',
      'Los PNG salen con fondo completo y sin los botones para cambiar las columnas del ranking.',
      'El botón Compartir aparece en las tarjetas con contenido visible, incluidas las de Hallazgos que se cargan con los datos.',
    ],
  },
  {
    version: '0.78.2',
    date: '2026-12-07',
    title: 'Seguimiento de la fórmula de Mejor jugador',
    changes: [
      'Valores en evaluación explica qué se mide con tus filtros y qué se revisa cada 15 partidos nuevos.',
      'La comparación de escalas indica cuándo faltan partidos, jugadores o días suficientes para interpretarla.',
    ],
  },
  {
    version: '0.78.0',
    date: '2026-12-07',
    title: 'Qué estamos revisando en Mejor jugador',
    changes: [
      'Valores en evaluación compara las dos escalas con los partidos que hayas filtrado y muestra los temas pendientes de revisión.',
      'Los pesos que aparecen en el panel se toman directamente de la fórmula vigente.',
    ],
  },
  {
    version: '0.77.0',
    date: '2026-12-07',
    title: 'Escala A para Mejor jugador',
    changes: [
      'Cuando el rendimiento en un criterio es parecido, las notas quedan más cerca de 50. Esto puede cambiar el puntaje, el orden y los empates técnicos.',
      'En cada revisión se comparan ambas escalas para comprobar la estabilidad del puntaje y la consistencia del orden.',
    ],
  },
  {
    version: '0.76.1',
    date: '2026-12-07',
    internal: true,
    title: 'Revisión periódica: validez de la fórmula',
    changes: [
      'La revisión periódica de Mejor jugador mide la fiabilidad del orden, la validez predictiva y la estabilidad del puntaje, y compara la escala actual de las notas con una alternativa.',
      'También mide el rendimiento contra rivales según sus partidos jugados y los goles de su IA.',
    ],
  },
  {
    version: '0.76.0',
    date: '2026-12-07',
    title: 'Empate técnico en el liderato',
    changes: [
      'Los jugadores empatados arriba aparecen juntos y cada uno conserva su puntaje y desglose.',
      'El título de Mejor jugador requiere quedar primero en al menos el 75 % de las repeticiones y tener un liderato sin empate técnico.',
    ],
  },
  {
    version: '0.75.0',
    date: '2026-12-03',
    title: 'Mejor jugador con evidencia a la vista',
    changes: [
      'El MVP de EA pasa de 10 a 5 puntos de peso base en el puntaje.',
      'El ranking muestra cuándo se disputa el liderato, qué criterios tienen evidencia y cuáles quedan neutrales o reparten su peso.',
      'Valores en evaluación muestra el tamaño de la muestra y pide que las señales se repitan en dos tramos antes de sugerir cambios.',
      'La pestaña distingue un rango sin partidos de una lectura fallida y permite reintentar.',
      'El desglose enlaza a la tabla de resultados del equipo con y sin cada jugador en Compañeros.',
    ],
  },
  {
    version: '0.74.0',
    date: '2026-12-03',
    title: 'Alineación sugerida con volumen y eficacia',
    changes: [
      'Al sugerir cada puesto, se tienen en cuenta el acierto, las pérdidas por toque y la ubicación, además de cuánto participa cada jugador.',
      'Las fichas explican qué destaca en cada puesto y qué puede mejorar. Los pesos se ajustan si los partidos del filtro ofrecen evidencia consistente.',
    ],
  },
  {
    version: '0.73.3',
    date: '2026-12-03',
    internal: true,
    title: 'Comparación de huellas sin falsos positivos',
    changes: [
      'El workflow de huellas publica también las huellas de contenido (huellas-contenido-v1.csv) y de perfil (huellas-perfil-v1.csv, informativa), las tres de la misma captura; falla si cambia el contenido de un partido o si un cambio del JSON original no tiene evidencia, y en ese caso no publica nada.',
      'Las discrepancias históricas no resueltas se informan aparte en cada ejecución; las demostradas quedan en el registro de conciliación.',
      'La auditoría compara además el JSON guardado con el que manda EA y avisa cuando queda incompleta.',
    ],
  },
  {
    version: '0.73.2',
    date: '2026-12-03',
    internal: true,
    title: 'Huella de contenido de cada partido',
    changes: [
      'Nuevas huellas públicas de contenido y de perfil de cada partido, con métodos versionados y calculadas sobre la misma captura (migración 037); el JSON original y su huella se conservan.',
      'Procedimiento estándar de huellas de partido y de tablas (docs/huellas.md), con pruebas comunes en SQL y JavaScript, casos límite y scripts de conciliación y de reversión.',
    ],
  },
  {
    version: '0.73.1',
    date: '2026-12-03',
    internal: true,
    title: 'Protección de la corrección de temporada',
    changes: ['La migración 036 omite los clubes con partidos desde el inicio del intervalo de incertidumbre y conserva la hora estimada de inicio de temporada.'],
  },
  {
    version: '0.73.0',
    date: '2026-12-03',
    title: 'Cambio de temporada',
    changes: [
      'La cabecera avisa cuando termina una temporada y todavía estamos esperando los datos de la siguiente.',
      'Detectamos con más seguridad cuándo arranca una temporada nueva, incluso si EA tarda en mostrarla.',
    ],
  },
  {
    version: '0.72.4',
    date: '2026-12-03',
    title: 'Cambio de pestaña más rápido',
    changes: [
      'Las pestañas cargan más rápido al cambiar entre ellas con los mismos filtros.',
      'Los datos ya no se mezclan al cambiar de filtro rápidamente.',
      '«Últimos N» respeta la opción «Excluir partidos abandonados».',
    ],
  },
  {
    version: '0.72.3',
    date: '2026-12-02',
    title: 'Desplegables más claros',
    changes: [
      'Los desplegables tienen el mismo estilo. En «+ Añadir dato», las opciones muestran nombres breves y puedes abrir la explicación de cada dato.',
      'En «Por posición», el selector está junto a la tabla y distingue entre comparar con el promedio del club y ver los datos de una posición.',
    ],
  },
  {
    version: '0.72.2',
    date: '2026-12-02',
    title: 'Novedades solo con lo que se nota al usarlo',
    changes: ['Novedades muestra solo los cambios que se notan al usar el dashboard; los técnicos (pruebas, revisiones automáticas del código) ya no aparecen aquí.'],
  },
  {
    version: '0.72.1',
    date: '2026-12-02',
    title: 'Botón "Compartir" más claro',
    changes: ['El botón para compartir una sección como imagen ahora dice "Compartir" y tiene un ícono de imagen (antes era solo ⤴).'],
  },
  {
    version: '0.72.0',
    date: '2026-12-02',
    title: 'Compartir como imagen, temporadas, alineación y "Con el balón" por arquetipo',
    changes: [
      'Cada sección tiene un botón ⤴ que la convierte en imagen: en el celular abre el menú de compartir y en el computador la descarga. Las tablas anchas salen completas.',
      'Club → "Temporada a temporada": el equipo y cada jugador en cada temporada. Aparece cuando haya partidos de dos temporadas.',
      'Alineación sugerida más precisa: la calificación descuenta lo que no depende del jugador (humanos en cancha y nivel del rival, medido en vivo con estos partidos) y los resultados se comparan con lo esperado por el nivel del rival. Muestra cómo le fue al equipo con esos humanos juntos y en esas líneas.',
      'Con el balón: botón "Su arquetipo" para comparar a cada uno con los que usan su mismo arquetipo, en vez de su posición.',
    ],
  },
  {
    version: '0.71.3',
    internal: true,
    date: '2026-12-02',
    title: 'Mantenimiento: revisión automática del código',
    changes: [
      'Cada cambio del código pasa ahora por ESLint (errores comunes), Prettier (formato uniforme), CodeQL (seguridad) y una revisión de dependencias con vulnerabilidades. No cambia nada de lo que se ve.',
    ],
  },
  {
    version: '0.71.2',
    date: '2026-12-02',
    title: 'Valores en evaluación: pase',
    changes: ['Mejor jugador → Valores en evaluación: tema nuevo "Pase: avanzar o acumular", con el efecto en vivo de cada tipo de pase en los puntos y en los goles a favor. No cambia la fórmula.'],
  },
  {
    version: '0.71.1',
    date: '2026-12-02',
    title: 'MVP sobre los partidos del club',
    changes: [
      'Ranking → "+ Añadir dato": "MVP sobre PJ del club %" (MVP ÷ todos los partidos del club, los juegue o no). "MVP %" sigue siendo sobre sus propios partidos; las dos explicaciones lo aclaran.',
    ],
  },
  {
    version: '0.71.0',
    date: '2026-12-02',
    title: 'Dashboard reorganizado: menos duplicados y menos texto',
    changes: [
      'Hallazgos reúne el análisis del equipo: qué decide nuestros partidos, nosotros contra los rivales, por dónde nos hacen daño, para mejorar como equipo y cuando él hace más.',
      'Club queda para el estado del equipo; "Cómo está cambiando el equipo" junta la gráfica y la tabla semanal. "La clave del partido" se quitó porque repetía "Qué decide nuestros partidos".',
      'Compañeros: "Con quién nos va mejor" pasó aquí desde Hallazgos.',
      'Ranking: se quitó "Carrera por el mejor" (repetía lo que ya muestran los gráficos de cada jugador).',
      'Partidos: se ven los últimos 20, con "Ver más". Cara a cara, Valores en evaluación y "Qué cambia al rotar" se pliegan. Textos más cortos en Quién rota y Alineación.',
      'Celular: la pestaña activa queda a la vista y marcada al cambiar.',
    ],
  },
  {
    version: '0.70.0',
    date: '2026-12-02',
    title: 'Mejor jugador: valores en evaluación',
    changes: [
      'Mejor jugador → "Valores en evaluación": lo que se revisa en cada revisión periódica de la fórmula, con el valor de hoy y el dato que lo sustenta calculado en vivo. Si los datos ya piden un cambio, se marca con ⚠ y aparece un aviso arriba.',
      '"Para la fórmula: qué se relaciona con ganar" pasó de Hallazgos a esta sección.',
      'Texto de Mejor jugador más corto.',
    ],
  },
  {
    version: '0.69.1',
    date: '2026-12-02',
    title: 'Hallazgos y Compañeros más claros; desplegables por tema',
    changes: [
      'Hallazgos → "Cuando él hace más…": cada hallazgo es una tarjeta con el jugador, la situación y el efecto en grande (verde si es mejor para el equipo, rojo si es peor). La explicación del cálculo quedó en "¿Cómo se calcula?".',
      'Hallazgos → "Qué decide nuestros partidos": la nota explica que lo atenuado todavía no tiene una diferencia clara.',
      'Compañeros → "El equipo con y sin cada jugador": diferencia de goles por partido con y sin él, y cuánto cambia.',
      'Ranking: los desplegables de datos ("Dos datos a la vez" y "Ordenar por" en el celular) están agrupados por tema, como en Comparar.',
    ],
  },
  {
    version: '0.69.0',
    date: '2026-12-02',
    title: 'Mejor jugador: en Ataque pesa más terminar las jugadas',
    changes: [
      'Mejor jugador → Ataque: tiros por 90 pasa de 10 a 15; regates* y rival superado* bajan de 10 a 5 cada uno. Con nuestros partidos, tirar se relaciona con sumar puntos y los regates no.',
    ],
  },
  {
    version: '0.68.1',
    date: '2026-12-02',
    title: 'Hallazgos: sin bloques vacíos',
    changes: ['"Cuando él hace más…, al equipo le va…" solo aparece cuando al menos una relación pasa el filtro estricto contra casualidades.'],
  },
  {
    version: '0.68.0',
    date: '2026-12-02',
    title: 'Mejor jugador: en Defensa pesa más ganar las entradas',
    changes: [
      'Mejor jugador → Defensa: el % de entradas ganadas pasa a pesar la mitad del criterio (antes una sexta parte). La cantidad (entradas, intercepciones*, recuperaciones*, balones quitados* y aéreos* por 90) pesa la otra mitad (antes cinco sextas partes).',
      'Por qué: con nuestros partidos, ir más veces a cortar no se relaciona con sumar más puntos ni con recibir menos goles; ganar más las entradas apunta a que el rival tire menos desde el área. Se vuelve a medir en cada revisión periódica.',
    ],
  },
  {
    version: '0.67.0',
    date: '2026-12-02',
    title: 'Pestaña nueva: Hallazgos',
    changes: [
      'Hallazgos (experimental): lo que dicen nuestros partidos sobre qué nos hace ganar, calculado en vivo con los filtros de arriba.',
      'Qué decide nuestros partidos: puntos por partido cuando le ganamos cada dato al rival frente a cuando nos lo gana.',
      'Cuando él hace más…, al equipo le va…: cada jugador comparado consigo mismo. Solo se muestra lo que pasa un filtro estricto contra casualidades; lo demás aparece como "pistas sin confirmar".',
      'Con quién nos va mejor: resultados de cada combinación de humanos, con el nivel de los rivales.',
      'Cómo está cambiando el equipo (semana a semana) y Para la fórmula (qué datos se relacionan con ganar).',
    ],
  },
  {
    version: '0.66.0',
    date: '2026-12-02',
    title: 'Mejor jugador: Ubicación frente a tu posición',
    changes: [
      'Mejor jugador → Ubicación* (5 %): ya no es tu % de veces en posición tal cual (todos sacaban entre 79 y 99), sino cuánto sales de tu posición frente a los demás en tu misma posición. Quien sale menos que lo normal sube y quien sale más baja; los delanteros ya no quedan abajo por salir algo más por naturaleza.',
      'Ningún puesto cambia. Los puntajes bajan un poco para todos, porque la nota de este criterio ahora se centra en 50 (el promedio) como las demás.',
    ],
  },
  {
    version: '0.65.0',
    date: '2026-12-02',
    title: 'Fuera de posición, a la vista',
    changes: [
      'Ranking (Defensa, visibles por defecto): "Fuera de posición %*" (qué parte de los avisos del juego sobre su ubicación fue "fuera de posición"; reemplaza a "En posición %*", que era lo mismo al revés) y "Fuera grave/90*" (veces por 90 minutos que dejó su zona por completo, el nivel más alejado). En los dos, menos es mejor.',
      'Los mismos dos datos en Cara a cara, en Comparar (tema Ubicación) y al tocar a un jugador en un partido.',
    ],
  },
  {
    version: '0.64.1',
    date: '2026-12-02',
    title: 'Arreglos visuales, sobre todo en el celular',
    changes: [
      'Tablas: los encabezados largos y los textos de explicación se parten en líneas, en vez de ensanchar la tabla (la de pesos de Mejor jugador llegaba a medir más de 2.000 px de ancho).',
      'Mejor jugador: en el celular la tabla de criterios cabe en la pantalla (se ocultan Índice y Con corrección; se ven en la computadora).',
      '"Carrera por el mejor": los nombres van en el margen derecho, con una guía hasta el final de cada línea; ya no se montan sobre las líneas de los demás.',
      'Gráficas: un dato que no puede ser negativo ya no muestra un eje por debajo de 0.',
      'El signo "%" ya no queda solo al comienzo de una línea.',
    ],
  },
  {
    version: '0.64.0',
    date: '2026-12-02',
    title: 'Rotar: compensación según cuántos rotan, también en ataque',
    changes: [
      'Mejor jugador: lo que se descuenta a la calificación por jugar fuera de tu posición principal (o con otro arquetipo) cuenta según cuántas personas rotan con 3+ partidos: con una sola, la mitad; con dos, dos tercios; con tres, tres cuartos. Antes contaba entero aunque saliera de los partidos de una sola persona.',
      'Mejor jugador: en ataque también se compensa jugar fuera de tu posición, solo en los datos en que la baja del equipo es clara (como mucho, el doble), con la misma regla de personas. Defensa y pase no se ajustan.',
      'Todo se calcula en vivo y se revisa en cada revisión periódica de la fórmula. "Qué cambia al rotar" y el desglose de cada jugador dicen qué se compensa y cuánto.',
    ],
  },
  {
    version: '0.63.1',
    date: '2026-12-02',
    title: '"Qué cambia al rotar": hacia dónde va, aunque falten partidos',
    changes: [
      'Cuando un dato todavía no es claro pero ya va en una dirección (pasa de una vez su margen de error), la tabla dice "Parece que empeora" o "Parece que mejora" y, debajo, "faltan partidos para confirmarlo". Antes decía solo "Sin efecto claro".',
    ],
  },
  {
    version: '0.63.0',
    date: '2026-12-02',
    title: 'Rotar también de arquetipo',
    changes: [
      'Por posición → "Quién rota de posición o de arquetipo": los arquetipos de cada uno, cuántos partidos jugó en su posición principal con otro arquetipo que el habitual y su calificación así.',
      '"Qué cambia al rotar" (en Por posición y en Mejor jugador → "¿Cómo se calcula?"): selector "Cambiar de posición / Cambiar de arquetipo", calculado en vivo para el equipo o para un jugador.',
      'Mejor jugador: si cambiar de arquetipo bajara la calificación del equipo, esos minutos se descuentan igual que al rotar de posición (en vivo, entre 0 % y 15 %, nunca suma). Con los partidos de hoy no baja: no se descuenta nada y los puntajes no cambian.',
    ],
  },
  {
    version: '0.62.0',
    date: '2026-12-02',
    title: 'Rotar: todo en vivo; arquetipos por uso',
    changes: [
      'Mejor jugador: lo que se descuenta por jugar fuera de tu posición principal ya no es un número fijo. Se calcula en vivo con los mismos partidos de la fórmula (entre 0 % y 15 %; rotar nunca suma), y el desglose de cada jugador dice cuánto es.',
      'Mejor jugador → "¿Cómo se calcula?": la tabla "Qué cambia al rotar" también se calcula en vivo con los filtros de arriba.',
      '"Media (EA)": los arquetipos van del más usado al menos usado (antes, del último usado al primero).',
    ],
  },
  {
    version: '0.61.0',
    date: '2026-12-02',
    title: '"Qué cambia al rotar", en vivo y por jugador',
    changes: [
      'Por posición → "Qué cambia al rotar" ya no son números fijos: se calcula en vivo con los partidos del club y los filtros de arriba, y cambia con cada partido.',
      'Se puede ver para todo el equipo o para cada jugador que ha rotado. Con pocos partidos fuera de su posición, casi todo sale "sin efecto claro": el margen de error lo dice.',
      'En Mejor jugador → "¿Cómo se calcula?" queda la medición fija en que se basa la fórmula.',
    ],
  },
  {
    version: '0.60.1',
    date: '2026-12-02',
    title: '"Amarra y la pierde": comprobado también con los rivales',
    changes: [
      'El dato "⚠ Amarra y la pierde" se comprobó con cientos de jugadores rivales y se comporta igual que con los nuestros: es perder el balón con él en los pies, no por un pase. Sigue marcado sin confirmar porque no se ha comparado con lo que muestra el juego.',
      'Se corrigió su explicación: desde la 0.59.0 sí cuenta en "Cuida el balón*" del mejor jugador.',
    ],
  },
  {
    version: '0.60.0',
    date: '2026-12-02',
    title: 'Qué cambia al rotar de posición',
    changes: [
      'Nueva tabla "Qué cambia al rotar": lo bueno y lo malo de jugar fuera de tu posición principal, medido dato por dato con nuestros partidos, con su margen de error y qué hace la fórmula con cada parte. Está en Por posición → "Quién rota de posición" y en Mejor jugador → "¿Cómo se calcula?".',
      'Mejor jugador: al tocar a un jugador que rotó, el desglose dice qué parte de sus minutos jugó fuera de su posición principal y cómo lo trata la fórmula.',
    ],
  },
  {
    version: '0.59.0',
    date: '2026-12-02',
    title: 'Cuida el balón más fuerte, rotar no se castiga y tabla de quién rota',
    changes: [
      'Mejor jugador → "Cuida el balón*" vale 15 (antes 10): ahora también cuenta "Amarra y la pierde*", las veces que pierde el balón por quedarse con él. ⚠ Ese dato sigue SIN CONFIRMAR.',
      'Mejor jugador: jugar fuera de tu posición principal ya no te baja la calificación frente a los demás. Con nuestros partidos, quien rota califica en promedio medio punto menos fuera de su posición, y ahora esa baja se descuenta.',
      'Por posición → "Quién rota de posición": partidos de cada uno fuera de su posición principal, cuántos con un compañero ocupando la suya y su calificación dentro y fuera de ella.',
    ],
  },
  {
    version: '0.58.0',
    date: '2026-12-02',
    title: 'Comparaciones con pocas personas y un dato nuevo sin confirmar',
    changes: [
      'Mejor jugador: cada dato se compara con los demás de tu posición. Si ese promedio sale de muy pocas personas, ahora cuenta menos (con una sola persona, la mitad; con dos, dos tercios), para que el buen o mal momento de una sola persona no mueva a los demás. Ningún puesto cambió con los datos de hoy.',
      '"+ Añadir dato" → "⚠ Amarra y la pierde" (en total, por 90 y por cada 100 toques), con un aviso visible en la tabla. SIN CONFIRMAR: con nuestros partidos encaja con perder el balón por quedarse con él, pero falta compararlo con el juego. No entra en la fórmula.',
    ],
  },
  {
    version: '0.57.0',
    date: '2026-12-02',
    title: 'Mejor jugador: qué tan seguro es el orden',
    changes: [
      'Debajo de cada jugador se ve en qué % de las repeticiones queda en ese puesto: el cálculo se repite 100 veces, cada vez con el 80 % de los partidos elegidos al azar.',
      'Si dos jugadores seguidos cambian de lugar el 25 % de las veces o más, aparece "Empate técnico" entre los dos: con estos partidos la diferencia puede ser suerte.',
      'No cambia la fórmula ni el puntaje. La explicación está en "¿Qué tan seguro es este orden?".',
    ],
  },
  {
    version: '0.56.1',
    date: '2026-12-01',
    title: '"Con el balón" más claro',
    changes: [
      'Los botones del eje vertical ahora son preguntas: "¿Cuánto peligro crea?", "¿Elige bien a quién pasar?" y "¿Cuida el balón?". En los tres, arriba siempre es mejor.',
      'Debajo de los botones, una explicación corta del eje elegido: qué mide, cómo se calcula y un ejemplo con un jugador del gráfico.',
      'El eje vertical dice hacia dónde es mejor, la línea del 100 dice "jugador típico" y al pasar el cursor por un punto se ven sus números en palabras ("1,7 veces", "un 31 % menos"). Las fórmulas pasaron al desplegable "¿Cómo se calcula?".',
    ],
  },
  {
    version: '0.56.0',
    date: '2026-12-01',
    title: 'Audita los datos tú mismo',
    changes: [
      'Nueva guía "Cómo auditar los datos del dashboard", enlazada desde "verificar los datos": cuatro formas de comprobar, sin depender de nadie, que lo que se muestra es lo que mandó EA.',
      'Cualquiera puede correr en su PC un script que pide los últimos partidos directo a EA y los compara dato por dato con el dashboard, sin necesitar ninguna clave.',
      'Cada día se publica en el repositorio la huella de cada partido nuevo. Esas huellas no se pueden borrar ni cambiar, así que si un partido viejo se modificara, el script lo detectaría.',
    ],
  },
  {
    version: '0.55.3',
    internal: true,
    date: '2026-12-01',
    title: 'Versiones con numeración estándar',
    changes: [
      'Las versiones ahora siguen el versionado semántico: empiezan con 0 mientras el dashboard está en beta, y la 1.0 será la primera estable. El segundo número sube con cada función nueva o cambio de la fórmula; el tercero, con cada arreglo.',
      'Se renumeraron todas las versiones anteriores, y cada una muestra al lado su número de antes (por ejemplo, la v2.62 es ahora la v0.55.2).',
      'El pie de página dice ahora, en una frase, que los datos se comparan todos los días con el original de EA, con el enlace para verificarlos.',
    ],
  },
  {
    version: '0.55.2',
    formerly: '2.62',
    date: '2026-12-01',
    title: '"¿Los datos son confiables?" más compacto',
    changes: ['El resultado del chequeo cabe en una línea. La explicación de cómo funciona y qué garantiza sigue ahí, en el desplegable "¿Cómo funciona y qué garantiza?".'],
  },
  {
    version: '0.55.1',
    internal: true,
    formerly: '2.61',
    date: '2026-12-01',
    title: 'Más seguridad',
    changes: [
      'El chequeo "¿Los datos son confiables?" se vuelve a calcular como máximo cada 5 minutos, para que nadie pueda saturar la base llamándolo una y otra vez.',
      'La página solo puede cargar su propio código y conectarse a la base de datos: una protección extra contra código malicioso.',
    ],
  },
  {
    version: '0.55.0',
    formerly: '2.60',
    date: '2026-12-01',
    title: '¿Los datos son confiables? Verifícalo',
    changes: [
      'Nuevo chequeo de integridad: compara cada dato guardado (goles, asistencias, calificación, pases, entradas, MVP, minutos, resultado…) con el JSON original que mandó EA. Si alguien hubiera cambiado un número, aparece.',
      'Cualquiera lo puede correr cuando quiera, con el enlace "¿Los datos son confiables? Verifícalo" al pie de la página. También corre solo todos los días.',
      'La página explica qué garantiza el chequeo y qué no, y enlaza a su código para que cualquiera lo pueda revisar.',
    ],
  },
  {
    version: '0.54.0',
    formerly: '2.59',
    date: '2026-12-01',
    title: 'Ranking: datos de "Con el balón"',
    changes: [
      'En "+ Añadir dato" (tema Pase) hay tres datos nuevos: "Pases intentados", "Elige un pase peor*" (avisos del juego de que había un compañero mejor para pasar) y "Elige un pase peor %*" (esos avisos por cada 100 pases intentados).',
      'Con ellos, todos los datos de las gráficas de "Con el balón" se pueden ver también en el ranking.',
    ],
  },
  {
    version: '0.53.0',
    formerly: '2.58',
    date: '2026-12-01',
    title: 'Mejor jugador: evolución del puntaje',
    changes: [
      'Al tocar un jugador en "Mejor jugador" aparece una gráfica con cómo ha cambiado su puntaje: cada punto es el puntaje con todos los partidos jugados hasta ese día, con los filtros elegidos. Al pasar el cursor se ve su puesto y cuántos partidos tenía.',
      'El puntaje también se mueve por cómo juegan los demás, porque cada criterio lo compara con ellos. Los días en que aún no tenía el mínimo de partidos no aparecen.',
    ],
  },
  {
    version: '0.52.3',
    formerly: '2.57',
    date: '2026-11-30',
    title: 'Todas las posiciones y arquetipos',
    changes: [
      'Ranking y detalle del jugador: se muestran todas las posiciones y todos los arquetipos con que jugó cada uno, aunque haya sido un solo partido o pocos minutos.',
      'Los arquetipos sin media registrada aparecen solo con el nombre. Al pasar el cursor se ve con cuántos partidos los usó.',
      'En el celular, la tarjeta del ranking muestra las dos posiciones principales y un "+N" con las demás; todas se ven al abrir el detalle del jugador.',
    ],
  },
  {
    version: '0.52.2',
    formerly: '2.56',
    date: '2026-11-30',
    title: 'Arquetipos con su nombre en español',
    changes: [
      'Los arquetipos muestran ahora su nombre oficial en español, el mismo del juego: Mago, Rematador, Chispa, Maestro, Jefe, Objetivo…',
      'Al pasar el cursor se ve el nombre en inglés y cómo se confirmó. Solo Reciclador y Creador llevan "?": se dedujeron por estadísticas.',
    ],
  },
  {
    version: '0.52.1',
    formerly: '2.55',
    date: '2026-11-30',
    title: 'División de los rivales corregida',
    changes: [
      'Desde el 26 de noviembre EA envía la división en dos escalas distintas según el club, y algunos rivales salían en una división equivocada. Ahora se deduce de los ascensos y descensos de su temporada (todos empiezan cada temporada en la 5ª), así que la división de cada rival coincide con la del juego.',
      'Si un rival no tiene esos datos y su número es ambiguo, se muestra sin división en vez de adivinarla.',
    ],
  },
  {
    version: '0.52.0',
    formerly: '2.54',
    date: '2026-11-30',
    title: 'Club: sin "Logros en play-off"',
    changes: ['Se quitó la sección "Logros en play-off" de la pestaña Club: mostraba los datos de EA en crudo y no aportaba.'],
  },
  {
    version: '0.51.0',
    formerly: '2.53',
    date: '2026-11-30',
    title: 'Filtro: últimos partidos',
    changes: [
      'En "Fechas" hay un filtro nuevo, "Últimos": solo los últimos 5, 10, 20 o 30 partidos del club. Se aplica a todas las pestañas y se puede combinar con una temporada y con los tipos de partido (por ejemplo, los últimos 10 de liga).',
      'La gráfica del nivel del club (pestaña Club) ahora también respeta el período elegido.',
    ],
  },
  {
    version: '0.50.0',
    formerly: '2.52',
    date: '2026-11-30',
    title: 'Mejor jugador: la media del Pro ya no cuenta',
    changes: [
      'Antes, la misma actuación valía más con una media del Pro más baja. Se quitó: la media también sube con consumibles y jugando otros modos, se congela en el tope de la temporada y, con nuestros partidos, no se ve que cambie el rendimiento. Ningún puesto cambió. Se volverá a revisar con más partidos.',
    ],
  },
  {
    version: '0.49.0',
    formerly: '2.51',
    date: '2026-11-29',
    title: 'Mejor jugador: impacto más justo',
    changes: [
      'Si un jugador casi nunca falta, no se puede medir cómo le va al equipo sin él. Antes se le ponía una nota media en "Impacto en el equipo", y eso le restaba si rendía por encima en todo lo demás. Ahora ese criterio no cuenta para él y su peso se reparte entre sus otros criterios.',
    ],
  },
  {
    version: '0.48.0',
    formerly: '2.50',
    date: '2026-11-29',
    title: 'Cada club, solo sus datos',
    changes: [
      'En el detalle del jugador, "En todo FC 27" pasa a ser "En este club, según EA": partidos, goles, asistencias, calificación y MVP que EA lleva solo en este club. Antes sumaba todos los clubes del jugador.',
      'La app abre el último club que se usó en ese aparato, también cuando se abre instalada en el celular.',
    ],
  },
  {
    version: '0.47.1',
    formerly: '2.49',
    date: '2026-11-29',
    title: 'División corregida',
    changes: [
      'Arreglado: desde la temporada nueva aparecía "9ª división" cuando en el juego estamos en la 4ª. EA empezó a enviar la división con otra numeración (el doble); ahora se traduce bien en la cabecera, Partidos, Club, Comparar y el detalle de cada jugador.',
    ],
  },
  {
    version: '0.47.0',
    formerly: '2.48',
    date: '2026-11-29',
    title: 'La clave del partido y por dónde nos hacen daño',
    changes: [
      'Club estrena "La clave del partido": en cada partido se mira quién tuvo mejor cada dato, nosotros o el rival, y cuántos puntos sumamos cuando se lo ganamos frente a cuando nos lo ganó. Arriba, lo que más se relaciona con ganar. Por ahora, lo primero es tirar más que el rival desde el área; tener más el balón no se relaciona con ganar.',
      'Club también estrena "Por dónde nos hacen daño": cuántos goles nos meten los humanos rivales y cuántos la IA, de qué posición del rival vienen, y desde dónde nos tiran en las victorias y en las derrotas.',
    ],
  },
  {
    version: '0.46.0',
    formerly: '2.47',
    date: '2026-11-29',
    title: 'Mejor jugador: cuida el balón',
    changes: [
      'La fórmula del mejor jugador estrena el criterio "Cuida el balón*" (10 de 105): cuántos balones pierde cada uno por cada vez que lo tiene, frente a los demás de su posición. Antes ese dato estaba dentro de Pase y casi no pesaba.',
      'Castiga perderla, no conducir: quien se queda con el balón y no lo pierde no pierde puntos; quien se lo queda y lo pierde, sí.',
      'Arreglado: a veces el dashboard no cargaba y mostraba "statement timeout". Ahora la base responde unas 4 veces más rápido.',
    ],
  },
  {
    version: '0.45.1',
    formerly: '2.46.1',
    date: '2026-11-25',
    title: 'Ajustes de diseño',
    changes: ['"Nosotros contra los rivales" ya no queda pegado a los bordes de la tarjeta, y los selectores "Partidos" y "Comparar con" tienen aire antes de las barras.'],
  },
  {
    version: '0.45.0',
    formerly: '2.46',
    date: '2026-11-25',
    title: 'Nosotros contra los rivales',
    changes: [
      'Club estrena "Nosotros contra los rivales": nuestros humanos frente a los humanos rivales en los mismos partidos, dato por dato (tiros, peligro, pase, pérdidas, entradas, intercepciones, aéreos, faltas), por jugador y por 90 minutos. Se puede ver en todos los partidos, solo en las victorias o solo en las derrotas, para ver en qué nos ganan.',
      'En el detalle de cada jugador, "Puntos fuertes y para mejorar" tiene el mismo selector que "Con el balón": por defecto compara con un jugador típico de su posición (compañeros y rivales, que son de nuestro nivel), o solo con los compañeros.',
    ],
  },
  {
    version: '0.44.0',
    formerly: '2.45',
    date: '2026-11-25',
    title: 'Con el balón: comparado con jugadores de nuestro nivel',
    changes: [
      '"Con el balón" ahora compara por defecto con todos los humanos que jugaron cada posición en nuestros partidos, nuestros y rivales: un jugador típico de nuestro nivel, porque el juego nos empareja con rivales de nivel parecido. Con "Comparar con: Compañeros" se vuelve a la comparación anterior. De los rivales solo se usan números, sin nombres.',
      'Debajo de la gráfica se ve lo que dicen nuestros propios resultados: cuántos puntos suma el equipo cuando un jugador genera más peligro, elige peor el pase o pierde más balones que de costumbre, y cuando retiene más.',
    ],
  },
  {
    version: '0.43.0',
    formerly: '2.44',
    date: '2026-11-25',
    title: 'Con el balón: eje a elección',
    changes: [
      '"Con el balón" tiene un selector para el eje vertical: peligro por toque, elige un pase peor* o pérdidas por toque*. Así se ve si quien se queda con el balón genera peligro, elige bien el pase o lo pierde. En los dos últimos el eje va invertido: arriba siempre es "bien".',
    ],
  },
  {
    version: '0.42.0',
    formerly: '2.43',
    date: '2026-11-25',
    title: 'Con el balón: calidad del pase',
    changes: [
      '"Con el balón" suma en "Ver los números" la columna "Elige un pase peor*": qué parte de sus pases tuvo el aviso del juego "debió pasar a otro" (pasó, pero había un compañero mejor ubicado), frente a los demás de su posición. Mide la elección del pase, no si se quedó con el balón.',
    ],
  },
  {
    version: '0.41.0',
    formerly: '2.42',
    date: '2026-11-25',
    title: 'Mejor jugador: sin Regularidad',
    changes: [
      'Se quitó el criterio "Regularidad" (5 %). Con 91 partidos, las diferencias entre jugadores eran casualidad y terminaba premiando a quien tenía calificaciones bajas pero estables. Su peso se reparte en proporción entre los demás criterios, y la tabla muestra el % real de cada uno. El orden no cambió.',
    ],
  },
  {
    version: '0.40.0',
    formerly: '2.41',
    date: '2026-11-25',
    title: 'Con el balón',
    changes: [
      'Por posición estrena "Con el balón" (experimental): una gráfica que muestra quién se queda con el balón y qué saca de él, frente a los demás de su posición. Separa a quien conduce y genera peligro de quien amarra el balón sin generar. Al tocar un punto se abre el jugador y en "Ver los números" está el detalle, con cómo le va al equipo cuando retiene más o menos. No entra en la fórmula del mejor jugador.',
    ],
  },
  {
    version: '0.39.0',
    formerly: '2.40',
    date: '2026-11-25',
    title: 'Mejor jugador: revisión con 91 partidos',
    changes: [
      'Corregido un error: los partidos de cada jugador se ajustaban por dificultad, pero el promedio de los demás con que se compara no. En un club de división alta todos quedaban "por encima del promedio" y las notas salían infladas. Ahora se comparan parejo; el orden no cambia, pero las notas bajan y quedan centradas en 50.',
      'La división ya no suma: con 91 partidos, jugar en una división más alta no bajó la calificación de nadie.',
      'El ajuste por nivel del rival queda a la mitad, que es lo que muestran los datos.',
      'Las pérdidas de balón* se miden por cada vez que tiene el balón y no por 90 minutos, para no castigar a quien participa más.',
    ],
  },
  {
    version: '0.38.0',
    formerly: '2.39',
    date: '2026-11-23',
    title: 'Datos de cada jugador en un partido',
    changes: [
      'Partidos: al abrir un partido y tocar a un jugador, ahora se ven sus datos de ese partido (calificación, minutos, ataque, pase, defensa y disciplina), no su historial. Su historial sigue a un toque con "Ver su historial".',
    ],
  },
  {
    version: '0.37.3',
    formerly: '2.38',
    date: '2026-11-22',
    title: 'Colores bien distintos en las gráficas',
    changes: [
      'Cada jugador tiene un color propio en todas las gráficas: azul, naranja, verde, rosa y aguamarina, elegidos para que ningún par se parezca, tampoco para quien no distingue bien los colores. Antes un club podía quedar con dos verdes.',
      'Los colores se asignan dentro de cada club y no cambian con los filtros. Desde el 6.º jugador en una misma gráfica se usa gris, siempre con el nombre al lado.',
    ],
  },
  {
    version: '0.37.2',
    formerly: '2.37',
    date: '2026-11-22',
    title: 'Filtros de datos también para lo agregado',
    changes: [
      'Ranking: los botones "Datos" (totales, proporciones, oficiales y experimentales) ahora también ocultan los datos agregados con "+ Añadir dato". No se pierden: siguen agregados y vuelven al activar el filtro; el menú dice cuáles están ocultos.',
    ],
  },
  {
    version: '0.37.1',
    formerly: '2.36',
    date: '2026-11-22',
    title: 'Pantallas de carga',
    changes: [
      'Mientras se cargan datos aparece una barra animada arriba y lo que se está actualizando se atenúa. La primera vez que se abre el dashboard se ve un esqueleto animado en lugar de pestañas vacías.',
      'Alineación sugerida: el juego solo deja jugar con 2 humanos o más, así que la sugerencia pide elegir al menos 2.',
    ],
  },
  {
    version: '0.37.0',
    formerly: '2.35',
    date: '2026-11-22',
    title: 'Alineación sugerida (experimental)',
    changes: [
      '"Por posición" estrena la alineación sugerida para el 4-3-3 (2): cada humano aparece en la cancha en el puesto que mejor le va según los datos, y la IA cubre el resto. Eliges quiénes juegan.',
      'La posición sale de su calificación frente a los demás que juegan ahí y de cómo le ha ido al equipo con él en cada posición. El puesto dentro de la línea (extremo o 9, pivote o interior) sale de sus datos en cantidad y en % de acierto; con pocos intentos, el % pesa menos.',
      'Es experimental: EA no da la formación, el puesto exacto ni el lado de la cancha, así que todo se deduce de los datos.',
    ],
  },
  {
    version: '0.36.0',
    formerly: '2.34',
    date: '2026-11-22',
    title: 'Más datos de EA a la vista',
    changes: [
      'Detalle del jugador: "En todo FC 27", con sus partidos, goles, asistencias, calificación y MVP en todos sus clubes según EA, y "Su Pro", con nombre, altura, posición favorita y nacionalidad.',
      'Partidos: al abrir un partido se ven los datos del rival según EA ese día (nivel, división, récord y puntos), y en "Rivales repetidos" su última foto.',
      'Club: "Logros en play-off", vacío hasta que el club juegue unos play-offs.',
      '"+ Añadir dato": pases hacia atrás y hacia los lados (completados y %), conducciones por 90 min, y, marcados "sin confirmar", malos pases, penales tirados, goles de penal y goles de cabeza.',
    ],
  },
  {
    version: '0.35.0',
    formerly: '2.33',
    date: '2026-11-22',
    title: 'Mejor jugador: selección de tiro',
    changes: [
      'Ataque suma "Tiros desde el área %*": qué parte de los tiros de cada uno fueron desde dentro del área, frente a los demás de su posición. Es el único dato nuevo que se relaciona con que el equipo sume puntos. Cambio pequeño: menos de 0,4 puntos para cada uno.',
    ],
  },
  {
    version: '0.34.0',
    formerly: '2.32',
    date: '2026-11-22',
    title: 'Datos experimentales revisados',
    changes: [
      'Se revisó cada dato experimental contra los datos oficiales de EA. Dos estaban mal: "Entradas limpias" eran en realidad las entradas ganadas, y "Entradas peligrosas" no lo eran. Se quitaron del ranking y de la fórmula del mejor jugador (cambio pequeño: menos de 1,5 puntos para cada uno).',
      'Datos nuevos en "+ Añadir dato", ya comprobados: goles de afuera y en el área, goles al primer toque, asistencias de córner, qué parte de los pases van hacia adelante y duelos aéreos en ataque y en defensa.',
    ],
  },
  {
    version: '0.33.0',
    formerly: '2.31',
    date: '2026-11-22',
    title: 'Rivales repetidos',
    changes: [
      'Partidos: nueva sección "Rivales repetidos" con los equipos que enfrentamos 2 veces o más. Al tocar uno se ven todos los partidos contra él (marcador, nivel, humanos de cada lado y división) y cómo rindió cada jugador frente a su calificación media.',
    ],
  },
  {
    version: '0.32.0',
    formerly: '2.30',
    date: '2026-11-22',
    title: 'Qué mejorar, en gráficas',
    changes: [
      'Puntos fuertes y para mejorar, del jugador y del equipo, ahora se ven como barras: a la izquierda (naranja) lo que está por debajo, a la derecha (azul) lo que está por encima, con el número al lado.',
      'Situaciones del equipo: barras de puntos por partido con una raya en el promedio del equipo.',
    ],
  },
  {
    version: '0.31.0',
    formerly: '2.29',
    date: '2026-11-22',
    title: 'Qué mejorar, por jugador y por equipo',
    changes: [
      'Detalle de cada jugador: "Puntos fuertes y para mejorar", sus 3 datos más altos y más bajos frente a los demás que juegan en su posición, primero lo que más se relaciona con ganar.',
      'Club: "Para mejorar como equipo", qué cambia entre las victorias y las derrotas, y en qué situaciones nos va mejor y peor.',
    ],
  },
  {
    version: '0.30.0',
    formerly: '2.28',
    date: '2026-11-22',
    title: 'División partido a partido y humanos rivales',
    changes: [
      'Club: gráfica de la división en que se jugó cada partido, con el color del resultado, para ver los ascensos de la temporada.',
      'Club: cómo le va al equipo (puntos y goles por partido) según cuántos humanos tenía el rival.',
      'Comparar: nuevo grupo "Humanos rivales", con todos los datos del menú "Dato".',
    ],
  },
  {
    version: '0.29.0',
    formerly: '2.27',
    date: '2026-11-22',
    title: 'Mejor jugador: factor de nivel más suave',
    changes: [
      'El ajuste por la media del Pro de cada jugador pesa la mitad: con nuestros partidos, la calificación sube unos 0,05 por punto de media, y el ajuste anterior suponía el doble. Una media más baja sigue dando más mérito.',
    ],
  },
  {
    version: '0.28.0',
    formerly: '2.26',
    date: '2026-11-22',
    title: 'Mejor jugador: MVP según los humanos de los dos equipos',
    changes: [
      'Ahora se guarda cuántos humanos tenía el rival en cada partido (también en los ya jugados).',
      'El MVP se elige entre los humanos de los dos equipos: cada MVP vale según cuántos había en total. Ganarlo entre 8 vale el doble que entre 4.',
    ],
  },
  {
    version: '0.27.0',
    formerly: '2.25',
    date: '2026-11-22',
    title: 'Mejor jugador: impacto según humanos en cancha',
    changes: [
      'Impacto en el equipo compara con y sin cada jugador solo entre partidos con el mismo número de humanos. Cuando alguien falta hay menos humanos en cancha, y eso cambia los resultados: antes, parte del impacto era efecto de eso y no del jugador.',
    ],
  },
  {
    version: '0.26.1',
    formerly: '2.24',
    date: '2026-11-18',
    title: 'Pestaña "Compañeros"',
    changes: ['La pestaña "Duplas" pasa a llamarse "Compañeros": además de las duplas, muestra cómo le va al equipo con y sin cada jugador.'],
  },
  {
    version: '0.26.0',
    formerly: '2.23',
    date: '2026-11-18',
    title: 'Comparar con más datos',
    changes: [
      'Comparar: además de calificación, G+A, % de victorias y % MVP, ahora puedes ver datos de ataque (goles, asistencias, tiros, conversión, regates*), pase (precisión, pases, filtrados*, pérdidas*) y defensa (entradas, % de entradas, intercepciones*, recuperaciones*) en cada grupo.',
      'Los datos se eligen en un menú "Dato", ordenado por tema, que también cabe en el celular.',
    ],
  },
  {
    version: '0.25.1',
    formerly: '2.22',
    date: '2026-11-18',
    title: '"Posición" en vez de "rol"',
    changes: [
      'La pestaña "Por rol" pasa a llamarse "Por posición", y los criterios dicen "frente a su posición": se compara con la posición general que da EA (delantero, medio, defensa o arquero), que no distingue, por ejemplo, un extremo de un delantero centro. Ningún número cambia.',
    ],
  },
  {
    version: '0.25.0',
    formerly: '2.21',
    date: '2026-11-18',
    title: 'Mejor jugador: calificación según humanos y promedios más justos',
    changes: [
      'La calificación de EA sube cuando juegan menos humanos (con 2 es casi un punto más alta que con 3). Ahora se ajusta según cuántos humanos jugaron, igual que los demás datos.',
      'Cada uno se compara solo con los jugadores que tienen al menos el 15 % de los partidos del club y 5 partidos. Un jugador ocasional ya no cambia el promedio de su posición.',
    ],
  },
  {
    version: '0.24.0',
    formerly: '2.20',
    date: '2026-11-18',
    title: 'Mejor jugador: impacto con empates',
    changes: ['Impacto en el equipo compara puntos (victoria 3, empate 1, derrota 0) con y sin cada jugador, en vez de solo victorias: un empate ya no cuenta como una derrota.'],
  },
  {
    version: '0.23.0',
    formerly: '2.19',
    date: '2026-11-18',
    title: 'Mejor jugador: MVP según humanos en cancha',
    changes: ['Cada MVP vale según cuántos humanos jugaron: con 3 vale 1,5 veces lo que con 2, porque con menos humanos es más fácil ganarlo.'],
  },
  {
    version: '0.22.0',
    formerly: '2.18',
    date: '2026-11-17',
    title: 'Mejor jugador: dificultad en todo, cancha y abandonos',
    changes: [
      'La división, el rival y el nivel del jugador ahora cuentan también en MVP, juego limpio y regularidad; en impacto, la división y el rival.',
      'Regularidad: solo cuentan los partidos por debajo de la media del jugador. Un partido excepcional ya no le resta.',
      'Jugadores en cancha: con menos humanos cada uno toca más el balón, así que sus datos por 90 minutos se ajustan según cuántos humanos jugaron.',
      'Un partido abandonado cuenta según los minutos que duró. Los datos se siguen mostrando tal cual.',
    ],
  },
  {
    version: '0.21.0',
    formerly: '2.17',
    date: '2026-11-17',
    title: 'Mejor jugador: impacto y amistosos',
    changes: [
      'Impacto en el equipo se corrige según los partidos sin el jugador, que es lo que lo vuelve poco confiable. Con menos de 5 partidos sin él, queda en el promedio: ni premia ni castiga.',
      'En el mejor jugador, cada amistoso vale la mitad que un partido de liga o de play-off. Los datos y las demás pestañas no cambian.',
    ],
  },
  {
    version: '0.20.0',
    formerly: '2.16',
    date: '2026-11-17',
    title: 'Mejor jugador: más justo con el rol y los pesos',
    changes: [
      'Cada uno se compara con los demás jugadores de su posición, ya no consigo mismo. Si nadie más jugó esa posición, esos minutos no cuentan; si los demás jugaron pocos partidos ahí, la comparación cuenta menos.',
      'Ataque y defensa (30 % entre los dos) se reparten según el arquetipo: ofensivo 20 % / 10 %, equilibrado 15 / 15, defensivo 10 / 20.',
      'Cada criterio mueve el puntaje según su peso: antes el MVP (10 %) movía más que la calificación (25 %) porque varía mucho más entre jugadores.',
    ],
  },
  {
    version: '0.19.0',
    formerly: '2.15',
    date: '2026-11-16',
    title: 'Mejor jugador: ubicación y más datos',
    changes: [
      'Nuevo criterio "Ubicación*" (5 %): el % de veces que el jugador estuvo en posición, según los avisos del juego. Se mide por su cuenta, sin compararlo con el rol. Calificación pasa de 30 % a 25 %.',
      'Ataque suma conducciones* y faltas recibidas*; defensa, el % de entradas limpias*; pase, pases al primer toque* y pases a fuera de juego* (menos es mejor).',
    ],
  },
  {
    version: '0.18.0',
    formerly: '2.14',
    date: '2026-11-16',
    title: 'Media por arquetipo y arqueros',
    changes: [
      'Cada arquetipo tiene su propia media: desde hoy se guarda la media de cada jugador en cada partido (la del arquetipo con que jugó). "Media (EA)" muestra una por arquetipo cuando hay datos, y el mejor jugador la usa para el factor de nivel.',
      'Mejor jugador: los minutos de arquero se miden con una defensa de arquero (atajadas, goles recibidos, vallas invictas) y no cuentan en el ataque; quien juega de arquero y de campo combina las dos.',
      'Las gráficas que no tienen qué mostrar (por ejemplo, en Comparar cuando todos los partidos caen en un solo grupo) ahora explican por qué, en vez de quedar en blanco.',
      'Mejor jugador: al pasar el cursor por los títulos de la tabla de criterios (Índice, Con corrección, Nota, Peso, Aporta) se explica qué significa cada columna. En el celular, lo mismo está en "¿Qué significa cada columna y cada criterio?", debajo de la tabla.',
    ],
  },
  {
    version: '0.17.0',
    formerly: '2.13',
    date: '2026-11-16',
    title: 'Mejor jugador: nivel de cada jugador',
    changes: [
      'La misma actuación tiene más mérito con una media del Pro más baja: cada partido se ajusta por la media que el jugador tenía ese día frente a la del equipo (entre −10 % y +10 %).',
      'Al usar la media de cada día, los buenos partidos jugados con nivel bajo no pierden mérito cuando el jugador sube.',
    ],
  },
  {
    version: '0.16.0',
    formerly: '2.12',
    date: '2026-11-16',
    title: 'Mejor jugador: dificultad, juego limpio y más datos',
    changes: [
      'Cada partido vale según su dificultad: más en divisiones altas (+5 % por división sobre la 5ª) y contra rivales de más nivel (hasta ±15 %).',
      'Ataque, defensa y pase usan muchos más datos: regates, rival superado, segundas asistencias, intercepciones, recuperaciones, duelos aéreos, pases filtrados, pérdidas y más. Al tocar un jugador se ve cada uno.',
      'Nuevo criterio "Juego limpio" (5 %): menos rojas, amarillas, faltas y penales cometidos = más puntos. Reemplaza a "Ante rivales fuertes", que ahora cubre el ajuste por dificultad.',
    ],
  },
  {
    version: '0.15.0',
    formerly: '2.11',
    date: '2026-11-16',
    title: 'Gráficas a elección, app instalable y celular',
    changes: [
      'Cada gráfica tiene su botón "Ocultar gráfica" / "Mostrar gráfica", y en "Vista" se pueden apagar todas. Se recuerda en este navegador.',
      'Se puede instalar como app en el celular o en la computadora (en Chrome: menú ⋮ → "Instalar app" o "Agregar a la pantalla principal").',
      'Celular: las tarjetas del ranking ya no se salen de la pantalla; en Partidos se ven fecha, rival, marcador y resultado sin desplazar; los mensajes de "sin datos" se leen completos.',
      'Por rol, "Por arquetipo": si nadie comparte arquetipo con otro jugador, se explica por qué todos dan 100 en vez de mostrar una gráfica vacía.',
      'La barra de "Datos" ya no tapa las pestañas al desplazar.',
    ],
  },
  {
    version: '0.14.0',
    formerly: '2.10',
    date: '2026-11-16',
    title: 'Mejor jugador (experimental) y versión beta',
    changes: [
      'Pestaña nueva "Mejor jugador" (experimental): un puntaje de 0 a 100 con 8 criterios y pesos fijos, comparando a cada uno con el promedio de su rol. Toca un jugador para ver cuánto aporta cada criterio; "¿Cómo se calcula?" explica la fórmula.',
      'Para entrar al ranking del mejor jugador hay que jugar al menos el 30 % de los partidos del club.',
      'El dashboard se marca como beta: las pestañas, gráficas y cálculos todavía cambian. Los datos de EA no: se guardan completos y tal cual.',
    ],
  },
  {
    version: '0.13.0',
    formerly: '2.9',
    date: '2026-11-16',
    title: 'Gráficas nuevas',
    changes: [
      'Ranking: "Dos datos a la vez" (eliges qué va en cada eje), "Mapa de calor" (en qué destaca cada uno) y "Carrera por el mejor" (calificación acumulada partido a partido). Se quitó la gráfica de barras, que repetía la tabla.',
      'Por rol: cada índice como un punto alrededor del 100.',
      'Comparar: una línea por jugador entre los grupos (por ejemplo, rival fuerte y débil).',
      'Duplas: matriz con el % de victorias de cada pareja.',
      'Partidos: nivel del rival contra la diferencia de goles, con la tendencia.',
      'Detalle del jugador: "Su lugar en el equipo", dato por dato.',
      'Cada jugador tiene siempre el mismo color en todas las gráficas, con su nombre al lado.',
    ],
  },
  {
    version: '0.12.0',
    formerly: '2.8',
    date: '2026-11-16',
    title: 'Temporadas, escudo y más datos',
    changes: [
      'Juego y temporada por separado: la cabecera dice "FC 27 · Temporada 2", con el número de temporada del juego. En "Fechas" se puede elegir una temporada; la nueva se detecta sola cuando EA reinicia la temporada.',
      'La ficha de División ya no repite el número: lo muestra el escudo, y "Mejor" aparece solo si es distinta de la actual.',
      'Escudo real del club y escudos de cada división (los del juego), en la cabecera, en Partidos y en el detalle del jugador.',
      'Correcciones: ya no aparece "null" debajo de la gráfica del ranking, y el menú "+ Añadir dato" se ve completo.',
      '"+ Añadir dato" suma más de 30 datos: pases cortos, medios y largos; al primer toque; tiros dentro y fuera del área; goles con la pierna mala; regates superando al rival; barridas; balones quitados; tipos de atajada del portero, y más.',
    ],
  },
  {
    version: '0.11.0',
    formerly: '2.7',
    date: '2026-11-16',
    title: 'Datos a elección, duplas y más gráficas',
    changes: [
      'Ranking: botones "Datos" para ver totales, proporciones (por 90 min, %), oficiales y experimentales; y "+ Añadir dato" para sumar a la tabla datos menos importantes (se quitan con la ×).',
      'Ranking: cada jugador muestra todas las posiciones que jugó, con el % de sus minutos en cada una.',
      'Ranking: gráfica del dato por el que se ordena la tabla.',
      'Cara a cara: se puede comparar a un jugador con el promedio del equipo.',
      'Duplas: una sola pestaña con el equipo con y sin cada jugador (con gráfica) y, para el jugador elegido, cómo le va al equipo con él junto a cada compañero y sin él.',
      'Club: resultados por semana y goles a favor y en contra de cada partido.',
      'Los datos que se empezaron a guardar más tarde llevan la etiqueta "Parcial"; si faltan en más de la mitad de los partidos, no se muestran.',
      'Textos más simples: los datos experimentales ya no mencionan los códigos internos de EA. "Penales" pasa a "Penales cometidos".',
      'Se guarda todo lo que da EA (también la división de cada rival, la carrera de cada miembro y los logros de play-off). En "Cómo leer esto" se explica qué se guarda aunque no se muestre.',
    ],
  },
  {
    version: '0.10.1',
    formerly: '2.6',
    date: '2026-11-15',
    title: 'División como en el juego',
    changes: [
      'La división se muestra como en el juego: EA la envía con un número más (la 4ª del juego llega como 5).',
      'Al pasar el cursor se ve cómo la envía EA. Por encima de la 1ª está la División Élite.',
    ],
  },
  {
    version: '0.10.0',
    formerly: '2.5',
    date: '2026-11-15',
    title: 'Datos tal cual EA',
    changes: [
      'La calificación media y el % MVP vuelven a ser exactamente los de EA (sin ajustes por minutos).',
      'Los partidos abandonados vuelven a contar por defecto, con su marcador tal cual EA y la etiqueta "Abandonado".',
      'Etiquetas "↑ Entró 45\'" y "↓ Salió 19\'" para quien entra desde la banca o sale antes, en Partidos y en el detalle de cada jugador.',
    ],
  },
  {
    version: '0.9.0',
    formerly: '2.4',
    date: '2026-11-15',
    title: 'Banca, abandonos e IA',
    changes: [
      'La calificación media y el % MVP pesan cada partido según los minutos jugados.',
      'Los partidos abandonados ya no cuentan por defecto (su marcador lo asigna EA); se pueden incluir en "Vista".',
      'Partidos: se marca quién jugó parcial, los goles de la IA y los resultados por abandono.',
      'Detalle del jugador: minutos de cada partido.',
      'Club: goles de jugadores contra goles de la IA.',
    ],
  },
  {
    version: '0.8.1',
    formerly: '2.3',
    date: '2026-11-15',
    title: 'Comparaciones más finas',
    changes: [
      'Cara a cara: solo hay empate si los dos valores son iguales; una diferencia como 6,90 contra 6,70 ya marca ganador.',
      'Los datos experimentales (*) aparecen junto a los demás de su tema (ataque, pase, defensa, disciplina), con fondo teñido, en Cara a cara y en el ranking.',
    ],
  },
  {
    version: '0.8.0',
    formerly: '2.2',
    date: '2026-11-15',
    title: 'Más gráficas del jugador',
    changes: [
      'Rendimiento: calificación de cada partido según el nivel del rival, con la tendencia.',
      'Rendimiento: regularidad, cuántos partidos jugó con cada calificación.',
      'Contexto: dónde juega, el reparto de sus minutos por posición y su calificación en cada una.',
      'Contexto: calendario de los días que jugó, coloreados según su calificación.',
    ],
  },
  {
    version: '0.7.0',
    formerly: '2.1',
    date: '2026-11-15',
    title: 'Fotos de los jugadores',
    changes: [
      'Cada jugador puede tener foto: en su detalle, "Poner foto" o "Cambiar foto". Cualquiera puede cambiarla o quitarla.',
      'La foto se achica sola antes de subirla; si se quita, vuelven las iniciales.',
      'Secciones ordenadas por importancia: en Cara a cara y en el detalle del jugador, primero el rendimiento.',
    ],
  },
  {
    version: '0.6.0',
    formerly: '2.0',
    date: '2026-11-15',
    title: 'Rediseño',
    changes: [
      'Colores nuevos: grafito y azul eléctrico.',
      'En el celular, el ranking se ve como tarjetas, con un selector para ordenar.',
      'Filtros en una sola franja: tipos de partido, "Fechas" y "Vista".',
      'Cabecera con la forma reciente (últimos 5 resultados) y la racha actual.',
      'Mini tendencia de las últimas calificaciones junto a la calificación de cada jugador.',
      'El detalle del jugador se divide en pestañas: Resumen, Rendimiento, Contexto y Partidos.',
      'Goleadores y MVP de cada partido en la pestaña Partidos.',
      'Evolución semanal de la calificación, del equipo (Club) y de cada jugador (Rendimiento).',
      'Aviso cuando hay pocos partidos, y jugadores con menos de 3 partidos atenuados.',
      'Se quitaron datos repetidos entre la cabecera, la pestaña Club y el detalle del jugador.',
    ],
  },
  {
    version: '0.5.0',
    formerly: '1.4',
    date: '2026-11-15',
    title: 'Nuevo club y nivel de entrada',
    changes: ['Se sigue al club del equipo y se borró el club de prueba.', 'Detalle del jugador: media al entrar y actual, división en que entró, nivel de los rivales y rendimiento por división.'],
  },
  {
    version: '0.4.0',
    formerly: '1.3',
    date: '2026-11-11',
    title: 'Cara a cara',
    changes: [
      'Pestaña Cara a cara: compara a dos jugadores con barras, dato por dato.',
      'Los arquetipos muestran su nombre (Maestro, Boss, Target Man…).',
      'El podio y el puesto siempre premian al mejor de cada dato, con empates justos.',
    ],
  },
  {
    version: '0.3.0',
    formerly: '1.2',
    date: '2026-11-11',
    title: 'Posición, división y química',
    changes: ['Posición recomendada en el detalle de cada jugador.', 'Comparar por división y división de cada partido.', 'Tabla "Con y sin": cómo rinde cada uno con y sin cada compañero.'],
  },
  {
    version: '0.2.0',
    formerly: '1.1',
    date: '2026-11-11',
    title: 'Comparaciones justas',
    changes: ['Pestaña Por rol: cada jugador comparado con el promedio de su posición.', 'Pestañas Comparar y Duplas, guía "Cómo leer esto" y vista para el celular.'],
  },
  {
    version: '0.1.0',
    formerly: '1.0',
    date: '2026-11-11',
    title: 'Primera versión',
    changes: ['Ranking, partidos y datos del club, capturados automáticamente desde EA.'],
  },
];
