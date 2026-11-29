# Tickets — Fase 2: Navegar

Avance: [issue #28](https://github.com/nicosmico/verteles/issues/28) · Spec: [`../../specs/fase-2-navegar.md`](../../specs/fase-2-navegar.md) · Diseño: [`../../design/guia-visual.md`](../../design/guia-visual.md)

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Estilo Archivo ámbar y logo VTL](01-estilo-archivo-ambar.md) | [#29](https://github.com/nicosmico/verteles/issues/29) | AFK | — | Sonnet (alto) + revisión |
| 02 | [Selector de canales en el TV](02-selector-en-el-tv.md) | [#30](https://github.com/nicosmico/verteles/issues/30) | AFK | 01 | Principal |
| 03 | [Favoritos y Lista activa](03-favoritos.md) | [#31](https://github.com/nicosmico/verteles/issues/31) | AFK | 02 | Principal |
| 04 | [Números del control](04-numeros-del-control.md) | [#32](https://github.com/nicosmico/verteles/issues/32) | AFK | 01 | Sonnet (medio) + revisión |
| 05 | [Selector en el teléfono y con puntero](05-selector-telefono-y-puntero.md) | [#33](https://github.com/nicosmico/verteles/issues/33) | AFK | 02, 03 | Sonnet (alto) + revisión |
| 06 | [Lanzamiento v0.3.0 y prueba en el TV](06-lanzamiento-y-prueba-en-tv.md) | [#34](https://github.com/nicosmico/verteles/issues/34) | HITL | todos | Principal + dueño del TV |
| 07 | [Ajustes tras probar en el teléfono](07-ajustes-tras-probar-en-el-telefono.md) | [#39](https://github.com/nicosmico/verteles/issues/39) | AFK | 01–05 | Principal |

**Orden:** 01 primero, porque todo se construye sobre el estilo nuevo. Después, 02 y 04 en paralelo; luego 03 y, al final, 05. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.
