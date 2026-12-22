#!/usr/bin/env bash
# Descifra un respaldo de la rama `backups` y lo extrae en una carpeta.
#
# Uso: BACKUP_PASSPHRASE=... decrypt-backup.sh <archivo.tar.gz.gpg> <dir-destino>
#
# La contraseña entra por stdin a gpg (no por argumentos, que serían visibles en la
# lista de procesos). El destino queda SIN cifrar: quien llama debe borrarlo.
set -euo pipefail

ARCHIVE="$1"
OUT_DIR="$2"

if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
  echo "ERROR: falta BACKUP_PASSPHRASE." >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
if ! printf '%s' "$BACKUP_PASSPHRASE" | gpg --batch --quiet --no-symkey-cache --pinentry-mode loopback \
  --passphrase-fd 0 --decrypt "$ARCHIVE" | tar -xz -C "$OUT_DIR"; then
  echo "ERROR: no se pudo abrir $(basename "$ARCHIVE"). Cada respaldo solo se abre con la contraseña con que se cifró." >&2
  exit 1
fi
