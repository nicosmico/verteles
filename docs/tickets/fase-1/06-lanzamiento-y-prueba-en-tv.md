# 06 — Lanzamiento v0.2.0 y prueba en TV

**Tipo:** HITL · **Depende de:** todos

## Qué construir

Publicar `v0.2.0` con el workflow Release, instalar en el televisor con `npm run tizen:deploy` y medir los criterios de salida de la spec. Resultados en `docs/specs/fase-1-resultados.md`.

## Criterios de aceptación

- [x] Release v0.2.0 publicado (web + build de Tizen).
- [x] **HITL:** mediana de Zapping < 1,5 s; Banner instantáneo; apertura con Lista guardada < 2 s al primer cuadro; ícono visible en la fila de apps; legibilidad desde el sillón.

## Notas

Resultados en [`docs/specs/fase-1-resultados.md`](../../specs/fase-1-resultados.md). Todos los criterios se cumplen; el de apertura se redefinió como el tiempo hasta que la app pide el Canal (< 1 s), porque el resto depende del servidor del Canal.
