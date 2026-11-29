# 03 — Favoritos y Lista activa

**Tipo:** AFK · **Depende de:** 02 · **Issue:** [#31](https://github.com/nicosmico/verteles/issues/31)

## Qué construir

- **Mantener OK** (~0,8 s), en el Selector o viendo TV, marca o desmarca el Canal como Favorito. Aparece la pastilla "★ Agregado a Favoritos" o "Quitado de Favoritos" y no se sintoniza ni se abre nada.
- **Las plataformas entregan también `keyup`.** La lógica de la pulsación larga es pura y usa un reloj inyectado (`ui/input/longPress.ts`). El OK normal (abrir el Selector o sintonizar) actúa **al soltar**.
- **`domain/favorites/favorites.ts`** (puro): guarda la Identidad de canal de cada Favorito, en el orden en que se marcó. Una función resuelve esa lista contra la Lista importada y la numera desde 1. Un Favorito que ya no está en la Lista no se muestra, pero tampoco se borra. Se persiste en `Storage` (`favorites`).
- **Lista activa** (`'chile' | 'favorites'`), persistida:
  - Elegir un Canal desde el Grupo *Favoritos* la cambia a Favoritos; elegirlo desde *Todos* o cualquier Grupo la vuelve a Chile.
  - El Zapping, los Números y el Banner usan la Lista activa. Con Favoritos, el Banner pone ★ delante del Número.
- **Favoritos vacío:** el Grupo muestra "Mantén OK sobre un canal para agregarlo aquí".
- **Si se desmarca el Canal que está en pantalla** con Favoritos activa, sigue en pantalla y el próximo Zapping parte desde su posición anterior.

## Criterios de aceptación

- [ ] Unit (TDD):
  - `favorites`: marcar, desmarcar, orden, resolver contra la Lista y Favoritos que desaparecen.
  - `longPress`: corto y largo, con reloj falso.
- [ ] E2E:
  - mantener Enter marca un Favorito y el Grupo Favoritos lo muestra;
  - elegir un Canal desde Favoritos cambia el Zapping y la app lo recuerda al reabrir;
  - con Favoritos vacío aparece el aviso.
- [ ] E2E Tizen: OK corto abre el Selector y OK largo marca un Favorito (con `keyup` de Samsung).
