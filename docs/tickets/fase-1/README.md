# Tickets — Fase 1: Ver TV

Spec: [`../../specs/fase-1-ver-tv.md`](../../specs/fase-1-ver-tv.md) · Diseño: [`../../design/guia-visual.md`](../../design/guia-visual.md)

| # | Ticket | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|
| 01 | [Marca, fuentes y tokens](01-marca-fuentes-tokens.md) | AFK | — | Sonnet (medio) |
| 02 | [Lista guardada y arranque](02-lista-guardada-y-arranque.md) | AFK | — | Principal |
| 03 | [Pantalla Ver TV y Banner de canal](03-ver-tv-y-banner.md) | AFK | 01, 02 | Principal |
| 04 | [Tres formas de uso](04-tres-formas-de-uso.md) | AFK | 03 | Sonnet (alto) + revisión |
| 05 | [Sonido en la web](05-sonido-en-la-web.md) | AFK | 03 | Sonnet (medio) |
| 06 | [Lanzamiento v0.2.0 y prueba en TV](06-lanzamiento-y-prueba-en-tv.md) | HITL | todos | Principal + dueño del TV |

**AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.
