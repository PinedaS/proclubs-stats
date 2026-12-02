## Tarea

<!-- Obligatorio si es una función nueva, un cambio de la fórmula o el arreglo de un error:
     escribe "Cierra #N" con la issue del tablero (así pasa sola a "Hecho" al hacer merge).
     Si no hay issue, ábrela primero. Para textos, documentación o retoques menores puedes
     escribir "Sin tarea: <motivo>". -->

Cierra #

## Qué cambia

<!-- Qué hace este PR y por qué. -->

## Cómo se probó

<!-- Comandos que corriste y qué revisaste (pestañas, clubes, celular a 375 px…). -->

## Lista de revisión

- [ ] Si es una función, un cambio de la fórmula o un arreglo: el PR cierra su issue del tablero ("Cierra #N").
- [ ] La CI está en verde (incluida la "Revisión de código").
- [ ] Probé el dashboard en local con los dos clubes (si toqué `dashboard/`).
- [ ] Revisé el celular a 375 px: nada desborda (si toqué `dashboard/`).
- [ ] Agregué la entrada de Novedades en `dashboard/changelog.js` con la versión siguiente según SemVer: MENOR para funciones o cambios de la fórmula, PARCHE para arreglos (si hay un cambio visible).
- [ ] Ningún texto del dashboard nombra a otro club ni a sus jugadores.
- [ ] Los datos experimentales llevan `*`.
- [ ] Sin claves, `.env`, respaldos sin cifrar ni datos de terceros.
- [ ] Si hay una migración nueva: tiene pruebas en `supabase/tests/` y **hay que aplicarla en Supabase** después del merge.
- [ ] Si cambia la fórmula de "Mejor jugador": incluyo la simulación con datos reales y está acordado con el dueño.

Ver [CONTRIBUTING.md](../CONTRIBUTING.md).
