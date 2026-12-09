# 08 — Lanzamiento v0.6.0 y prueba en el TV

**Tipo:** HITL · **Depende de:** 01–07 · **Issue:** [#85](https://github.com/nicosmico/verteles/issues/85)

## Qué construir

Publicar `v0.6.0` con el workflow Release, instalarla en el televisor con `npm run tizen:deploy` y medir los criterios de salida de la spec. Los resultados van en `docs/specs/fase-5-resultados.md`.

## Criterios de aceptación

- [ ] ADR-0013 aprobado; licencia de Free-TV confirmada (o apagado).
- [ ] El job programado corrió al menos una vez por su cuenta (no solo a mano) y `chile.m3u` está publicado.
- [ ] Release v0.6.0 publicado (web + build de Tizen); notas con el aviso de números nuevos y del nombre *Verteles Chile*.
- [ ] **HITL:**
  - abrir la app desde `v0.4.0` conserva Favoritos, Canales ocultos y el último Canal;
  - la apertura → video no es más lenta que en `v0.4.0`;
  - recorrer Chile (≈ 270 Canales) con ▼ mantenido da ≥ 50 FPS y ningún cuadro > 100 ms;
  - los Principales (TVN, Canal 13, Mega, Chilevisión…) tienen números bajos y se sintonizan con el control;
  - lista de Canales que dan *Canal no disponible* frente a `v0.4.0` (misma lista de prueba): menos que antes;
  - con la Fuente recordada, un Canal que ya se vio conecta directo la segunda vez.
- [ ] `docs/specs/fase-5-resultados.md` escrito y roadmap actualizado.
