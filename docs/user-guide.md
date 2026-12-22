# Manual de usuario: Stats del club

Dashboard: **https://pinedas.github.io/proclubs-stats/**

Muestra las estadísticas de nuestro club de Clubes (Pro Clubs) de EA SPORTS FC, capturadas solas desde la web de EA. Nadie carga datos a mano y nadie necesita cuenta: solo se consulta.

## 0. Versión beta

El dashboard está en **beta**: las pestañas, gráficas y cálculos todavía cambian y pueden moverse o desaparecer. Los **datos de EA no son beta**: se guardan completos y tal cual.

Deja de ser beta cuando se cumplan tres condiciones:
- la detección de temporadas funciona en un cambio de temporada real;
- hay al menos 50 partidos capturados;
- pasan dos semanas sin cambios de estructura (pestañas o fórmula).

## 0b. Instalar como app y ocultar gráficas

- **Instalar:** en Chrome (celular o computadora), menú ⋮ → "Instalar app" o "Agregar a la pantalla principal". Se abre como una app aparte, siempre con la última versión. Necesita conexión.
- **Gráficas.** Las que comparten tarjeta con una tabla tienen un botón «Ocultar gráfica» / «Mostrar gráfica». En «Filtros» → «Gráficas» se apagan todas a la vez. El navegador recuerda estos ajustes.

## 1. De dónde salen los datos

- Cada 5 minutos un proceso automático consulta la web pública de Clubes de EA y guarda los partidos nuevos.
- Con la página abierta no hace falta recargarla: cada minuto revisa si llegaron partidos y actualiza los datos sola, sin cambiar el club, la pestaña ni los filtros. Si hay una ventana abierta (la guía, Novedades), muestra "Hay partidos nuevos · Actualizar" y espera a que lo toques. Con la pestaña en segundo plano no consulta; revisa al volver. La campana de la cabecera también avisa si se confirma una temporada nueva o si se registra el primer partido de play-off de esa temporada. Puedes cerrar el aviso y seguir usando el tablero.
- EA solo deja ver los **últimos 10 partidos** de cada tipo. Por eso se captura seguido: un partido que sale de esa ventana sin guardarse se pierde.
- Se guardan liga, play-off y amistosos.
- Los números se muestran **tal cual los da EA**. Los casos especiales se marcan con etiquetas, sin cambiar ningún número:

  | Etiqueta | Qué significa |
  |---|---|
  | **Abandonado** | EA registró una victoria por abandono o nadie del club jugó al menos el 90 % del tiempo. No se sabe el motivo. El marcador es el que asignó EA (por ejemplo, 0-3). |
  | **↑ Entró 45'** | El jugador entró desde la banca en ese minuto. |
  | **↓ Salió 19'** | El jugador salió antes de tiempo. |
  | **IA** | Goles de los jugadores que maneja la IA de nuestro equipo. |
  | **Parcial** | El dato existe solo en algunos partidos. Si falta en más de la mitad, no se muestra. |
  | **\*** (fondo teñido) | Dato **experimental**: EA no lo documenta y es una aproximación. |

## 2. Cabecera

La cabecera queda fija al desplazarte. Tiene el club, la vista actual y tres botones: Filtros, Buscar y Avisos.

- **Club (escudo o nombre):** abre «Tus clubes». Si sigues varios, toca el que quieras ver. El actual lleva un ✓. La cabecera indica el juego, la temporada y cuántos partidos guardados coinciden con los filtros. En el celular, el panel también tiene la guía y Novedades, y un punto en el escudo indica que hay novedades sin leer.
- **División y forma reciente:** en ventanas de más de 1100 px se ven junto al nombre del club, con el resultado más reciente a la derecha. Hasta 1100 px, la división y la racha están en el panel. Reflejan el estado actual del club.
- **Filtros:** el número indica cuántos filtros están activos. Ver la sección 3.
- **Buscar:** escribe parte del nombre de una vista, una sección o un jugador y elige con las flechas y Enter. En el computador también se abre con Ctrl + K (⌘ + K en Mac).
- **Avisos (campana):** la última actualización, los posibles datos sin guardar y los avisos de temporada. El número cuenta los que no has marcado como leídos en ese navegador. Un aviso vuelve a contar si cambia. La comparación con EA aparece como texto secundario y cuenta registros por jugador. Un posible faltante requiere revisar el detalle.

En el panel del club:

- **Temporada en curso:** partidos de liga según EA, ganados, empates y perdidos, goles y fecha estimada de cierre cuando está disponible.
- **Nivel del club:** valor más reciente y cambio en siete días. Si falta el registro de ese día, se indica desde qué fecha se compara.
- **Últimos partidos:** tres marcadores sin filtros, con el club primero y fechas de Colombia. V indica victoria, E empate y D derrota. «Ver todos» abre Partidos.
- **Captura automática (en Avisos):** hace cuánto fue la última. Se pone amarilla o roja si se atrasa, y entonces cuenta como aviso.
- **Cómo leer esto** (al pie del menú lateral en el computador): la guía dentro del dashboard. **Novedades:** qué cambió en cada versión. Un punto junto a la versión señala cambios sin leer en ese navegador. La tarjeta de la esquina inferior aparece cuando hay novedades pendientes, incluso si abres el tablero después de la publicación. Puedes ver los cambios o cerrar la tarjeta y consultar las notas después desde Novedades. «Recargar» solo aparece si tienes abierta una versión anterior. Las versiones empiezan con 0 mientras el dashboard está en beta; el segundo número sube con cada función nueva o cambio de la fórmula, y el tercero con cada arreglo.

## 3. Filtros

Se abren con el botón **Filtros** de la cabecera y se aplican al cambiarlos, en todas las vistas. La posición y el arquetipo solo se aplican a Ranking. Abajo del panel se resumen los activos. **Restablecer filtros** vuelve a todos los partidos.

- **Liga, Play-off, Amistoso:** qué tipos de partido cuentan. En los amistosos el rival puede ser más débil.
- **Fechas:** una **temporada** (o todas las del juego), o un rango desde y hasta. Además, **"Últimos"**: solo los últimos 5, 10, 20 o 30 partidos del club (de los tipos elegidos), y se puede combinar con una temporada o un rango. Se aplica a todas las pestañas; en Club, también a la gráfica del nivel del club. El panel del club siempre muestra el estado actual y los últimos partidos sin filtros.
  - Cada juego (FC 27) tiene varias temporadas de liga, que terminan con una semana de Play-offs.
  - Se numeran como el juego, según su calendario (la temporada 2 de FC 27 va del 22-oct al 3-dic-2026), porque EA no da el número en sus datos.
  - El sistema busca un reinicio de los contadores de temporada de EA. Para confirmarlo, busca partidos de liga del propio club que coincidan con el reinicio. También puede confirmarlo si la señal se mantiene en varias capturas y coincide con lo que muestran otros clubes.
- **Mínimos y qué mostrar:**
  - mínimo de partidos para aparecer;
  - excluir partidos abandonados;
  - mostrar u ocultar los datos experimentales en las tablas. Los puntajes y los análisis los siguen usando.

  El navegador recuerda qué mostrar. Los filtros de partidos quedan en la dirección de la página: se conservan al recargar y quien abra el enlace ve lo mismo. «Últimos» se cuenta desde el día en que se abre.

## 4. Áreas y vistas

El dashboard tiene cinco áreas. En el celular están en la barra de abajo y en el computador, en el menú de la izquierda. En ventanas anchas el menú muestra iconos y nombres. En las más angostas muestra solo iconos y se abre encima del contenido al pasar el cursor, con el teclado o con **☰**.

| Área | Vistas |
| --- | --- |
| **Jugadores** | Ranking, Cara a cara y Comparar |
| **Mejor jugador\*** | Ranking y Cómo se calcula |
| **Equipo** | Alineación\*, Posiciones y Compañeros |
| **Partidos** | Historial y Rivales repetidos |
| **Club** | Temporada, Evolución y Hallazgos\* |

Las vistas de cada área están arriba, subrayadas. Los botones de debajo cambian de sección. Los filtros se conservan. Al volver a un área se abre la última vista que usaste, y al tocar el área abierta vuelves a su primera vista. La dirección de la página recuerda la vista: puedes copiarla para compartirla. No guarda los filtros ni la sección.

En **Ranking** alterna entre Tabla, Dispersión y Mapa de calor. En **Alineación**, toca a un jugador en la cancha para ver los motivos de su puesto o elige **Ver todos**. Los índices están en **Posiciones → Rendimiento**. En **Compañeros** elige Impacto individual, Parejas o Grupos. En **Hallazgos** elige Resultados, Rivales, Tiros recibidos o Contexto. En el perfil de un jugador, **Partidos** muestra primero los últimos 20. Usa **Ver 20 más** o **Ver todos** para ampliar la lista.

### Ranking

- **Podio:** los 3 mejores en el dato por el que esté ordenada la tabla. Solo suben quienes tienen 3 o más partidos.
- **Tabla:** toca un encabezado para ordenar (en el celular, usa el menú **⇅**) y un jugador para ver su detalle.
  - El puesto (#) siempre sigue al **mejor** de ese dato, aunque ordenes al revés. En datos donde menos es mejor (pérdidas, faltas, tarjetas), el primero es quien tiene menos.
- **Radar de rendimiento:** abre el Resumen del jugador. Muestra su calificación, precisión de pase y porcentaje de victorias, además de sus tiros, entradas ganadas, asistencias y goles por 90 minutos. En estos últimos cuatro ejes, el borde indica el valor más alto del club con los filtros actuales. En los demás, indica una calificación de 10 o un 100 %. Abre **Ver valores** para consultar las cifras de los siete ejes. Pases muestra la precisión y Creatividad muestra las asistencias. Un guion indica que falta el dato.
- **Posiciones:** todas las que jugó cada uno, con el % de sus minutos en cada una, aunque haya sido un solo partido o pocos minutos. En el celular la tarjeta muestra las dos principales y un "+N" con las demás; todas se ven en el detalle del jugador.
- **Media (EA):** la media del Pro con cada arquetipo que usó (la última después de su último partido con él). Si un arquetipo no tiene media registrada, sale solo su nombre.
- **Arquetipos:** con su nombre oficial en español, el mismo del juego (Mago, Rematador, Chispa, Maestro, Jefe…). Creador se confirmó en el juego el 14 de diciembre de 2026. Reciclador quedó confirmado por descarte. Al pasar el cursor se ve el nombre en inglés y cómo se confirmó. Un «?» indica que queda por identificar.
- **Datos:** el menú reúne los tipos de dato y los que puedes añadir. Los botones de arriba muestran u ocultan cada tipo:
  - **Totales:** goles, asistencias, entradas…
  - **Tasas y promedios:** por 90 minutos, por partido y porcentajes. No favorecen a quien jugó más.
  - **Oficiales:** los que publica EA.
  - **Experimentales\***.
- **Añadir un dato:** en el mismo menú, búscalo por su nombre o abre un tema. Suma a la tabla datos menos importantes (tiros, pases completados, pases intentados, vallas invictas, forma, presencia, penales cometidos, "Elige un pase peor*"…). En el celular, lo añadido también sale en cada tarjeta. Se quitan en **Añadidos** o con la **×** de su columna. La **i** explica cada dato.
  - **Elige un pase peor\*:** avisos del juego de que, después de un pase, había un compañero en mejor posición. "Elige un pase peor %\*" son esos avisos por cada 100 pases intentados. Son los mismos datos de la gráfica "Con el balón".
- **Gráficas:**
  - **Dispersión:** eliges el dato de cada eje. Las líneas punteadas son la mediana del equipo y el tamaño del punto es la cantidad de partidos.
  - **Mapa de calor:** cada dato coloreado según el puesto en el equipo (más intenso = mejor).
- Otras secciones también tienen gráficas:
  - **Posiciones:** puntos alrededor del 100.
  - **Comparar:** una línea por jugador entre los grupos.
  - **Compañeros:** matriz de % de victorias por pareja.
  - **Partidos:** diferencia de nivel con el rival contra la diferencia de goles.
  - **Detalle del jugador:** "Su lugar en el equipo", dato por dato.
- Cada jugador tiene siempre el mismo color en todas las gráficas, con su nombre al lado.
- En el celular, la tabla se ve como tarjetas con un selector "Ordenar por".

### Quién rota de posición o de arquetipo

En **Equipo → Posiciones → Rotación** puedes ver, por jugador, sus posiciones y sus arquetipos (del más usado al menos usado), cuántos partidos jugó fuera de su posición principal (la de más minutos), en cuántos de esos un compañero ocupaba la suya y su calificación en cada caso. **Otro arquetipo en su posición principal** cuenta solo los partidos en esa posición con un arquetipo distinto del habitual allí. Los partidos en otras posiciones se cuentan en **Fuera de su posición**. En **Arquetipos**, el habitual en la posición principal se ve en negrita. «(fuera)» marca los que solo usó en otras posiciones. El cambio de posición se muestra como información. El cambio de arquetipo dentro de la posición principal puede ajustar el puntaje de Mejor jugador.

Debajo, **"Qué cambia al rotar"**: lo que cambia dato por dato al jugar fuera de la posición principal (por ejemplo, menos goles, asistencias y tiros, pero más regates y conducciones), con su margen de error. "Mejora" o "Empeora" = efecto claro; "Parece que mejora / empeora" = va en esa dirección, pero faltan partidos para confirmarlo; "Sin efecto claro" = todavía no se sabe. **Se calcula en vivo** con los partidos del club y los filtros de arriba, para **todo el equipo** (cada uno comparado consigo mismo) o para **un jugador** (botones arriba de la tabla), y para **"Cambiar de posición"** o **"Cambiar de arquetipo"** (en su posición principal). Hacen falta al menos 5 partidos fuera de lo habitual para el equipo y 3 para un jugador.

### Mejor jugador (experimental)

Cada fila muestra las posiciones, la distancia en puntos al primero, el cambio del acumulado desde hace cinco partidos del club si ya clasificaba y la frecuencia del puesto en las pruebas. Abre la ficha para ver qué criterios aportan más o menos que una nota de 50 con los pesos efectivos. El detalle por posición y arquetipo muestra los registros sin ajustes.

**N posibles partidos sin guardar** indica que EA contó más partidos de ese jugador en el club de los que están guardados. Es el total del club, sin los filtros. Esos partidos no cuentan en el puntaje porque no hay datos por jugador de cada uno. En la ficha, el enlace abre los posibles partidos sin guardar.

**Comparar jugadores por criterio** resta los aportes del segundo jugador a los del primero. Un criterio sin peso aporta cero. Encima de la tabla se indican los partidos equivalentes y el peso efectivo de Impacto para cada jugador. **Todas** muestra los puntos de la clasificación general. Al elegir un puesto, se recalculan los aportes en esa posición para todos los jugadores que alcanzan el mínimo del período en ese puesto. Los dos elegidos pueden haber jugado partidos distintos. Solo aparecen posiciones que ambos han jugado. Si alguno no llega al mínimo, el botón queda deshabilitado y se indican sus partidos y el mínimo. Si cambias de pareja y el puesto deja de estar disponible, vuelve a **Todas**. Jugar en otro puesto no cuenta como ausencia para Impacto. El filtro solo afecta a esta tabla.

**Evolución del puntaje** permite elegir jugadores y ver los últimos 15 o 30 partidos o todos. Cada punto usa el historial filtrado hasta ese partido. Los huecos corresponden a jugadores que todavía no alcanzaban el mínimo.

- **Puntaje de 0 a 100** con 9 criterios. Impacto aumenta según la muestra comparable. También varían ataque y defensa, que suman 30 y se reparten según la familia del arquetipo (ofensivo 20/10, equilibrado 15/15, defensivo 10/20). Con Impacto completo los pesos base suman 100. Cada peso representa su proporción sobre ese total. El desglose de cada jugador muestra los porcentajes efectivos después del reparto por arquetipo y de redistribuir los criterios sin dato.

  | Criterio | Peso base | % base |
  |---|---|---|
  | Calificación frente a su posición | 25 | 25 % |
  | Ataque frente a su posición | 15 | 15 % |
  | Defensa frente a su posición | 15 | 15 % |
  | Pase frente a su posición | 10 | 10 % |
  | Cuida el balón* | 15 | 15 % |
  | Impacto en el equipo | 0–5 | Hasta 5 % |
  | MVP | 5 | 5 % |
  | Juego limpio | 5 | 5 % |
  | Ubicación* | 5 | 5 % |

  **Cuida el balón\*** (desde el 29/11/2026): pérdidas por cada vez que tiene el balón (pases completados + conducciones) frente a los demás de su posición. Castiga perderla, no conducir: quien conduce mucho sin perderla no pierde nada. Desde el 02/12/2026 vale 15 (antes 10): un tercio es **"Amarra y la pierde\*"**, las veces que pierde el balón por quedarse con él (código 212 de EA, **⚠ sin confirmar**: con nuestros partidos encaja, pero falta compararlo con el juego).

  **Rotación de posición y arquetipo.** La posición principal es la de más minutos con los filtros actuales. Cambiar de posición deja de compensarse en ataque y calificación. Si se usa otro arquetipo en la posición principal, la calificación aún puede ajustarse según la caída observada en el equipo.

  **El pase de sus compañeros.** Para el puntaje de Calificación se usa la proporción de pases completados por los demás compañeros humanos que jugaron en ese partido. El ajuste funciona en los dos sentidos y no distingue si los pases iban a él. Se activa por posición con al menos 30 actuaciones válidas en 20 partidos y dos personas con 8 actuaciones válidas cada una. Solo cuentan partidos completos, actuaciones de 45 minutos o más con calificación y compañeros con datos de pase que sumen al menos un intento. La calificación de EA sigue igual.

  **Con quién te comparas.** En ataque, defensa, pase, cuidado del balón y ubicación, la referencia de cada dato combina por mitades a tus compañeros habituales de esa posición en el encuentro y en el historial filtrado del club. Por ejemplo, si completan 16 pases por 90 minutos ese día y 20 en el historial, la referencia es 18. Si falta la comparación del encuentro se usa el historial. La calificación de EA conserva su referencia histórica. En cada dato en porcentaje, una actuación sin intentos queda fuera de ese cálculo. Por ejemplo, no tirar no suma minutos al cálculo de conversión ni aumenta la confianza en la referencia.

  **Cuando menos es mejor.** Para pérdidas por toque, «Amarra y la pierde», avisos fuera de posición, pases a fuera de juego y goles recibidos del arquero, el índice inicial es 200 × referencia ÷ (referencia + valor propio). Dos ceros dan 100. Se aplican los límites y las correcciones por cantidad de datos. Todo el historial se vuelve a calcular con estas reglas.

  La **regularidad** se quitó el 25/11/2026: en la revisión de ese día, las diferencias entre jugadores eran ruido y premiaba a quien tenía calificaciones bajas pero estables.

- **¿Qué tan seguro es el orden?** Se recalcula el ranking 100 veces. Cada partido tiene un 80 % de probabilidad de entrar en cada repetición, con la misma selección al recargar. Dos puestos consecutivos tienen **empate técnico** si se invierten o igualan en al menos el 25 % de las repeticiones donde ambos cumplen el mínimo. El título se otorga si el primero por puntaje lidera al menos el 75 % de las repeticiones y queda sin empate técnico en cabeza. Cada empate técnico se marca en la clasificación: los jugadores aparecen agrupados y sin medalla, y su porcentaje se refiere al primer puesto en disputa. Las repeticiones donde alguien no alcanza el mínimo se indican por separado.
- **Cómo ha cambiado su puntaje:** al tocar un jugador, arriba del desglose sale una gráfica con su puntaje día a día. Cada punto es el puntaje con todos los partidos jugados hasta ese día (con los filtros elegidos), así que el último es el de hoy. Al pasar el cursor se ve su puesto por puntaje y cuántos partidos tenía. El puntaje también se mueve por cómo juegan los demás, porque cada criterio lo compara con ellos. Los días en que aún no tenía el mínimo de partidos no aparecen.

- **Ubicación\*:** cuánto sale de su posición (avisos del juego de "fuera de posición"), frente a los demás en su misma posición: quien sale menos que lo normal sube y quien sale más baja. Así los delanteros, que salen algo más por naturaleza, no quedan abajo. (Hasta la 0.65.0 era el % tal cual.)

- **Dificultad:** en calificación, ataque, defensa y pase, cada partido vale más si el rival era superior a nosotros en ese momento. Se usa el nivel del rival menos el nuestro en ese partido, así que ganarle al mismo rival vale más cuando nuestro nivel era menor. El ajuste va de −15 % a +15 % y el promedio de los demás se ajusta igual. Está en evaluación.
- **Ataque, defensa y pase combinan varios datos:** G+A, conversión, regates*, tiros, conducciones*, faltas recibidas*, tiros desde el área %*; entradas, intercepciones*, recuperaciones*, duelos aéreos*; precisión, pases filtrados*, primer toque*, pases a fuera de juego*, entre otros.
- **La media del Pro no cuenta** (desde el 30/11/2026). Antes, la misma actuación valía más con una media más baja. Se quitó porque la media también sube con consumibles (comprados con monedas que se ganan o se pagan) y jugando otros modos, se congela en el tope de la temporada y su efecto es difícil de separar del aprendizaje. El factor se sigue midiendo en Valores en evaluación.
- **Media por arquetipo:** cada arquetipo tiene su propia media, y EA da una sola. Desde el 16-nov-2026 se guarda la media de cada partido, justo después de jugarlo. Los partidos anteriores usan el registro de ese día, que es una aproximación.
- **Arqueros:** los minutos de arquero se miden con una defensa propia, frente a otros arqueros, y no cuentan en el ataque:

  | Dato | Peso |
  |---|---|
  | % de atajadas | 50 % |
  | Goles recibidos por 90 (menos es mejor) | 20 % |
  | Atajadas por 90 | 15 % |
  | Vallas invictas | 15 % |
- **Juego limpio:** puntos de sanción por 90 minutos (roja 3, amarilla* 1, penal cometido* 1, falta* 0,25) frente al promedio del equipo. Menos sanciones = más puntos.

- **Contra los demás:** cada uno se compara con los **demás** jugadores de su posición que tienen al menos el 15 % de los partidos del club y 5 partidos, nunca consigo mismo. Sin compañeros habituales en esa posición, los minutos con datos válidos aportan un índice neutral de 100 (nota 50) en los criterios aplicables. La confianza depende de los partidos y de la diversidad de compañeros. Para cada dato y posición, cada compañero suma sus partidos efectivos con ese dato divididos entre 10, con un máximo de 1 por persona. Por ejemplo, con 5 partidos completos y un amistoso de medio peso suma 0,55. La suma de esos aportes se divide entre esa misma suma más 1 para obtener el factor de diversidad. Tus propios minutos cuentan desde el primer partido.
- **Amistosos:** en esta fórmula, cada amistoso vale la mitad que un partido de liga o de play-off.
- **Partidos incompletos:** la marca reúne partidos con victoria por abandono registrada por EA y partidos en los que ningún jugador propio jugó al menos el 90 % del tiempo. Su peso depende de los minutos jugados. El motivo de la salida queda sin clasificar.
- **Jugadores en cancha:** la calificación y los datos por 90 minutos se ajustan según cuántos humanos jugaron, porque con menos humanos cada uno toca más el balón.
- **Dificultad:** MVP, juego limpio e impacto también tienen en cuenta la diferencia de nivel con el rival.
- **MVP y humanos en cancha:** el MVP se elige entre los humanos de los dos equipos, así que cada MVP vale según cuántos había en total: ganarlo entre 8 vale el doble que entre 4.
- **Impacto en el equipo** compara cómo le va al club con y sin el jugador desde su primera aparición en el filtro. En cada partido usa los puntos obtenidos menos los que el club suele sacar con esa diferencia de nivel: ganarle a un rival inferior suma poco y empatar contra uno muy superior suma más. Así no favorece a quien jugó contra rivales más fáciles. Solo compara equipos con el mismo número de humanos dentro de ventanas móviles de 20 partidos. Al elegir una posición, jugar en otra ocupa un lugar en la ventana y se excluye de ambos recuentos. En cada ventana y tamaño de equipo se toma el menor recuento ponderado con y sin el jugador. La suma se divide entre 20, incluidas las ventanas parciales de los extremos. Con 7,5 partidos equivalentes se usa la mitad del peso base y con 15 se usa todo. El peso sobrante se reparte. Es una asociación, no una medida causal.
- **Pesos reales:** la nota parte de 50 y se aleja según la diferencia entre el índice ajustado y 100, dividida por la dispersión del criterio entre los jugadores del ranking (mínimo 10 con la escala A). Desde 0.104.0, la distancia a 50 se multiplica por 1,5 para que se vean mejor las diferencias. «¿Cómo se calcula?» muestra el multiplicador vigente. Las notas se limitan a 0–100 y el historial usa la misma escala que el puntaje actual. Si los jugadores rinden parecido en un criterio, el mínimo hace que esa diferencia mueva menos la nota.
- **Pocos partidos:** con pocos partidos, el resultado se acerca al promedio.
- **Para entrar:** jugar al menos el 15 % de los partidos del club con los filtros elegidos y nunca menos de cinco. El porcentaje se redondea hacia arriba.
- **No cambia ningún dato de EA:** es un cálculo encima.

#### Valores en evaluación

El corte muestra la última tarea registrada para el club al publicar la versión y el siguiente umbral sin filtros. El estado de la tarea puede cambiar después. El gráfico de asociación con los puntos del equipo se consulta en **Hallazgos**.

Las **Mediciones en vivo** usan los partidos del club que coinciden con los filtros. Incluyen la comparación de los mínimos de dispersión de 5 y 10 (escala A), con el mismo multiplicador de notas, defensa, ataque, pase, jugadores en cancha, ubicación, tarjetas y media del Pro. Una alerta ⚠ señala evidencia que vale la pena revisar. La revisión periódica compara la 0.103.3, solo la escala ampliada, solo el ajuste por el pase de sus compañeros y los dos ajustes juntos sobre los mismos partidos.

La ficha de escalas se calcula al abrirla. Para comparar las dos mitades hacen falta 10 partidos en cada una y 4 jugadores que califiquen en ambas. Para comparar cómo cambia el puntaje entre días hacen falta dos pares de días con al menos un jugador en común. Si faltan datos, la ficha indica «Muestra insuficiente». Los puestos que cambian al filtrar sirven como pista. La ficha compara el orden por puntaje y el ranking comprueba por separado las condiciones para otorgar el título.

La **revisión periódica** cubre todos los temas de la lista cada 15 partidos nuevos de un club. En «Solo en la revisión periódica» están los temas que requieren análisis adicional. Con los partidos nuevos se vigilan el movimiento diario del puntaje, el orden de los primeros y cuántas notas de criterio llegan a 0 o 100.

### Alineación

**Alineación sugerida (experimental).** Elige la formación y quiénes juegan con los botones de nombres. La formación se recuerda por club. El menú señala con ⭐ las que mejor encajan con quienes juegan: las que quedan dentro del margen de error de la mejor y ubican a todos donde tienen suficientes partidos. Si muchas encajan parecido, no señala ninguna. Se recalculan con los filtros, los jugadores y los arquetipos que elijas, y tu formación no cambia sola. No predicen el resultado, porque EA no informa con qué formación se jugó cada partido. En la cancha, los datos ayudan a ubicar a cada humano y la IA cubre los puestos libres. Cuando se llenan los cupos de ataque, un delantero puede ocupar una mediapunta, un puesto de volante de banda o un interior que siga libre. Si un puesto libre le va mejor a un compañero, este puede moverse y cederle al delantero su plaza. Se respetan los puestos elegidos a mano. La ficha explica la reubicación con confianza baja. En el computador ves las fichas de todos. En el celular se abre una, y el menú **Motivos por jugador** indica quién tiene un aviso. Tu elección en ese menú se recuerda por club. Al tocar a un jugador se resalta su explicación: su calificación en esa posición frente a la de los demás, en qué destaca, qué mejorar y la confianza (alta, media o baja). Cómo le ha ido al equipo con él ahí está en «Todos los datos». Con el selector **Puesto** de su ficha puedes ubicar a cualquier jugador en otro puesto de la formación o volver a **Automático**. Los demás se reacomodan. Si dos puestos tienen un encaje parecido, un aviso junto al selector lo destaca. También avisa si el puesto elegido encaja peor. Si la elección dejaría a otro jugador sin puesto, se mantiene el reparto automático. La elección se aplica a esa formación durante la sesión. En **Arquetipo** puedes indicar cuál llevará cada jugador, usar el más frecuente en la línea del puesto con el filtro o simular sin arquetipo. La ficha del arquero ofrece los arquetipos de portería y las demás fichas ofrecen los de campo. La elección se recuerda durante la sesión al cambiar de formación. La estrella ⭐ marca el arquetipo más usado con el filtro y el círculo verde 🟢 los demás que ya jugó. El recuento abarca todas las líneas del historial dentro del grupo de campo o portería. En **Puesto**, el rombo azul 🔹 indica que hay historial en la línea registrada por EA. El puesto exacto se infiere. En Automático se usa el arquetipo confirmado más frecuente de esa línea, incluidos Creador y Reciclador. Sus puestos sugeridos ayudan a desempatar cuando el encaje es parecido. Si eliges uno de campo, el reparto y el menú **Puesto** se limitan a sus puestos compatibles. El menú muestra todos los puestos compatibles que existen en la formación, incluso si Automático deja al jugador sin puesto. Las opciones sin historial suficiente en la línea se muestran deshabilitadas. Elegir la banda a mano con escaso respaldo en centros y desborde se marca con confianza baja. Si **Automático** propone Mago para un pivote, el reparto busca un interior o una mediapunta libre de encaje parecido. La sugerencia combina la calificación de EA, los resultados del equipo y un perfil para cada tipo de puesto. EA da la línea y el dashboard infiere el puesto, con izquierda y derecha indistintas. En las formaciones de tres centrales, los puestos abiertos son carrileros*. Se evalúan con las actuaciones en defensa y se tienen en cuenta la cobertura, los centros y el desborde. Se valora el acierto junto con la cantidad. Por ejemplo, una entrada ganada cuenta menos como fortaleza cuando el acierto total es bajo. En esta alineación, las **pérdidas por oportunidad\*** se dividen por pases intentados más conducciones\*. Las pérdidas por toque\* de Mejor jugador y Con el balón usan los pases completados, así que el porcentaje puede variar. Se comparan jugadores de la misma línea. El asterisco identifica contadores y perfiles experimentales. Con poca referencia, la contribución del perfil se acerca a cero. Cuando los partidos del filtro respaldan un ajuste de peso, la ayuda lo indica. Si aparece una asociación contraria a lo esperado, se muestra un aviso de revisión.
- La posición (delantera, medio, defensa o portero) sale de su calificación frente a los demás que juegan ahí, con menos peso si tiene pocos partidos. En ese caso también cuenta su nivel en las otras posiciones de campo. Además se usan los puntos por partido del equipo con él en esa posición.
- El puesto dentro de la línea (extremo o 9; pivote o interior) sale de sus datos en cantidad por 90 min y en % de acierto. Con pocos intentos, el % se acerca al promedio.
- EA no da la formación, el puesto exacto ni el lado de la cancha: es una idea para probar, no una regla.
- **Cómo nos fue con esta alineación** busca partidos con los mismos humanos en las posiciones que ves en la cancha. Muestra partidos, victorias, empates, derrotas, goles a favor y en contra por partido, y los puntos por partido frente a lo esperado según la diferencia de nivel con el rival. Con menos de cinco partidos, también muestra hasta tres parejas, las que más jugaron juntas en esas posiciones (cinco veces o más), aunque hubiera otros compañeros. El resto está en Compañeros.

**Plan de equipo\* (experimental).** Actívalo con el interruptor de Alineación. Viene apagado y el navegador recuerda tu elección.

- **Altura de línea:** un punto de partida según la formación, con lo mejor, el cuidado y cuándo subirla o bajarla durante el partido. La línea punteada de la cancha es orientativa. **Por qué** muestra los datos del equipo como contexto: no mueven la altura.
- **Instalaciones:** elige el nivel de reputación del club y verás una combinación que cabe en su presupuesto. Prioriza los puestos que cubre la IA y los datos en los que ustedes están claramente por debajo de los rivales.
- Las instalaciones, sus costos y el presupuesto vienen de Pro Clubs HQ, no de EA, y casi todo está heredado de FC 26. Compáralos con el juego. Los nombres están en inglés porque no se han confirmado los oficiales en español.
- EA no informa la táctica ni las instalaciones de cada equipo, así que no se ha comprobado que el plan mejore los resultados.

### Posiciones

**Con balón (experimental).** Compara a delanteros y mediocampistas con los demás jugadores de su posición o arquetipo. El índice 100 equivale a la referencia. Puedes incluir compañeros y rivales, o solo compañeros. A lo ancho se muestran conducciones por pase completado. El tamaño de los puntos representa los toques aproximados por 90 min. En el eje vertical puedes elegir peligro por toque, creación por toque (pases filtrados completados y rivales superados), proporción de pases con aviso «debió pasar a otro» o pérdidas por toque.

Toca un punto para ver las tasas del jugador y de la referencia con sus recuentos de actuaciones. Desde esa ficha puedes abrir su perfil. En «Ver los números» están la tabla y los puntos del equipo en las actuaciones con tasas altas y bajas. Se usan partidos completos con 45 min o más del jugador, con al menos cinco actuaciones propias y cinco de referencia con datos para cada eje.

**Sin balón.** Compara jugadores de campo con los demás de su posición. A la derecha aumentan las entradas intentadas por 90 min. Arriba aumentan las intercepciones por 90 min*, el porcentaje de entradas ganadas o las recuperaciones* en la zona defensiva, media o de ataque, según lo que elijas. Las recuperaciones por zona dependen de la posición y de cuánto le toca defender a cada uno. En el detalle del jugador, **Rendimiento → Dónde recupera el balón\*** las muestra en una cancha por posición, desde 5 partidos completos de 45 min o más. El color y las barras usan la misma escala en todas sus posiciones, la línea de cada barra es el promedio de los demás en esa posición, compañeros y rivales, y el porcentaje es el reparto de sus recuperaciones. Con las gráficas apagadas, los mismos datos salen en texto. La referencia es 100. Puedes incluir a los rivales o usar solo compañeros. Toca un punto para ver las tasas, las actuaciones y, en la vista de acierto, cuántas entradas se intentaron. Se necesitan cinco actuaciones de 45 min o más con datos para cada eje, propias y de referencia. Para el acierto también se requieren diez intentos en cada grupo.

- Compara a cada jugador con el **promedio del club en su misma posición** (o arquetipo).
- **Posición** es la general que da EA: delantero, medio, defensa o arquero. EA no distingue, por ejemplo, un extremo de un delantero centro.
- **100 = promedio de la posición**; 120 = 20 % mejor. Así un defensa no queda abajo por marcar pocos goles.
- Si alguien jugó varias posiciones, cada una cuenta según sus minutos.
- "Valores reales por posición" muestra los números sin comparar.

### Cara a cara

- Dos jugadores, o un jugador contra el **promedio del equipo**, dato por dato, con barras enfrentadas. La barra fuerte es la de quien gana ese dato.
- Arriba, un marcador cuenta cuántos datos gana cada uno, incluidos los de grupos cerrados que puntúan. Usa los botones para saltar a un grupo y abrirlo.
- Solo se comparan tasas (por partido, por 90 min, %), nunca totales.
- Primero va el rendimiento y después los índices relativos a la posición.
- El enlace de la página sirve para compartir la comparación, con los filtros en uso. Si alguien no aparece con esos filtros, se avisa.

### Comparar

- **Humanos rivales:** agrupa los partidos según cuántos humanos tenía el rival, para ver cómo rinde cada uno contra equipos con más o menos humanos.

- **Dato:** un menú con los datos por tema: general (calificación, G+A/90, % de victorias, % MVP), ataque, pase y defensa. Todos son por partido, por 90 minutos o en %, para no favorecer a quien jugó más. En pérdidas, menos es mejor.

El mismo jugador en distintas situaciones:
- rival superior, parejo o inferior, según la diferencia entre su nivel y el nuestro en ese partido (parejo: hasta 75 puntos);
- liga o amistoso;
- cuántos jugadores del club estaban en cancha;
- división.

Fíjate en los partidos (PJ) de cada celda: 2 partidos no se comparan con 30.

### Compañeros

Antes se llamaba "Duplas". Reúne cómo le va al equipo con y sin cada jugador, la matriz de parejas y el detalle de cada jugador.

- **El equipo con y sin cada jugador:** % de victorias y goles en los partidos con él y sin él, con una gráfica de la diferencia. **Desde su debut** empieza en la primera aparición de cada jugador dentro de los filtros. **Todo el período** también incluye los partidos anteriores. La tabla y la gráfica usan los resultados observados. El grupo menor determina la muestra (0 sin contraste, 1–4 escasa, 5–14 limitada, 15 o más amplia). El aviso de ausencias compartidas cuenta desde que ambos aparecen, con al menos 5 ausencias conjuntas y un 80 % de coincidencia sobre las ausencias del jugador indicado. Solo considera compañeros con 5 o más partidos. Estas cifras no demuestran una causa.
- **Con él y sin él:** elige un jugador y ves cómo le va al equipo **con él**, junto a cada compañero, y **sin él**. También ves cuánto cambia la calificación de cada compañero con él y sin él.
- Es una correlación, no una causa: también influyen el rival, la posición y la suerte. Las filas con pocos partidos se ven atenuadas.
- **Resultados por grupo de compañeros:** reúne a quienes jugaron al menos 60 minutos en los mismos partidos. Usa partidos completos y muestra los grupos que aparecen al menos tres veces. Elige **Sin posiciones** para agrupar por personas o **Con posiciones** para distinguir dónde jugó cada una. La tabla muestra puntos y goles por partido, el nivel medio del rival y **Frente a lo esperado**.
- **Frente a lo esperado** es la diferencia entre los puntos por partido del grupo y los que el club suele sacar contra rivales de ese nivel con los filtros actuales. Cero significa que rindió como se esperaba. ± indica el error típico. Las cifras con menos de cinco partidos se ven atenuadas.

### Partidos

- **Rivales repetidos:** los equipos que enfrentamos 2 veces o más. Al tocar uno se ven sus partidos (marcador, nivel del rival, humanos de cada lado y división) y cómo rindió cada jugador contra ese rival frente a su calificación media. Se agrupan por el ID del club rival, no por el nombre, que puede cambiar.

- Cada partido con el rival, su nivel y la diferencia con el nuestro (por ejemplo, «1.612 (+85)» es un rival 85 puntos por encima), la división, cuántos jugamos, el marcador, los goleadores, el MVP y las etiquetas.
  - **«≈» en la diferencia:** los partidos capturados antes de la versión 0.106.0 no tienen guardado nuestro nivel. Se estima con el registro diario de EA anterior al partido, que puede no incluir los de ese mismo día. Si no hay uno anterior, la diferencia no aparece.
  - **División del rival:** desde el 26 de noviembre de 2026 EA envía la división en dos escalas distintas según el club. Como cada temporada todos los clubes empiezan en la 5ª, la división se deduce de los ascensos y descensos de su temporada, y coincide con la del juego. Si un rival no tiene esos datos y su número es ambiguo, sale sin división en vez de adivinarla.
- Al tocar a un jugador dentro de un partido se ven sus datos **de ese partido**, también en qué zona recuperó el balón*; "Ver su historial" abre su detalle completo.
- Toca un partido para ver a cada jugador y, arriba, los datos del rival según EA: nivel, división, récord en FC 27 y puntos de la temporada, con la fecha del registro. Hay registros desde el 16 de noviembre de 2026.

### Club

- Temporada actual, nivel del club día a día, resultados por semana y goles a favor y en contra por partido.
- **Cómo está cambiando el equipo:** la calificación media del equipo por semana (lunes a domingo) y una tabla semanal con puntos, goles recibidos, balones perdidos, fuera de posición, tiros desde el área y nivel de los rivales.
- **División partido a partido:** en qué división se jugó cada partido, con el color del resultado. EA no da un puesto en una tabla general, sino la división y los puntos.

### Hallazgos (experimental)

Lo que dicen nuestros partidos sobre qué nos hace ganar. Todo se calcula en vivo con los filtros de arriba y cambia con cada partido; son relaciones, no causas.

- **Qué decide nuestros partidos:** para cada dato (tiros, tiros desde el área, pases, entradas…), los puntos por partido cuando se lo ganamos al rival (por humano y por 90 minutos, o en proporción) frente a cuando nos lo gana. "Claro" = la diferencia pasa de dos veces su margen de error, con 5+ partidos de cada lado.
- **Nosotros contra los rivales (experimental):** nuestros humanos frente a los humanos rivales en los mismos partidos, por jugador y por 90 minutos o en %. Barras a la derecha = mejor nosotros; a la izquierda = mejor ellos. Con "Partidos" se elige todos, victorias o derrotas (por ejemplo, para ver en qué nos ganan cuando perdemos). Solo humanos, sin abandonos ni arqueros. Lo que hace cada lado lo hace contra el otro: si ellos tiran más, también habla de nuestra defensa.
- **Por dónde nos hacen daño (experimental):** cuántos goles recibimos de humanos rivales y cuántos de la IA, de qué posición del rival vienen los goles y los tiros, y desde dónde nos tiran (área o afuera), en todos los partidos, en victorias y en derrotas.
- **Resultados según los jugadores humanos del rival:** puntos por partido y goles según cuántos humanos tenía el rival.
- **Para mejorar como equipo:** qué datos cambian entre victorias y derrotas (por jugador humano y por 90 minutos, sin abandonos) y en qué situaciones nos va peor y mejor (humanos propios y rivales, rival superior, parejo o inferior, división, tipo de partido; solo con 4+ partidos). Son relaciones, no causas.
- **Cuando él hace más…, al equipo le va…:** cada jugador con 10+ partidos comparado consigo mismo (con la diferencia de nivel con el rival y los humanos): si cuando sale más de posición, va más a cortar, pierde más balones, conduce más, pasa más o comete más faltas, el equipo suma más o menos puntos o recibe más o menos goles. Como se prueban muchas combinaciones, solo se muestra lo que pasa un **filtro estricto contra casualidades** (Benjamini-Hochberg al 10 %); el resto aparece como "pistas sin confirmar". Si nada pasa el filtro, este bloque no aparece. Cada hallazgo es una tarjeta: verde si es mejor para el equipo, rojo si es peor.

### Detalle de un jugador

Se abre al tocar un jugador. Tiene cuatro pestañas:
- **Resumen → Fortalezas y aspectos por mejorar:** sus 3 datos más altos y más bajos frente a un jugador típico de su posición principal (por defecto, compañeros habituales y humanos rivales, que son de nuestro nivel; con "Comparar con: Compañeros", solo los del club) (solo con 5+ partidos suyos y de los demás). Va primero lo que más se relaciona con ganar: ataque y defensa según su arquetipo, después pase. Si la referencia es una sola persona, lo dice.
- **Resumen → Su aporte:** compara los puntos por partido frente a lo esperado cuando marca, asiste o supera su calificación media y cuando no. Puedes verlo en total, por arquetipo o por posición. Para la posición se usa aquella en la que jugó más minutos en ese partido. La calificación se compara con su media de todos los partidos del filtro.
- **Resumen → En este club, según EA:** sus partidos, goles, asistencias, calificación y MVP **en este club**, según EA. Incluye partidos que no capturamos (por ejemplo, de antes de empezar a seguir el club), por eso puede no coincidir con el resto del dashboard.
- **Resumen → Su Pro:** nombre del Pro, altura, posición favorita y nacionalidad, según EA.
- **Rendimiento:** datos avanzados, relativo a su posición, calificación según la diferencia de nivel con el rival, regularidad, evolución semanal y posición recomendada.
- **Contexto:** media del Pro al entrar y actual, división en que entró, rendimiento por división, dónde juega, calendario, récords y rachas.
- **Partidos.**

Cualquiera puede poner, cambiar o quitar la foto de cualquier jugador.

### Compartir como imagen

- El botón **Compartir** crea una imagen de una sección. En el celular la muestra primero y ahí eliges enviarla o descargarla. En el computador se descarga, salvo que haya algo que elegir.
- Para compartir solo una parte, usa el botón de esa parte: un partido abierto en Partidos, un jugador abierto en Mejor jugador, o la ficha y cada bloque del detalle de un jugador.
- Si la sección tiene varias partes, la vista previa abre con la principal y con **Incluir** agregas o quitas las demás. Pasa en Alineación, Rendimiento por posición, Comparar, Compañeros, Partidos y Cómo está cambiando el equipo.
- En Partidos eliges cuántos salen: los últimos 5, los últimos 10 o los que se ven en la lista. En la tabla del Ranking (en pantallas anchas) y el Mapa de calor, abre **Columnas** para elegirlas. El jugador y la columna que ordena la tabla salen siempre.
- Si la tabla sale recortada, la imagen lo indica.
- La imagen lleva arriba los filtros usados, y conserva los datos elegidos en cada lista. La de un partido va sin filtros, porque no cambia con ellos.
- Los botones, las instrucciones, «¿Cómo se calcula?» y los desplegables cerrados quedan fuera. Si quieres que un desplegable salga, ábrelo antes. En la imagen de un jugador de Mejor jugador va la nota de cada criterio, sin el dato por dato.

## 4b. ¿Los datos son confiables?

Al pie de la página está el enlace **Verificar los datos**.
- Cada partido se guarda dos veces: el **JSON original que manda EA**, tal cual, y las tablas que usa el dashboard.
- El chequeo vuelve a leer cada dato del JSON de EA (goles, asistencias, calificación, pases, entradas, MVP, minutos, resultado, rival…) y lo compara con lo guardado. Si alguien hubiera cambiado uno de esos datos, aparece en una tabla con el valor guardado y el de EA. No revisa los datos que EA da aparte del partido: el nivel del rival, las divisiones y la media del Pro.
- Lo puede correr cualquiera, cuando quiera ("Verificar de nuevo"), y también corre solo todos los días.
- **Qué garantiza:** el JSON original solo lo escribe el colector automático; ni el dashboard ni quien aporta código lo pueden modificar, y el chequeo es un código aparte del que guarda los datos.
- **Qué no:** no detectaría que alguien con la clave de la base cambiara a mano el JSON y las tablas a la vez.
- En la misma página está la comparación con los totales que lleva EA de cada jugador.
- **¿Quieres comprobarlo tú, sin depender de nadie?** Sigue la guía [Cómo auditar los datos](data-audit.md): comparar con la web de EA o correr el script de auditoría en tu PC.

## 5. Lo que se guarda pero no se muestra

Se guarda **todo** lo que da EA, para poder usarlo después:
- atajadas por tipo;
- unos 120 contadores del juego por jugador y partido;
- los jugadores de cada rival (su ficha de club sí se muestra en Partidos);
- la ficha del club.

En el detalle de cada jugador se muestra su perfil del Pro. La ficha del rival se puede consultar en Partidos. Los logros de play-off y los totales de carrera se conservan en la base.

EA **no** da:
- goles de penal (solo penales cometidos);
- % de regates exitosos (solo los completados);
- distancia recorrida;
- posesión en %;
- quién le pasa a quién.

## 6. El mejor jugador

La pestaña [Mejor jugador](#mejor-jugador-experimental) muestra la clasificación experimental para elegir al mejor jugador de FC 27. Allí puedes comparar los puntos y abrir el desglose de cada jugador.
