---
name: delegar-a-codex
description: En Pro Clubs Stats, evalúa cada solicitud y usa esta skill por iniciativa propia cuando convenga delegar a Codex una implementación completa, refactorización, pruebas, revisión defensiva de seguridad u otra tarea técnica con alcance claro, o pedir una segunda revisión de alto impacto. No esperes que el usuario mencione Codex.
user-invocable: false
---

## Elige quién hace el trabajo

- **Claude Code** lleva requisitos, planificación, prioridades, diseño funcional, UX/UI, lógica de negocio, análisis estadístico, fórmula de Mejor jugador, métricas, ponderaciones y simulaciones. Lleva el roadmap, el seguimiento, la coordinación y la validación final.
- **Codex** asume preferentemente implementaciones completas, refactorización, modularización, calidad y mantenibilidad, pruebas unitarias, de integración y de regresión, revisión independiente, análisis defensivo de seguridad y vulnerabilidades, CI/CD y GitHub Actions, rendimiento, consultas SQL, colector, fallos complejos y documentación técnica. Puede retomar tareas con el traspaso persistente si se agota la cuota de Claude.
- **Ambos** participan en arquitectura, integridad de los datos de EA, auditorías técnicas, cambios importantes en Supabase, validación de modificaciones estadísticas y decisiones técnicas de alto impacto. Asigna un responsable y una revisión cruzada acotada a las decisiones, riesgos y pruebas relevantes.

Estas preferencias son flexibles. Resuelve directamente las tareas pequeñas y sigue trabajando si Codex está pausado, no disponible o devuelve un resultado parcial. Respeta la preferencia del usuario si pide trabajar sin delegación. Divide trabajos complejos solo cuando los bloques puedan avanzar de forma independiente. Delega un bloque o una implementación completa con criterios claros y evita rehacer la implementación, las pruebas o una auditoría ya realizada salvo que haya evidencia nueva o un riesgo concreto que comprobar.

## Delega y consolida

1. Lee el protocolo en `CONTRIBUTING.md`. Comprueba Git y el registro en `~/.local/state/proclubs-stats/handoff/`. Reutiliza decisiones y pruebas vigentes. Si el trabajo depende de cambios sin commit, coordina el relevo por turnos según el protocolo. Para el lanzador elige un SHA local revisado. Usa un worktree y un ID de traspaso por tarea independiente y un solo escritor por directorio. Deja constancia del inicio y del resultado.
2. Resume únicamente objetivo, decisiones relevantes, rutas, criterios de aceptación y comprobaciones. Usa `lectura` para revisar, investigar o probar sin escribir en el checkout, y `escritura` para implementar o para pruebas que escriban. Delega solo comprobaciones disponibles sin red ni Docker. Si hacen falta las pruebas SQL o de integración que usan Docker, programa su ejecución por turnos conforme al protocolo. Conserva el sandbox, los permisos normales de Claude y las autorizaciones existentes para commits, push, merges, PR, migraciones y producción. Excluye secretos, datos personales, archivos .env y diffs completos. No encadenes delegaciones.
3. Desde el worktree del proyecto en Bash de WSL, sustituye el ID, modo, SHA y encargo:

   ```bash
   "$HOME/.local/state/proclubs-stats/delegacion/delegar-codex" "$(git rev-parse --show-toplevel)" tmp-id lectura SHA <<'ENCARGO_CODEX'
   Objetivo, rutas, prueba local y criterio de aceptación.
   ENCARGO_CODEX
   ```

   En una sesión Windows con Bash, usa `wsl.exe -d Ubuntu-24.04 --exec bash -c 'exec "$HOME/.local/state/proclubs-stats/delegacion/delegar-codex" "$@"' _ RAIZ_LINUX ID MODO SHA` con el mismo heredoc. Ejecuta los bloques independientes en segundo plano cuando sea posible y sigue con tus propias rutas.
4. Trata la salida como un informe. Revisa Git, archivos nuevos, índice y pruebas antes de integrar por el flujo del proyecto. Conserva el worktree de escritura hasta revisarlo, también si el encargo falla. Registra rama, SHA, worktree, pruebas y siguiente paso para que cualquiera pueda retomar el turno. Entrega una respuesta consolidada y señala brevemente qué delegaste, qué hiciste directamente y qué quedó pendiente.
