# Cambios de club y de temporada

Esta guía reúne los pasos para seguir otro club y para pasar de FC 27 a FC 28. Las temporadas de liga dentro de un mismo juego se siguen por separado.

En cada paso se marca qué está **verificado** y qué es un **supuesto**.

Recordatorios:

- EA solo guarda los **últimos 10 partidos** de cada tipo. El colector tiene que estar capturando el club correcto **antes** de que se jueguen muchos partidos.
- Nada de esto cuesta dinero: todo son variables del repo y consultas en el SQL Editor de Supabase.

---

## A. Agregar o cambiar un club

El paso del club de prueba al real ya se hizo: el de prueba se borró el 15 de noviembre de 2026. Estos pasos sirven para seguir otro club.

1. **Configurar el nombre antes de que el club juegue.** En GitHub: *Settings → Secrets and variables → Actions → Variables*, editar `EA_CLUB_NAMES`. Los nombres van separados por `;` y deben ser **exactos**. No requiere tocar código.
2. **Ejecutar el colector a mano** después del primer partido: *Actions → Colector → Run workflow*. Un club aparece en la búsqueda de EA solo después de jugar su primer partido. Hasta entonces, el colector indica que no lo encontró.
3. **Comprobar la captura** en la campana **Avisos** del dashboard.
4. **Unir las cuentas de una misma persona**, si juega con varias. La consulta está en [supabase/README.md](../supabase/README.md#tareas-de-administración-sql-editor).
5. Actualizar `CLAUDE.md`, sección "Clubes seguidos", y anotar el cambio en `docs/historial-decisiones.md`.

## B. De FC 27 a FC 28

### Antes de que salga FC 28

1. **Decidir el mejor jugador de FC 27**, que es el objetivo del proyecto, con los datos del dashboard.
   - La fórmula experimental está en **Mejor jugador**, con el desglose de criterios y el estado del título.
2. **Hacer un respaldo a mano:** *Actions → Respaldo → Run workflow*. Así no depende del siguiente respaldo programado.
3. **Revisar la fecha de vencimiento del token** de GitHub, si vence pronto. Ver `CLAUDE.md`, sección "Arquitectura" (disparo del colector).

### Cuando salga FC 28 (todo esto es supuesto hasta comprobarlo)

4. **Comprobar que la API de EA y el SDK funcionan con FC 28.**
   - Ejecutar *Actions → Cambios en la API de EA* (`ea-drift.yml`).
   - Mirar si Dependabot propone una versión nueva de `proclubs-sdk`.
   - **Supuestos:**
     - la dirección `proclubs.ea.com/api/fc/` se mantiene;
     - la plataforma sigue siendo `common-gen5` (en FC 27, `common-gen4` dejó de funcionar);
     - con la salida de FC 28, la API pasa a devolver datos de FC 28.
   - Si algo cambió, el colector falla con un error claro, y llegan el correo y el aviso de Discord, si está configurado.
5. **Crear o reactivar el club en FC 28 y jugar un partido.**
   - **Verificado en FC 27:** los ID de club cambian cada año. Por eso el colector busca el club por **nombre** y nunca guarda un ID fijo.
6. **Cambiar la temporada.** En *Variables*, `SEASON` = `FC28`.
   - Si el club cambia de nombre, actualizar también `EA_CLUB_NAMES`.
7. **Ejecutar el colector a mano** y revisar el dashboard:
   - **El selector de club** muestra "FC Aston Huila · FC28" y "FC Aston Huila · FC27". Sin `?club` en el enlace se abre el último usado en ese aparato (v0.48.0, antes v2.50) o, si no hay, el más reciente.
   - **El título** dice "EA SPORTS FC 28", porque sale de la temporada.
   - **Las personas son globales:** las uniones de cuentas se conservan y cada juego se ve por separado con el selector.
8. **No borrar FC 27.** Allí queda el historial del juego.
9. Anotar en `docs/historial-decisiones.md` lo que se haya verificado de FC 28 (plataforma, SDK, campos nuevos o eliminados) y actualizar `CLAUDE.md` si cambia algo vigente.

## Temporadas de liga dentro de un juego

El colector vigila los contadores de temporada de EA. Un reinicio exige siempre al menos tres capturas y una hora de persistencia, y además un respaldo: que el contador nuevo, mayor que 0, concuerde con los partidos de liga del club, o que lo confirmen rivales recientes. Dentro de las 48 horas alrededor de la fecha esperada basta un rival. Fuera de esa ventana hacen falta tres. Si los partidos ya jugados contradicen el contador, el reinicio queda pendiente. Sin partidos ni rivales que lo respalden, se confirma con el primer partido de la temporada nueva y conserva la fecha de la primera captura en transición. Si `schema_features()` no responde en una ejecución, se guardan los partidos y el reinicio se evalúa en la siguiente. El calendario sirve para interpretar la señal. [`nextWatch` y sus parámetros](../collector/src/seasons.ts)

El dashboard filtra los partidos por las fechas guardadas en `club_seasons`. En Avisos muestra el reinicio confirmado y el primer partido de play-off de la temporada cuando corresponde. [Lecturas de temporada](../dashboard/api.js)
