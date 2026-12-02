# 02 — Agregar una Lista por URL y cambiar de Lista (televisor)

**Tipo:** AFK · **Depende de:** 01 · **Issue:** [#50](https://github.com/nicosmico/verteles/issues/50)

## Qué construir

La rebanada central de la fase, con control remoto: agregar una Lista por URL y verla. Pantallas: [`01-tv-selector`](../../design/fase-3/01-tv-selector.png), [`02-tv-listas`](../../design/fase-3/02-tv-listas.png), [`03-tv-agregar`](../../design/fase-3/03-tv-agregar.png) y [`04-tv-agregar-error`](../../design/fase-3/04-tv-agregar-error.png).

- **Registro de Listas** (`domain/playlist/library.ts`, puro): Listas guardadas (`id` = URL, nombre), Lista activa, agregar y activar, máximo 10. En `Storage` (`playlists`, `activePlaylist`). Sin registro, es `[CHILE]` activa: quien ya tenía la app no pierde nada.
- **Selector**: la columna izquierda pasa a *★ Favoritos* (por ahora, el atajo de siempre), divisor, el nombre de la Lista activa como título pequeño con sus Grupos, y al fondo *Listas* y *Ajustes* (*Ajustes* sigue deshabilitado hasta el ticket 06).
- **Mis Listas**: *Listas* + OK abre un panel que ocupa **todo el panel del Selector** (sin columna izquierda), con las Listas guardadas (`ACTIVA`, cantidad de Canales) y **+ Agregar lista**. ◀ vuelve al Selector; Back cierra todo y deja el video. Pie de pantalla: *Back Cerrar todo*.
- **Elegir una Lista**: OK la activa y **sintoniza su Canal 1** de inmediato; el Alcance del Zapping vuelve a *Todos*.
- **Agregar lista**: panel completo con campo de URL y nombre. El campo abre el teclado en pantalla del televisor (o acepta un teclado conectado). El nombre se propone desde la URL (`domain/playlist/name.ts`, puro) y es editable. Valida `http(s)`, no repetida, tope de tamaño, cancelable y que traiga al menos un Canal. En el formulario, Back primero cierra el teclado en pantalla y luego cancela y vuelve a Listas (pie: *Back Cancelar*). Si falla: "No se pudo descargar la lista" o "El archivo no es una lista M3U", sin guardar. Mientras descarga, `DESCARGANDO…`.
- **Se valida en el televisor** (o en un emulador) que el `<input>` recibe foco con el control y abre el teclado en pantalla; el resultado queda anotado en la spec. Si no aparece el teclado, se avisa al dueño antes de seguir.
- La app reabre en la Lista activa (copia guardada primero, como en la fase 1). Diagnóstico muestra la Lista activa.

Demo (televisor o teclado en la web): OK → Listas → + Agregar lista → pegar la URL → los Canales de esa Lista en el Selector, el Canal 1 sonando, y al reabrir sigue ahí.

## Criterios de aceptación

- [x] Unit (TDD): `library` (agregar, activar, tope de 10, migración desde el estado sin registro); nombre propuesto; validación de URL (esquema, vacía, repetida, sin Canales); Alcance de Zapping al cambiar de Lista.
- [x] E2E (Listas de ejemplo servidas localmente): agregar por URL, queda activa y sintoniza su Canal 1, se recuerda al reabrir; URL caída y archivo que no es M3U muestran su error y no guardan nada.
- [x] Back en Mis Listas cierra todo y deja el video; ◀ vuelve al Selector; en Agregar lista, Back cierra el teclado y luego cancela y vuelve a Listas sin perder nada por accidente; los pies dicen "Back Cerrar todo" / "Back Cancelar".
- [x] E2E Tizen: *Listas* abre Mis Listas y el campo de URL abre el teclado del televisor.
- [x] Mis Listas y Agregar lista no entran al JS inicial.

## Notas de implementación

- **Tizen:** el build de Tizen es un solo script `iife` (`inlineDynamicImports`), así que ahí las vistas de Listas van dentro del bundle (38,7 KiB gzip en total, bajo el presupuesto de 60). En la web son un trozo aparte (`ListsViews`) y el JS inicial queda en 31 KiB.
- **Teclado del televisor:** el E2E Tizen comprueba que el `<input>` recibe foco, que lo escrito llega a la app y que los dígitos no cambian de Canal. Que el televisor real **abra su teclado en pantalla** al pulsar OK sobre el campo solo se puede ver en el equipo (ticket 08, HITL); la app no intercepta OK en un campo para dejárselo al sistema.
- **OK sobre la Lista ya activa** vuelve al Selector sin volver a sintonizar (no hace perder el Canal que se está viendo por un OK sin querer).
