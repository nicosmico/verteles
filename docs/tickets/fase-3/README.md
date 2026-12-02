# Tickets — Fase 3: Mis Listas

Avance: issue de la fase pendiente · Spec: [`../../specs/fase-3-mis-listas.md`](../../specs/fase-3-mis-listas.md) (borrador) · Diseño: [`../../design/guia-visual.md`](../../design/guia-visual.md)

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Parseo por tandas](01-parseo-por-tandas.md) | pendiente | AFK | — | Principal |
| 02 | [Catálogo de países y Lista activa (televisor)](02-catalogo-y-lista-activa.md) | pendiente | AFK | 01 | Principal |
| 03 | [Favoritos entre Listas](03-favoritos-entre-listas.md) | pendiente | AFK | 02 | Principal |
| 04 | [Mis Listas en el teléfono y con puntero](04-mis-listas-telefono-y-puntero.md) | pendiente | AFK | 02 | Sonnet (alto) + revisión |
| 05 | [Eliminar y actualizar Listas](05-eliminar-y-actualizar-listas.md) | pendiente | AFK | 02, 04 | Sonnet (alto) + revisión |
| 06 | [Agregar una Lista por URL](06-agregar-por-url.md) | pendiente | AFK | 04 | Sonnet (alto) + revisión |
| 07 | [Ocultar Canales](07-ocultar-canales.md) | pendiente | AFK | 02 | Sonnet (alto) + revisión |
| 08 | [Ajustes](08-ajustes.md) | pendiente | AFK | 05, 07 | Sonnet (medio) + revisión |
| 09 | [Lanzamiento v0.4.0 y prueba en el TV](09-lanzamiento-y-prueba-en-tv.md) | pendiente | HITL | todos | Principal + dueño del TV |

**Orden:** 01 primero (sin él, una Lista grande puede trabar el televisor). Luego 02, la rebanada central. Después 03, 04 y 07 en paralelo; 05 y 06 tras 04; 08 al final de las funciones; 09 cierra. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.

Antes de empezar, el dueño responde las **preguntas abiertas** de la spec: algunas cambian los tickets (3 → ticket 03, 4 y 5 → ticket 07, 6 → ticket 05).
