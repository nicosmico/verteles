# 03 — Favoritos y Lista activa

**Tipo:** AFK · **Depende de:** 02 · **Issue:** [#31](https://github.com/nicosmico/verteles/issues/31)

## Qué construir

- **Mantener OK** (~0,8 s), en el Selector o viendo TV, marca o desmarca el Canal como Favorito. Aparece la pastilla "★ Agregado a Favoritos" o "Quitado de Favoritos" y no se sintoniza ni se abre nada.
- **Las plataformas entregan también `keyup`.** La lógica de la pulsación larga es pura y usa un reloj inyectado (`ui/input/longPress.ts`). El OK normal (abrir el Selector o sintonizar) actúa **al soltar**.
- **`domain/favorites/favorites.ts`** (puro): guarda la Identidad de canal de cada Favorito, en el orden en que se marcó. Una función resuelve esa lista contra la Lista importada y la numera desde 1. Un Favorito que ya no está en la Lista no se muestra, pero tampoco se borra. Se persiste en `Storage` (`favorites`).
- **Lista activa** (`'chile' | 'favorites'`), persistida:
  - Elegir un Canal desde el Grupo *Favoritos* la cambia a Favoritos; elegirlo desde *Todos* o cualquier Grupo la vuelve a Chile.
  - El Zapping, los Números y el Banner usan la Lista activa. Con Favoritos, el Banner lo indica (desde el ticket 07, en la franja: `★ FAVORITO 01`).
- **Favoritos vacío:** el Grupo muestra "Mantén OK sobre un canal para agregarlo aquí".
- **Si se desmarca el Canal que está en pantalla** con Favoritos activa, sigue en pantalla y el próximo Zapping parte desde su posición anterior.

## Criterios de aceptación

- [x] Unit (TDD):
  - `favorites`: marcar, desmarcar, orden, resolver contra la Lista y Favoritos que desaparecen.
  - `longPress`: corto y largo, con reloj falso.
- [x] E2E:
  - mantener Enter marca un Favorito y el Grupo Favoritos lo muestra;
  - elegir un Canal desde Favoritos cambia el Zapping y la app lo recuerda al reabrir;
  - con Favoritos vacío aparece el aviso.
- [x] E2E Tizen: OK corto abre el Selector y OK largo marca un Favorito (con `keyup` de Samsung).

## Notas de implementación

- **Teclas:** `KeyPress` suma `released`, y web y Tizen escuchan también `keyup`. El Shell reenvía las teclas soltadas a Ver TV sin tocar Diagnóstico.
- **Pulsación larga:** `src/ui/input/longPress.ts` es puro y usa un reloj inyectado.
  - Un OK corto se informa al soltar; un OK largo, apenas pasan 0,8 s.
  - Ignora las repeticiones de tecla que manda el control mientras se mantiene.
- **Favoritos:** `src/domain/favorites/favorites.ts` tiene `toggleFavorite` (agrega al final o quita) y `resolveFavorites`.
  - `resolveFavorites` arma los Favoritos en el orden en que se marcaron, numerados desde 1, y omite los que no están en la Lista sin borrarlos.
- **Estado:** el Shell guarda `favorites` y `activeList` en Storage. Ver TV calcula la Lista del Zapping (`zapList`): la Lista importada o los Favoritos resueltos.
- **Selector:**
  - El modelo suma el Grupo *Favoritos* y `setFavorites`, para actualizarlo con el Selector abierto.
  - Al sintonizar, informa desde qué Lista se eligió el Canal (`{ tune, list }`).
  - Con *Favoritos* vacío muestra "Mantén OK sobre un canal para agregarlo aquí." en Inter.
- **Banner:** con Favoritos activa, el Número lleva ★ delante (`★ 2 AGRICULTURA TV`). La pastilla "★ Agregado a Favoritos" o "Quitado de Favoritos" dura 2 s.
- **E2E:**
  - Mantener OK se simula con `keyboard.down` + espera + `keyboard.up`.
  - En Tizen se despachan `keydown` repetidos y un `keyup` con el `keyCode` 13.
  - Antes de recargar, la prueba de reapertura espera a que IndexedDB guarde `activeList` y el último Canal. Sin esa espera fallaba una de cada tres veces: era una carrera del test, no de la app.
- Los e2e de este ticket se escribieron después de la implementación (las piezas puras sí fueron TDD, de rojo a verde).
