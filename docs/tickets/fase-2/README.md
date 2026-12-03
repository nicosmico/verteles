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
| 08 | [Pantalla completa del video y Ventana flotante](08-pantalla-completa-y-ventana-flotante.md) | [#42](https://github.com/nicosmico/verteles/issues/42) | AFK | 05 | Sonnet (alto) + revisión |
| 09 | [Zapping dentro del Grupo elegido](09-zapping-dentro-del-grupo.md) | [#43](https://github.com/nicosmico/verteles/issues/43) | AFK | 03, 05 | Principal |
| 10 | [Fuera de vivo y volver al vivo](10-fuera-de-vivo.md) | [#47](https://github.com/nicosmico/verteles/issues/47) | AFK | 03 | Sonnet (alto) + revisión |
| 11 | [Chips de Grupos más chicos en el teléfono](11-chips-mas-chicos.md) | — | AFK | 05 | Sonnet (medio) |

**Orden:** 01 primero, porque todo se construye sobre el estilo nuevo. Después, 02 y 04 en paralelo; luego 03 y, al final, 05. **AFK:** lo cierra un agente. **HITL:** necesita al dueño del televisor. Todo trabajo delegado pasa por la skill `code-review` antes del merge.

## Estado (03-12-2026)

✅ Fase cerrada. Todos los tickets listos; el 06 se probó en el televisor junto con la fase 3. Sin release propio: `v0.3.0` se saltó y todo salió en `v0.4.x`. Resultados: [`fase-2-resultados.md`](../../specs/fase-2-resultados.md).

## Estado anterior (29-11-2026)

- **Mergeado en `main`:** tickets 01–05 y 07, y la regla "avisar antes de cambiar" (PR #41). El Release **v0.3.0** está publicado, pero **todavía no está instalado en el TV**.
- **Para instalar en el TV:** el Mac cambió de IP a `192.168.1.85` y la **Host PC IP** del TV debe ponerse en esa IP (Apps → engranaje → 1 2 3 4 5), con un reinicio del TV. Si `sdb connect` falla con la IP correcta, `sdb kill-server` (ver `docs/tizen.md`). El TV está en `192.168.1.86` (`.env.local`).
- **Aprobados por el dueño, en este orden:** 08 (pantalla completa y Ventana flotante) y 09 (Zapping por Grupo, hecho).
- **Pedidos después, falta confirmar el plan:** 10 (fuera de vivo) y 11 (chips más chicos).
- **Después:** ticket 06 (instalar v0.3.x en el TV, medir con Diagnóstico y escribir `docs/specs/fase-2-resultados.md`).
- **Regla de trabajo:** antes de cualquier cambio, explicar al dueño qué se hará y esperar su visto bueno (`AGENTS.md`).
