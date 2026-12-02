# Tickets — Fase 3: Mis Listas

Avance: [issue #48](https://github.com/nicosmico/verteles/issues/48) · Spec: [`../../specs/fase-3-mis-listas.md`](../../specs/fase-3-mis-listas.md) · Diseño: [`../../design/guia-visual.md`](../../design/guia-visual.md) y [`../../design/fase-3/`](../../design/fase-3/)

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Parseo por tandas](01-parseo-por-tandas.md) | [#49](https://github.com/nicosmico/verteles/issues/49) | AFK | — | Principal |
| 02 | [Agregar una Lista por URL y cambiar de Lista (televisor)](02-agregar-lista-por-url-tv.md) | [#50](https://github.com/nicosmico/verteles/issues/50) | AFK | 01 | Principal |
| 03 | [Favoritos globales](03-favoritos-globales.md) | [#51](https://github.com/nicosmico/verteles/issues/51) | AFK | 02 | Principal |
| 04 | [Eliminar y actualizar Listas](04-eliminar-y-actualizar-listas.md) | [#52](https://github.com/nicosmico/verteles/issues/52) | AFK | 02, 03 | Sonnet (alto) + revisión |
| 05 | [Opciones del canal y Ocultar canales](05-opciones-del-canal-y-ocultar.md) | [#53](https://github.com/nicosmico/verteles/issues/53) | AFK | 03 | Principal |
| 06 | [Ajustes](06-ajustes.md) | [#54](https://github.com/nicosmico/verteles/issues/54) | AFK | 04, 05 | Sonnet (medio) + revisión |
| 07 | [Listas, Favoritos y opciones en el teléfono y con puntero](07-telefono-y-puntero.md) | [#55](https://github.com/nicosmico/verteles/issues/55) | AFK | 02–06 | Sonnet (alto) + revisión |
| 08 | [Lanzamiento v0.4.0 y prueba en el TV](08-lanzamiento-y-prueba-en-tv.md) | [#56](https://github.com/nicosmico/verteles/issues/56) | HITL | 01–07 | Principal + dueño del TV |
| 09 | [Catálogo de Listas sugeridas de iptv-org](09-catalogo-iptv-org-opcional.md) | [#57](https://github.com/nicosmico/verteles/issues/57) | AFK | 02 | Sonnet (alto) + revisión |

**Orden:** 01 primero (sin él, una Lista grande puede trabar el televisor). Luego 02, la rebanada central (agregar por URL y cambiar de Lista con el control). Después 03 (Favoritos globales), 04 (eliminar y actualizar) y 05 (Opciones del canal y Ocultar); 06 (Ajustes) tras 04 y 05; 07 (teléfono y puntero) al final de las funciones; 08 cierra con el lanzamiento y la prueba en el televisor. 09 (catálogo de iptv-org) lo pidió el dueño después de `v0.4.0` y va en `v0.4.1`. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.

**Estado (02-12-2026):** tickets 01–07 implementados, revisados y mergeados (PR #59–#65). Release `v0.4.0` publicado. Ticket 09 (catálogo de iptv-org) implementado para `v0.4.1`, pendiente de revisión y PR. Pendiente: 08 (prueba en el televisor, con el dueño).
