# 10 — Probar otra fuente

**Tipo:** AFK · **Depende de:** 07 · **Issue:** [#98](https://github.com/nicosmico/verteles/issues/98)

## Qué construir

Una Fuente puede «funcionar» y mostrar algo que no es el Canal: rayas, barras de color, una pantalla fija. El sintonizador no puede notarlo (hay cuadros), así que el espectador necesita saltarla él mismo, y la app debe recordarlo.

- **Opciones del canal** suma **«Probar otra fuente (2 de 3)»**, solo para el Canal que está en pantalla y solo si tiene 2 o más Fuentes. El número dice qué Fuente se va a probar. En los demás Canales y en uno de una sola Fuente, la opción no aparece.
- Al elegirla:
  - se cierra el Selector (o la hoja del teléfono);
  - el Canal se sintoniza desde la Fuente siguiente a la que se está viendo;
  - si esa falla, sigue con las demás y da la vuelta; la que se estaba viendo queda al final;
  - un aviso corto dice «Fuente 2 de 3».
- La que llega a su primer cuadro queda como **Fuente recordada** (ticket 07), así que la próxima vez el Canal abre directo con ella. Si después falla, se olvida, como hoy.
- `domain/playback` (puro): el sintonizador acepta desde qué Fuente empezar y da la vuelta. El estado sigue diciendo qué Fuente se prueba, para «Conectando (n/m)».
- Funciona igual en las tres formas de uso:
  - **TV:** mantener OK sobre el Canal en el Selector.
  - **Computador:** clic derecho o mantener sobre la fila.
  - **Teléfono:** mantener la fila, en la hoja de Opciones del canal.
- Lleva un ícono simple (dos flechas que se cruzan), dibujado en SVG como los demás.

Demo: un Canal con tres Fuentes, la primera «funciona» pero no es la buena. En Opciones del canal, «Probar otra fuente (2 de 3)» pasa a la segunda, y al volver a sintonizar el Canal abre directo con la segunda.

## Criterios de aceptación

- [ ] Unit (TDD): sintonizar desde la Fuente n prueba n, n+1… y da la vuelta hasta la anterior a n. Si todas fallan, es «Canal no disponible». El estado informa la Fuente correcta.
- [ ] Unit (TDD): la opción aparece solo para el Canal en pantalla con 2 o más Fuentes, y su número es el de la Fuente siguiente (de la última vuelve a la 1).
- [ ] E2E web (TV y teléfono, Chromium y WebKit): con la primera Fuente «buena pero equivocada», la opción pasa a la segunda. El aviso se ve. Al resintonizar abre con la segunda (Fuente recordada).
- [ ] E2E: un Canal de una sola Fuente, y otro Canal que no está en pantalla, no muestran la opción.
- [ ] Sin cambio en el Zapping ni en la apertura; el bundle de Tizen sigue bajo su presupuesto.

## Notas

- Nace de TVN: su Fuente oficial en Alplox mostraba solo rayas (se excluyó con `excluirFuentes`), pero cualquier Fuente puede hacer lo mismo mañana sin que la tarea diaria lo note.
