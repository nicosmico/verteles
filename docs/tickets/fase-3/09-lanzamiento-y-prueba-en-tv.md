# 09 — Lanzamiento v0.4.0 y prueba en el TV

**Tipo:** HITL · **Depende de:** todos · **Issue:** pendiente

## Qué construir

Publicar `v0.4.0` con el workflow Release, instalarla en el televisor con `npm run tizen:deploy` y medir los criterios de salida de la spec. Los resultados van en `docs/specs/fase-3-resultados.md`.

## Criterios de aceptación

- [ ] Release v0.4.0 publicado (web + build de Tizen).
- [ ] **HITL:**
  - agregar una Lista de un país grande no traba el video ni las teclas (ningún cuadro > 100 ms);
  - recorrer su Selector con ▼ mantenido da ≥ 50 FPS;
  - el catálogo de países se recorre sin saltos y se entiende con el control;
  - cambiar de Lista, eliminar y actualizar funcionan con el control;
  - la tecla amarilla oculta y Ajustes devuelve;
  - los Favoritos siguen al cambiar de Lista;
  - la apertura de la app no es más lenta que en la fase 2.
- [ ] El televisor sigue sin ofrecer agregar por URL (confirmado).
- [ ] `docs/specs/fase-3-resultados.md` escrito y roadmap actualizado.
