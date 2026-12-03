# Huellas de los partidos

Tres archivos con huellas SHA-256 y su fecha de publicación.

- `huellas-contenido-v1.csv`: huella del contenido del partido (marcador, jugadores y
  todos sus datos), sin los campos que EA cambia solos con el tiempo ("hace N días" y el
  perfil actual de cada club), y la huella original que tenía ese día. Permite comprobar
  el contenido a partir de la fecha de cada línea. El workflow falla si detecta un cambio.
- `huellas.csv`: huella del JSON original completo. Cambia cuando EA actualiza esos campos;
  se conserva para la trazabilidad.
- `huellas-perfil-v1.csv`: huella informativa del perfil de los clubes (nombre, equipación
  y escudo, entre otros datos). Cada cambio genera un aviso y agrega una línea.

Una línea publicada no se cambia nunca, y esta rama no se puede borrar ni reescribir.
[Cómo se calculan y se comprueban las huellas](https://github.com/PinedaS/proclubs-stats/blob/main/docs/huellas.md).
