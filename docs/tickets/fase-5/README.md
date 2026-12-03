# Tickets — Fase 5: Chile completo

Avance: issue de la fase pendiente · Spec: [`../../specs/fase-5-chile-completo.md`](../../specs/fase-5-chile-completo.md) · Estado: borrador para revisión del dueño

| # | Ticket | Issue | Tipo | Depende de | Lo implementa |
|---|---|---|---|---|---|
| 01 | [Fusionar Listas con tabla de equivalencias](01-fusionar-listas.md) | pendiente | AFK | — | Principal (incluye el ADR-0013) |
| 02 | [Numeración estable y `tvg-chno`](02-numeracion-estable.md) | pendiente | AFK | 01, pregunta 1 | Principal |
| 03 | [Fuentes de origen y descarga con respaldo](03-fuentes-de-origen.md) | pendiente | AFK | 01 | Sonnet (alto) + revisión |
| 04 | [Probar Fuentes y ordenarlas](04-probar-fuentes.md) | pendiente | AFK | 03 | Principal |
| 05 | [Job programado y publicación en GitHub Pages](05-job-y-publicacion.md) | pendiente | AFK | 02, 04 | Principal |
| 06 | [La app usa `chile.m3u` y migra sin pérdida](06-app-usa-chile-m3u.md) | pendiente | AFK | 02, 05 | Principal |
| 07 | [Recordar la Fuente que funcionó](07-recordar-fuente.md) | pendiente | AFK | — | Sonnet (alto) + revisión |
| 08 | [Lanzamiento v0.6.0 y prueba en el TV](08-lanzamiento-y-prueba-en-tv.md) | pendiente | HITL | 01–07 | Principal + dueño del TV |

**Orden:** 01 primero (el núcleo puro, con las Listas reales como ejemplo y el ADR). 02 (números) y 03 (orígenes) cuelgan de él y pueden ir en paralelo; la 02 espera la decisión de la pregunta 1. 04 (probar) sigue a 03; 05 junta todo en el job y publica; 06 conecta la app (migración incluida) y es la que el espectador nota. 07 no depende de nada del job y se puede hacer cuando haya espacio. 08 cierra con el lanzamiento y la prueba en el televisor. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.

**Antes de empezar:** el dueño responde las *Preguntas abiertas* de la spec (en especial 1 y 2).
