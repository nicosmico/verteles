# 08 — Pantalla completa del video y Ventana flotante

**Tipo:** AFK · **Depende de:** 05 · **Issue:** [#42](https://github.com/nicosmico/verteles/issues/42) · **Estado:** implementado en la rama, falta PR

## Qué pidió el dueño (como en YouTube)

La app sigue igual (video arriba y lista abajo en el teléfono). Un botón pone **el video** en pantalla completa: se ve solo el video, y al tocar o mover el mouse aparecen los mismos Controles y el Banner de canal, que se ocultan solos. Al salir todo vuelve a como estaba. Al minimizar, el video debería quedar flotando.

## Límites del navegador (aceptados por el dueño)

- En el teléfono, Safari y Chrome solo hacen flotar el video de una página **si estaba en pantalla completa** al salir. Fuera de pantalla completa, una página no puede hacerlo flotar sola al minimizar; la app de YouTube lo hace porque es una app instalada.
- En el computador, Chrome puede hacerlo flotar solo al cambiar de pestaña.

## Qué construir

- **Pantalla completa del video, no de la app:**
  - Android y computador: Fullscreen API sobre el lienzo de la app (`[data-fullscreen-root]`, el viewport del Stage), no sobre `document.documentElement`: así el Banner, los Controles y el Selector de canales siguen funcionando, y el lienzo mantiene su escala. En vertical (teléfono) se oculta la lista y los botones grandes, y el video ocupa todo el alto.
  - iPhone: `video.webkitEnterFullscreen()`, la pantalla completa propia de Safari. Hoy el botón está oculto en iPhone porque no hay Fullscreen API de página.
- **El Player web declara lo que puede hacer** (por ejemplo `features: { videoFullscreen, pictureInPicture }`) y la UI decide qué botones dibujar. El Player de Tizen no declara nada.
- **Botón "Ventana flotante"** (Picture-in-Picture), solo donde haya soporte (`document.pictureInPictureEnabled` o el modo de presentación de iOS). Va en la barra de puntero y en los controles táctiles, junto a pantalla completa. Su ícono es SVG.
- **Flotar solo, donde se pueda:** atributo `autopictureinpicture` en el `<video>`, y en Chrome la acción `enterpictureinpicture` de Media Session (dentro de try/catch).
- **Tizen:** sin cambios.

## Criterios de aceptación

- [x] El botón de pantalla completa agranda el video en iPhone, Android y computador; en pantalla completa los Controles y el Banner aparecen al tocar o mover el mouse y se ocultan solos.
- [x] "Ventana flotante" aparece solo donde hay soporte y lo activa.
- [x] El `<video>` lleva `autopictureinpicture`.
- [x] E2E, simulando lo que expone cada navegador con `addInitScript`:
  - iPhone llama a `webkitEnterFullscreen`;
  - con la API, el botón llama a `requestPictureInPicture`; sin la API no hay botón;
  - en el computador, `document.fullscreenElement` no es la página sino el lienzo con los Controles y el Banner dentro; tras mover el mouse, "Salir de pantalla completa" sale y ▲▼ cambian de canal.
- [x] Tizen sin botones nuevos.
