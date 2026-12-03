# 08 — Lanzamiento v0.4.0 y prueba en el TV

**Tipo:** HITL · **Depende de:** 01–07 · **Issue:** [#56](https://github.com/nicosmico/verteles/issues/56)

## Qué construir

Publicar `v0.4.0` con el workflow Release, instalarla en el televisor con `npm run tizen:deploy` y medir los criterios de salida de la spec. Los resultados van en `docs/specs/fase-3-resultados.md`. El ticket 09 (catálogo) es opcional y no bloquea este lanzamiento.

## Criterios de aceptación

- [x] Release v0.4.0 publicado (web + build de Tizen). (Probado en el televisor con v0.4.2 y v0.4.3.)
- [x] **HITL** (03-12-2026, todo funciona; ver resultados):
  - agregar una Lista grande por URL no traba el video ni las teclas (ningún cuadro > 100 ms);
  - recorrer su Selector con ▼ mantenido da ≥ 50 FPS;
  - el campo de URL abre el teclado en pantalla del televisor y se puede escribir una dirección;
  - elegir una Lista sintoniza su Canal 1; eliminar y actualizar funcionan con el control;
  - ▶ abre las Opciones del canal, ◀ cierra el menú, Back cierra todo y deja el video; en Agregar lista, Back cierra el teclado y luego cancela;
  - con el teclado en pantalla abierto, la app **no se achica** (el Stage conserva su escala, el teclado tapa la mitad de abajo y el formulario sigue visible arriba); al cerrar el teclado todo vuelve a su tamaño;
  - Back con el teclado en pantalla de Tizen abierto: cierra el teclado sin cancelar el formulario ni perder la URL;
  - Ocultar y Ajustes → Canales ocultos devuelve;
  - Favoritos global muestra su Lista y sigue al cambiar de Lista;
  - la apertura de la app no es más lenta que en la fase 2.
- [x] [`docs/specs/fase-3-resultados.md`](../../specs/fase-3-resultados.md) escrito y roadmap actualizado.
