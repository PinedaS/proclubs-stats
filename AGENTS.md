# Instrucciones para Codex

- Usa [CONTRIBUTING.md](CONTRIBUTING.md) como fuente principal para el flujo de Git, las pruebas, las reglas del proyecto y el relevo con Claude Code.
- Lee [CLAUDE.md](CLAUDE.md) para conocer las decisiones y su contexto, y consulta [la arquitectura](docs/arquitectura.md) para ubicar el cambio.

## Ejecutar en WSL

Usa Bash en `Ubuntu-24.04` para Git, Node.js, npm, scripts y pruebas. El entorno de referencia para este equipo es Git 2.43.0, Node.js v22.23.5 y npm 10.9.9.

Si la sesión arranca en Windows, entra a WSL con `wsl.exe --distribution Ubuntu-24.04 --exec bash -il`. Desde Bash, entra al repositorio o al worktree usando su ruta Linux. Por ejemplo, sustituye `ruta/al` por la ubicación de tu copia:

```bash
cd -- "$HOME/ruta/al/proclubs-stats"
git status --short --branch
```

Ejecuta allí las operaciones con los binarios de Linux. Solicita aprobación si el sandbox bloquea la operación.
