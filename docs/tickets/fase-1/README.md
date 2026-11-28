# Tickets — Fase 1: Ver TV

Avance: [issue #14](https://github.com/nicosmico/verteles/issues/14) · Spec: [`../../specs/fase-1-ver-tv.md`](../../specs/fase-1-ver-tv.md) · Diseño: [`../../design/guia-visual.md`](../../design/guia-visual.md)

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Marca, fuentes y tokens](01-marca-fuentes-tokens.md) | [#15](https://github.com/nicosmico/verteles/issues/15) | AFK | — | Sonnet (medio) |
| 02 | [Lista guardada y arranque](02-lista-guardada-y-arranque.md) | [#16](https://github.com/nicosmico/verteles/issues/16) | AFK | — | Principal |
| 03 | [Pantalla Ver TV y Banner de canal](03-ver-tv-y-banner.md) | [#17](https://github.com/nicosmico/verteles/issues/17) | AFK | 01, 02 | Principal |
| 04 | [Tres formas de uso](04-tres-formas-de-uso.md) | [#18](https://github.com/nicosmico/verteles/issues/18) | AFK | 03 | Sonnet (alto) + revisión |
| 05 | [Sonido en la web](05-sonido-en-la-web.md) | [#19](https://github.com/nicosmico/verteles/issues/19) | AFK | 03 | Sonnet (medio) |
| 06 | [Lanzamiento v0.2.0 y prueba en TV](06-lanzamiento-y-prueba-en-tv.md) | [#20](https://github.com/nicosmico/verteles/issues/20) | HITL | todos | Principal + dueño del TV |
| 07 | [Apertura rápida](07-apertura-rapida.md) | [#24](https://github.com/nicosmico/verteles/issues/24) | AFK + HITL | 03, 06 | Principal |

**AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.
