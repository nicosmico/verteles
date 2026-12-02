# 05 — Opciones del canal y Ocultar canales

**Tipo:** AFK · **Depende de:** 03 · **Issue:** [#53](https://github.com/nicosmico/verteles/issues/53)

## Qué construir

Pantalla: [`01b-tv-canal-opciones`](../../design/fase-3/01b-tv-canal-opciones.png).

- `domain/playlist/hidden.ts` (puro): Identidades de canal ocultas **por Lista**, en `Storage` (`hidden:<id>`).
- **Opciones del canal (televisor)**: con foco en un Canal, ▶ abre **★ Agregar a Favoritos / Quitar de Favoritos** y **Ocultar canal**; ◀ cierra el menú; Back cierra todo. Sin tecla amarilla. La pulsación larga de OK queda como atajo oculto para Favorito. **Back cierra todo y deja el video**; ◀ es el paso atrás.
- **Ocultar**: el Canal sale del Selector y del Zapping, y los números del control no saltan a él. **Su Número de canal no cambia** (huecos). Aviso "Canal oculto · Recupéralo en Ajustes". Ocultar el Canal en pantalla no lo corta; el próximo Zapping parte de su posición.
- La ayuda de teclas del pie del Selector pasa a *OK ver · ▶ opciones · ◀ grupos · Back cerrar todo*.

Demo: ▶ sobre un Canal → Ocultar y ver que el Zapping pasa de largo.

## Criterios de aceptación

- [x] Unit (TDD): ocultar y devolver; por Lista; efecto en Selector, Zapping y números; Número intacto; Canal oculto que desaparece de la Lista.
- [x] E2E teclado: ▶ abre el menú, ◀ lo cierra; Favorito y Ocultar funcionan; el Zapping salta el Canal oculto; el número de un Canal oculto da "No existe"; Back cierra todo y deja el video desde cualquier capa.
- [x] La pulsación larga de OK marca el Favorito sin abrir el menú.
- [x] E2E Tizen: ▶ abre las Opciones del canal.
- [x] La ayuda de teclas del Selector sigue en una sola línea.

## Decisiones de implementación

- **Número de un Canal oculto** (teclas 0–9): da "No existe el canal N", igual que cualquier número sin Canal; es lo menos sorprendente y lo que pide el criterio. Los demás números no cambian.
- **Favoritos de un Canal oculto**: el Favorito **se queda** y sigue viéndose en Favoritos y en su Zapping. Favoritos es la Lista que el espectador armó marcando a mano; ocultar es "sácalo de esta Lista". Además Favoritos se reproduce desde su copia sin cargar la Lista de origen, y no se mezcla con los Canales ocultos de otras Listas.
- **Menú en Favoritos**: ▶ sobre un Favorito ofrece solo *Quitar de Favoritos* (ocultar se hace desde la Lista de origen, que puede no ser la activa).
- **Menú**: ▲▼ se mueve en él, OK elige y cierra el menú (el aviso confirma), ◀ lo cierra, Back cierra todo. El menú aparece junto a la fila, bajo ella, o sobre ella cerca del final de la ventana; se coloca por posición de fila, sin medir el DOM.
- **Ocultar con el Selector abierto**: la fila conserva su posición y pasa a tener el siguiente Canal (huecos en los números); un Grupo que se queda sin Canales sale de la columna de Grupos.
- **Ocultar el Canal en pantalla** no lo corta; su `index` en el Zapping se conserva, así que CH+ va al que ocupó su lugar y CH− al anterior.
- **Ajustes (ticket 06)**: `domain/playlist/hidden.ts` expone `hiddenChannels(canales, ocultos)` (los ocultos que siguen en la Lista, en su orden) y `unhideChannel(ocultos, clave)`; se guardan en `hidden:<id de Lista>`. Un Canal oculto que desaparece de la Lista no estorba, y reaparece oculto si la Lista lo vuelve a traer.
- La ayuda de teclas deja de mostrar *Mantener OK Favorito* (atajo oculto) y el Favoritos vacío dice "Pulsa ▶ sobre un canal y elige Agregar a Favoritos."
