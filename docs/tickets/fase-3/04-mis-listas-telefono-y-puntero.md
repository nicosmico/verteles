# 04 — Mis Listas en el teléfono y con puntero

**Tipo:** AFK · **Depende de:** 02 · **Issue:** pendiente

## Qué construir

Las mismas acciones del ticket 02, con dedo y mouse (ADR-0012).

- **Teléfono vertical**: sobre los chips de Grupos, un botón con el nombre de la Lista activa abre una **hoja a pantalla completa** con Mis Listas y el catálogo. Filas de ≥ 44 px CSS. Al elegir, la hoja se cierra y la lista bajo el video pasa a la Lista nueva.
- **Puntero y teléfono horizontal**: *Listas* del panel del Selector, con hover = foco, ✕ para cerrar y filas tocables.
- Back del navegador (o el gesto del teléfono) cierra la hoja sin cambiar nada.

Demo: en el teléfono en vertical, tocar el nombre de la Lista, elegir un país y ver sus Canales bajo el video.

## Criterios de aceptación

- [ ] E2E teléfono táctil: abrir la hoja, agregar un país, cambiar de Lista y volver; la lista bajo el video se actualiza.
- [ ] E2E puntero: *Listas* abre el panel; hover llena la fila; ✕ cierra.
- [ ] Catálogo virtualizado también aquí; sin desbordes de la página.
- [ ] Capturas del teléfono y del computador en el PR.
