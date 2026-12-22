# Stats de Clubes · EA SPORTS FC

Estadísticas de los clubes que seguimos en Clubes (Pro Clubs) de EA SPORTS FC, por partido y en total. Se capturan solas desde la web pública de EA y se muestran en un dashboard (tablero) para todo el equipo.

**Dashboard:** https://pinedas.github.io/proclubs-stats/

```mermaid
flowchart LR
  EA["API pública de EA"] --> C["Colector<br/>GitHub Actions, cada 15 min"] --> DB[("Supabase<br/>Postgres")] --> W["Dashboard<br/>GitHub Pages"]
```

- **100 % automático:** nadie carga datos a mano y no depende de ninguna PC.
- **Costo cero:** GitHub Free (repo público), Supabase Free y GitHub Pages.
- **Capturas completas:** se conserva el JSON de cada partido guardado. EA solo ofrece los últimos diez partidos de cada tipo en cada consulta.

## Documentación

| Para | Documento |
|---|---|
| El equipo: qué muestra cada pestaña y cómo leerlo | [docs/manual-de-usuario.md](docs/manual-de-usuario.md) |
| Aportar: cómo trabajar, probar y abrir un pull request | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Auditar que los datos del dashboard son los de EA, sin depender de nadie | [docs/auditoria.md](docs/auditoria.md) |
| Desarrollo: arquitectura, modelo de datos, seguridad y diagramas | [docs/arquitectura.md](docs/arquitectura.md) |
| Qué datos da EA y cuáles se usan | [docs/datos-ea.md](docs/datos-ea.md) |
| Cómo se calcula y verifica cada métrica del dashboard | [docs/metricas.md](docs/metricas.md) |
| Cambiar de club o de juego (FC 28) | [docs/cambio-de-temporada.md](docs/cambio-de-temporada.md) |
| Reglas y decisiones vigentes, y pendientes | [CLAUDE.md](CLAUDE.md) |
| Historial de decisiones y mediciones | [docs/historial-decisiones.md](docs/historial-decisiones.md) |

## Estructura

```
collector/   Colector en Node.js 22 + TypeScript (proclubs-sdk)
supabase/    Migraciones SQL y pruebas del esquema
dashboard/   Web estática (HTML, CSS y JS sin dependencias)
bot/         Respuestas de un bot de chat, en prueba por consola
docs/        Documentación
.github/     Workflows: colector, dashboard, CI, respaldos y detección de cambios de EA
```

## Tareas, errores e ideas

Lo pendiente está en el [tablero público](https://github.com/users/PinedaS/projects/1). Para reportar un error o proponer una idea, [abre una issue](https://github.com/PinedaS/proclubs-stats/issues/new/choose) con su plantilla: no hace falta ser colaborador, solo tener cuenta de GitHub.

## Auditar los datos

Cualquiera puede comprobar, sin claves y sin depender del dueño del repo, que lo que muestra el dashboard es lo que mandó EA: comparando con la web de EA, con el panel "verificar los datos" o corriendo `npm run auditar` en `collector/`, que pide los partidos directo a EA y revisa las [huellas](https://github.com/PinedaS/proclubs-stats/tree/huellas) publicadas de cada partido. Guía: [docs/auditoria.md](docs/auditoria.md).

## Aportar

Los cambios entran por *pull request* a `main`, con la integración continua (CI) en verde y la aprobación del dueño del repositorio. GitHub Pages publica el dashboard cuando llega a `main` un cambio en `dashboard/` o en `pages.yml`. Para desarrollar no hace falta ninguna clave. Todo está en [CONTRIBUTING.md](CONTRIBUTING.md).

No es un producto oficial de EA. Usa los endpoints públicos que lee la web de Clubes.
