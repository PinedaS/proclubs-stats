## Tarea

<!-- Obligatorio en TODO PR (la CI lo verifica): escribe "Closes #N" con la tarea del tablero.
     Va en inglés porque GitHub solo reconoce Closes, Fixes o Resolves (no "Cierra").
     Si no existe, ábrela primero (también para un texto o un arreglo pequeño). Al hacer merge,
     la tarea pasa sola a "Hecho". -->

Closes #

## Qué cambia

<!-- Qué hace este PR y por qué. -->

## Cómo se probó

<!-- Comandos que corriste y qué revisaste (pestañas, clubes, celular a 375 px…). -->

## Lista de revisión

- [ ] El PR cierra su tarea del tablero ("Closes #N").
- [ ] La CI está en verde (incluidas la "Revisión de código" y la "Tarea del PR").
- [ ] Probé el dashboard en local con los dos clubes (si toqué `dashboard/`).
- [ ] Revisé el celular a 375 px: nada desborda (si toqué `dashboard/`).
- [ ] Agregué la entrada de Novedades en `dashboard/changelog.js` con la versión siguiente según SemVer: MENOR para funciones o cambios de la fórmula, PARCHE para arreglos (si hay un cambio visible).
- [ ] Ningún texto del dashboard nombra a otro club ni a sus jugadores.
- [ ] Los datos experimentales llevan `*`.
- [ ] Sin claves, `.env`, respaldos sin cifrar ni datos de terceros.
- [ ] Si hay una migración nueva: tiene pruebas en `supabase/tests/` y **hay que aplicarla en Supabase** después del merge.
- [ ] Si cambia la fórmula de "Mejor jugador": incluyo la simulación con datos reales y está acordado con el dueño.

Ver [CONTRIBUTING.es.md](../CONTRIBUTING.es.md).
