# 07 — Listas, Favoritos y opciones en el teléfono y con puntero

**Tipo:** AFK · **Depende de:** 02–06 · **Issue:** [#55](https://github.com/nicosmico/verteles/issues/55)

## Qué construir

Lo mismo de los tickets 02–06, con dedo y mouse (ADR-0012). Pantallas: [`07-phone-lista`](../../design/fase-3/07-phone-lista.png), [`07b-phone-canal-opciones`](../../design/fase-3/07b-phone-canal-opciones.png), [`08-phone-sheet`](../../design/fase-3/08-phone-sheet.png) y [`09-phone-favoritos`](../../design/fase-3/09-phone-favoritos.png).

- **Teléfono vertical**: una fila con `LISTA: CHILE ▾` a la izquierda y ▲ ▼ compactos a la derecha (se van los botones grandes Anterior/Siguiente). Bajo ella, el chip **★ Favoritos**, un divisor vertical y los chips de la Lista activa.
- **`LISTA ▾`** abre una hoja inferior con las Listas, **+ Agregar lista** (campo de URL con el teclado del sistema, mismas validaciones y errores) y las opciones de cada Lista (Actualizar, Eliminar con confirmación y conteo de Favoritos).
- **Pulsación larga** sobre una fila abre una hoja inferior con Favoritos / Ocultar; la ★ sigue en la fila. Ajustes accesible desde la hoja de Listas o un ícono.
- **Puntero y teléfono horizontal**: *Listas* y *Ajustes* del panel, con hover = foco, filas tocables; ★ y ⊘ en la fila al pasar el mouse; ✕ cierra.
- Back del navegador (o el gesto) cierra la hoja o vista abierta (en el televisor, Back cierra todo; ver spec).

Demo: en el teléfono, tocar `LISTA ▾`, agregar una URL y ver sus Canales bajo el video; pulsación larga sobre un Canal para ocultarlo.

## Criterios de aceptación

- [x] E2E teléfono táctil: la fila `LISTA ▾` y ▲ ▼; hoja de Listas (agregar por URL válida e inválida, cambiar de Lista, eliminar con confirmación); pulsación larga con Favoritos / Ocultar; chip ★ Favoritos separado.
- [x] E2E puntero: *Listas* y *Ajustes* desde el panel; hover llena la fila; ✕ cierra.
- [x] Filas y botones de ≥ 44 px CSS; sin desbordes de la página; sin zoom por tamaño de fuente en los campos.
- [ ] Capturas del teléfono y del computador en el PR (hechas en `scratchpad/f3-07/`; se adjuntan al abrir el PR).
