# Formato de imagen

## Problema

Hay Canales que llegan en 16:9 dentro de un cuadro 4:3 (con franjas negras a los lados y arriba), y otros con franjas que el espectador preferiría recortar. Hoy el video siempre se muestra como llega.

## Solución

Tres formatos por Canal: **Original** (como llega, hoy), **Estirar** (llena de borde a borde, deforma) y **Zoom** (llena conservando proporciones, recorta). Se recuerda por Canal y se aplica cada vez que se sintoniza. Se cambia desde Opciones del canal (las tres formas de uso) y, en el control remoto, con la **tecla verde**, que muestra la pastilla `Formato: Estirar`.

## Historias

- Como espectador, cambio el formato de un Canal y lo veo de inmediato si es el que estoy viendo.
- Como espectador, el Canal que arreglé queda así la próxima vez; los demás siguen Originales.
- Como espectador con control remoto, la tecla verde me ahorra abrir el Selector.

## Decisiones de implementación

- **Dominio** (`domain/picture/imageFormat.ts`): tipo, ciclo, lectura validada y consulta por Canal. Se guarda en `format:<idLista>` como `{ <Identidad de canal>: 'stretch' | 'zoom' }`; Original no se guarda.
- **Plataforma**: `Player.setFormat(format)`, que se conserva entre sintonías (se fija antes de sintonizar).
  - Web: el `<video>` queda siempre ajustado (`object-fit: contain`) y una escala (`transform`) lo convierte en Estirar o Zoom; el recuadro del video recorta lo que sobra. No se usa `object-fit: fill/cover` porque Safari en iPhone (también bajo Chrome) no redibuja el video cuando cambia en vivo.
  - Tizen: `webapis.avplay.setDisplayMethod`: `PLAYER_DISPLAY_MODE_LETTER_BOX` / `PLAYER_DISPLAY_MODE_FULL_SCREEN` / `PLAYER_DISPLAY_MODE_CROPPED_FULL_SCREEN` (llena recortando, conserva proporciones). Con `try/catch`: un modelo que no tenga un modo vuelve a letterbox en vez de fallar el Canal. **Por confirmar en el televisor** (HITL).
- **UI**: `TvScreen` lee `format:<id>` una vez por Lista (al sintonizar un Canal suyo) y lo aplica antes de `tune`. Opciones del canal suma `format` (también dentro de Favoritos); elegirlo no cierra el menú ni la hoja. Un Favorito de otra Lista usa el formato de su Lista. Eliminar una Lista borra su `format:<id>`.
- **Tecla verde**: ya estaba en la tabla de teclas de Tizen (404, `ColorF1Green`); en el teclado, F2. Cicla el Canal en pantalla, también con el Selector abierto.

## Decisiones de testing

- Unitarios: ciclo, validación de lo guardado, consulta por Canal (`imageFormat.test.ts`), opciones del menú (`selectorModel.test.ts`).
- e2e web: Opciones → Formato cicla y la imagen cambia de verdad (captura de un video 4:3 con bandas: franjas a los lados en Original, banda superior visible en Estirar, recortada en Zoom); persiste tras recargar; otro Canal sigue Original; tecla F2; hoja del teléfono (corre también en WebKit).
- e2e Tizen: tecla verde (404) y las llamadas a `setDisplayMethod` del AVPlay simulado, incluida la restitución al volver al Canal.

## Fuera de alcance

Formatos 4:3 / 16:9 forzados, formato por Lista o global, y guardar el formato en la copia de Favoritos.
