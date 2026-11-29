# 05 — Selector en el teléfono y con puntero

**Tipo:** AFK · **Depende de:** 02, 03 · **Issue:** [#33](https://github.com/nicosmico/verteles/issues/33)

## Qué construir

- **Teléfono vertical:** la lista vive siempre bajo el video, debajo del Banner y de Anterior/Siguiente:
  - chips de Grupos deslizables (incluido Favoritos);
  - filas tocables con Número, logo, nombre y ★;
  - lista virtualizada.
- **Puntero y teléfono horizontal:** la barra de controles suma el botón **Canales**, que abre el Selector del ticket 02.
  - Con el mouse: clic en una fila sintoniza, la rueda desplaza, y cada fila muestra ★ al pasar el puntero.
  - Con el dedo: un toque sintoniza.
- El hover usa el mismo estilo que el foco (fila ámbar). Los objetivos táctiles miden al menos 44 px CSS.

## Criterios de aceptación

- [ ] E2E teléfono vertical: tocar una fila sintoniza; un chip filtra por Grupo; la ★ marca un Favorito.
- [ ] E2E puntero: el botón Canales abre el Selector; un clic en una fila sintoniza; la ★ marca un Favorito.
- [ ] Objetivos táctiles ≥ 44 px CSS; lista virtualizada.
