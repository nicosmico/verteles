# 05 — Opciones del canal y Ocultar canales

**Tipo:** AFK · **Depende de:** 03 · **Issue:** [#53](https://github.com/nicosmico/verteles/issues/53)

## Qué construir

Pantalla: [`01b-tv-canal-opciones`](../../design/fase-3/01b-tv-canal-opciones.png).

- `domain/playlist/hidden.ts` (puro): Identidades de canal ocultas **por Lista**, en `Storage` (`hidden:<id>`).
- **Opciones del canal (televisor)**: con foco en un Canal, ▶ abre **★ Agregar a Favoritos / Quitar de Favoritos** y **Ocultar canal**; ◀ cierra el menú; Back cierra todo. Sin tecla amarilla. La pulsación larga de OK queda como atajo oculto para Favorito. **Back cierra todo y deja el video**; ◀ es el paso atrás.
- **Ocultar**: el Canal sale del Selector y del Zapping, y los números del control no saltan a él. **Su Número de canal no cambia** (huecos). Aviso "Canal oculto · Ajustes lo devuelve". Ocultar el Canal en pantalla no lo corta; el próximo Zapping parte de su posición.
- La ayuda de teclas del pie del Selector pasa a *OK ver · ▶ opciones · ◀ grupos · Back cerrar todo*.

Demo: ▶ sobre un Canal → Ocultar y ver que el Zapping pasa de largo.

## Criterios de aceptación

- [ ] Unit (TDD): ocultar y devolver; por Lista; efecto en Selector, Zapping y números; Número intacto; Canal oculto que desaparece de la Lista.
- [ ] E2E teclado: ▶ abre el menú, ◀ lo cierra; Favorito y Ocultar funcionan; el Zapping salta el Canal oculto; el número de un Canal oculto da "No existe"; Back cierra todo y deja el video desde cualquier capa.
- [ ] La pulsación larga de OK marca el Favorito sin abrir el menú.
- [ ] E2E Tizen: ▶ abre las Opciones del canal.
- [ ] La ayuda de teclas del Selector sigue en una sola línea.
