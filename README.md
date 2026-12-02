# Huellas de los partidos

`huellas.csv` guarda la huella SHA-256 del JSON original que mandó EA de cada partido,
y el día en que se publicó. Una línea publicada no se cambia nunca, y esta rama no se
puede borrar ni reescribir. Si el JSON de un partido cambiara después, su huella de hoy
ya no coincidiría con la de aquí.

Cómo comprobarlo tú mismo: `docs/auditoria.md` en la rama `main`.
