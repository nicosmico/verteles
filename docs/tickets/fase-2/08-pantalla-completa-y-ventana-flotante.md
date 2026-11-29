# 08 — Pantalla completa del video y Ventana flotante

**Tipo:** AFK · **Depende de:** 05 · **Issue:** [#42](https://github.com/nicosmico/verteles/issues/42) · **Estado:** aprobado, sin empezar (un subagente quedó a medias por el límite de uso; su trabajo no se guardó)

## Qué pidió el dueño (como en YouTube)

La app sigue igual (video arriba y lista abajo en el teléfono). Un botón pone **solo el video** en pantalla completa, y al salir todo vuelve a como estaba. Al minimizar, el video debería quedar flotando.

## Límites del navegador (aceptados por el dueño)

- En el teléfono, Safari y Chrome solo hacen flotar el video de una página **si estaba en pantalla completa** al salir. Fuera de pantalla completa, una página no puede hacerlo flotar sola al minimizar; la app de YouTube lo hace porque es una app instalada.
- En el computador, Chrome puede hacerlo flotar solo al cambiar de pestaña.

## Qué construir

- **Pantalla completa del video, no de la app:**
  - Android y computador: Fullscreen API sobre el contenedor del video, no sobre `document.documentElement`.
  - iPhone: `video.webkitEnterFullscreen()`, la pantalla completa propia de Safari. Hoy el botón está oculto en iPhone porque no hay Fullscreen API de página.
- **El Player web declara lo que puede hacer** (por ejemplo `features: { videoFullscreen, pictureInPicture }`) y la UI decide qué botones dibujar. El Player de Tizen no declara nada.
- **Botón "Ventana flotante"** (Picture-in-Picture), solo donde haya soporte (`document.pictureInPictureEnabled` o el modo de presentación de iOS). Va en la barra de puntero y en los controles táctiles, junto a pantalla completa. Su ícono es SVG.
- **Flotar solo, donde se pueda:** atributo `autopictureinpicture` en el `<video>`, y en Chrome la acción `enterpictureinpicture` de Media Session (dentro de try/catch).
- **Tizen:** sin cambios.

## Criterios de aceptación

- [ ] El botón de pantalla completa agranda solo el video en iPhone, Android y computador.
- [ ] "Ventana flotante" aparece solo donde hay soporte y lo activa.
- [ ] El `<video>` lleva `autopictureinpicture`.
- [ ] E2E, simulando lo que expone cada navegador con `addInitScript`:
  - iPhone llama a `webkitEnterFullscreen`;
  - con la API, el botón llama a `requestPictureInPicture`; sin la API no hay botón;
  - en el computador, `document.fullscreenElement` no es la página.
- [ ] Tizen sin botones nuevos.
