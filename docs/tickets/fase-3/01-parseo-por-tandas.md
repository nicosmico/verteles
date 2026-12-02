# 01 — Parseo por tandas

**Tipo:** AFK · **Depende de:** — · **Issue:** [#49](https://github.com/nicosmico/verteles/issues/49)

## Qué construir

Que cargar una Lista grande (miles de Canales) no congele el televisor. Hoy `importPlaylist` recorre todo el texto de una vez; con una Lista de miles de Canales, eso puede bloquear las teclas y el Banner.

- `importPlaylist` suma una versión **por tandas**: procesa ~200 entradas y cede el hilo (`MessageChannel` o `setTimeout`, inyectado) antes de seguir. Devuelve los mismos Canales, con las mismas reglas (Identidad de canal, Fuentes, Números).
- El filtro por País pasa a ser **opcional**: las Listas de otras fuentes no suelen traer la etiqueta `[CC]` en el nombre. La Lista de Chile lo sigue usando.
- `loadPlaylist` usa la versión por tandas y acepta cancelar la descarga (`AbortController`) y un tope de tamaño (p. ej. 10 MB).
- Fixture nuevo: una Lista de ejemplo grande (miles de entradas) generada por un script, no escrita a mano.
- Diagnóstico muestra el **tiempo de parseo** y el peor cuadro durante la carga de la Lista.

Demo: abrir la app con la Lista de Chile y ver en Diagnóstico el tiempo de parseo; el resultado es idéntico al de antes.

## Criterios de aceptación

- [x] Unit (TDD): mismo resultado que el parser actual con las Listas de ejemplo; cede el hilo con un planificador falso al menos una vez cada tanda; filtro por País opcional; descarga cancelada; Lista sobre el tope rechazada.
- [x] E2E: la app abre y sintoniza con la Lista de Chile igual que antes.
- [x] Diagnóstico muestra el tiempo de parseo y el peor cuadro durante la carga.
- [x] Sin lecturas de layout; el parser sigue siendo `domain/` puro, ES2020.
- [ ] **HITL (se mide en el ticket 09):** una Lista de miles de Canales sin cuadros > 100 ms.
