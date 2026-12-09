# Tickets — Fase 4: App instalable (PWA)

Spec: [`../../specs/fase-4-app-instalable.md`](../../specs/fase-4-app-instalable.md)

| # | Ticket | Tipo | Depende de |
|---|---|---|---|
| 01 | [Instalable: manifiesto, íconos y metaetiquetas](01-instalable.md) | AFK | — |
| 02 | [Arranca sin red y se actualiza sola (service worker)](02-service-worker.md) | AFK | 01 |
| 03 | [Lanzamiento v0.5.0 y prueba en teléfonos](03-lanzamiento-y-prueba.md) | HITL | 01, 02 |
| 04 | *Instalar app* en Ajustes (opcional, solo si el dueño lo pide) | AFK | 02 |

**Orden:** 01 deja la web instalable (solo en el build web, Tizen intacto). 02 agrega el worker: la app abre sin red, se actualiza sola y las vistas previas de los PR siguen funcionando. 03 publica y prueba en teléfonos reales. El 04 no se implementa: ver la pregunta abierta 1 de la spec. **AFK:** lo cierra un agente. **HITL:** necesita al dueño con sus teléfonos.

Las issues de GitHub (una por la fase y una sub-issue por ticket) las crea la persona que orquesta, con el visto bueno del dueño.
