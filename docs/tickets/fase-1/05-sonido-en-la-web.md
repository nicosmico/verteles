# 05 — Sonido en la web

**Tipo:** AFK · **Depende de:** 03

## Qué construir

Cuando el navegador bloquea el autoplay con sonido, el video se reproduce en silencio (ya implementado en el Player web) y aparece la pastilla **"Toca para activar el sonido"**; un toque, clic o tecla activa el sonido y la oculta. El Player expone si está en silencio y permite activar el sonido.

## Criterios de aceptación

- [x] E2E: con autoplay bloqueado aparece la pastilla y un clic la quita; con sonido permitido no aparece.
- [x] En Tizen nunca aparece.

## Notas de implementación

- Contrato del Player (`src/platform/types.ts`): `onMutedChange(listener)` informa si el video está en silencio porque el navegador bloqueó el sonido, y `unmute()` lo activa. El Player web avisa `true` al caer al autoplay en silencio (ya existente) y `false` tras `unmute()`; si el navegador aún rechaza `play()`, vuelve a silenciar y la pastilla sigue. El Player de Tizen (AVPlay) nunca está en silencio: `unmute()` no hace nada y el listener no se llama.
- `src/ui/tv/SoundPill.tsx`: pastilla "Toca para activar el sonido" con parlante tachado en SVG inline. Un `pointerdown` o `keydown` en cualquier parte de la página (fase de captura) llama a `unmute()`. Los oyentes existen solo mientras haya silencio. `TvScreen` suma solo el signal, la suscripción y el componente.
- Ubicación: arriba a la derecha. Arriba a la izquierda va el Banner de canal; abajo van la ayuda de teclas y la pastilla de salida, y el aviso de sonido no debe taparlas. Solo anima `opacity` y `transform`. Oculta no recibe toques. No usa `role="status"` para no chocar con la pastilla de salida (los tests la buscan por ese rol).
- En Tizen nunca aparece: el Player no reporta silencio. `e2e/tizen.spec.ts` lo verifica.
- E2E (`e2e/sound.spec.ts`): el flag `--autoplay-policy=document-user-activation-required` **no es determinista** en el Chromium de Playwright, porque las páginas a veces arrancan con activación de usuario previa a cualquier gesto (`navigator.userActivation.hasBeenActive` ya en `true`). Por eso el archivo corre con `--autoplay-policy=no-user-gesture-required` (sonido permitido) y los tests de bloqueo simulan la política con un script de inicio: `play()` con sonido rechaza con `NotAllowedError` hasta el primer gesto real. Se repitió la suite 8 veces sin fallas.
- Playwright no puede hacer `click()` sobre la pastilla porque el propio clic la oculta a mitad de la acción; el test hace clic con el mouse en su centro.

### Integración con el ticket 04 (agente principal)

- El contrato del Player separa dos cosas: `onSoundBlockedChange` (el navegador bloqueó el sonido → pastilla) y `setMuted` (el espectador silencia o activa; activar también levanta el bloqueo si viene de un gesto). Reemplaza a `onMutedChange` / `unmute` de la primera versión.
- La barra de puntero (ticket 04) suma el botón **Silenciar / Activar sonido**, como pide la spec (▲▼, sonido, pantalla completa). En el teléfono vertical queda junto a pantalla completa en la esquina del video.
- La escucha global de gestos de `SoundPill` ignora el botón de sonido (`data-sound-toggle`): si no, un mismo clic activaba y volvía a silenciar.
- E2E: el botón silencia y activa sin mostrar la pastilla; con el sonido bloqueado, el botón lo activa y la pastilla se va.
