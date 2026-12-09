# Tickets — Fase 5: Chile completo

Avance: [#77](https://github.com/nicosmico/verteles/issues/77) · Spec: [`../../specs/fase-5-chile-completo.md`](../../specs/fase-5-chile-completo.md) · Estado: aprobados (09-12-2026)

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Fusionar Listas con tabla de equivalencias](01-fusionar-listas.md) | [#78](https://github.com/nicosmico/verteles/issues/78) | AFK | — | Principal (incluye el ADR-0013) |
| 02 | [Numeración estable y `tvg-chno`](02-numeracion-estable.md) | [#79](https://github.com/nicosmico/verteles/issues/79) | AFK | 01 | Principal |
| 03 | [Listas de origen y última copia buena](03-fuentes-de-origen.md) | [#80](https://github.com/nicosmico/verteles/issues/80) | AFK | 01 | Sonnet (alto) + revisión |
| 04 | [Probar Fuentes y ordenarlas](04-probar-fuentes.md) | [#81](https://github.com/nicosmico/verteles/issues/81) | AFK | 03 | Principal |
| 05 | [Job programado y publicación en GitHub Pages](05-job-y-publicacion.md) | [#82](https://github.com/nicosmico/verteles/issues/82) | AFK | 02, 04 | Principal |
| 06 | [Verteles Chile: la app usa `chile.m3u` y migra sin pérdida](06-app-usa-chile-m3u.md) | [#83](https://github.com/nicosmico/verteles/issues/83) | AFK | 02, 05 | Principal |
| 07 | [Recordar la Fuente que funcionó](07-recordar-fuente.md) | [#84](https://github.com/nicosmico/verteles/issues/84) | AFK | — | Sonnet (alto) + revisión |
| 08 | [Lanzamiento v0.6.0 y prueba en el TV](08-lanzamiento-y-prueba-en-tv.md) | [#85](https://github.com/nicosmico/verteles/issues/85) | HITL | 01–07 | Principal + dueño del TV |
| 09 | [Logo retro: letras cortadas, punto y línea fina](09-logo-retro.md) | [#96](https://github.com/nicosmico/verteles/issues/96) | AFK | — | Principal (pedido del dueño, 09-12-2026) |
| 10 | [Probar otra fuente](10-probar-otra-fuente.md) | [#98](https://github.com/nicosmico/verteles/issues/98) | AFK | 07 | Sonnet (alto) + revisión |

**Orden:** 01 primero (el núcleo puro, con las Listas reales como ejemplo y el ADR). 02 (números) y 03 (orígenes) cuelgan de él y pueden ir en paralelo; el orden de los Principales ya está aprobado en la spec. 04 (probar) sigue a 03; 05 junta todo en el job y publica; 06 conecta la app (migración incluida) y es la que el espectador nota. 07 no depende de nada del job y se puede hacer cuando haya espacio. 08 cierra con el lanzamiento y la prueba en el televisor. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.

**Decisiones del dueño:** ver la sección *Decisiones del dueño* de la spec.
