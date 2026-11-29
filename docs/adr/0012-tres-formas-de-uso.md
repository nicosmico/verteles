# Una interfaz, tres formas de uso: control remoto, puntero y toque

Verteles se usa con control remoto (televisor) o teclado, con puntero (web en computador) y con toque (teléfono). Decidimos **una sola interfaz** que se adapta a la **forma de uso activa**, en vez de pantallas distintas por dispositivo. La forma de uso es la del último evento recibido (tecla, movimiento de puntero o toque). El televisor queda siempre en control remoto.

- **Control remoto / teclado**: sin botones en pantalla. Se navega con el gestor de foco (ADR-0008), que dibuja el foco ámbar.
- **Puntero**: al mover el mouse aparece una barra de controles (Canales, ▲▼, sonido, pantalla completa); se oculta, con el cursor, tras 3 s sin movimiento. El hover usa el mismo estilo que el foco.
- **Toque**: tocar el video muestra los controles; en vertical, la lista de Canales vive bajo el video. Se puede cambiar de Canal con los botones ▲▼ y la lista de Canales.
  - _Nota 29-11-2026 (decisión del dueño): antes también se podía deslizar ▲▼ sobre el video; ese gesto se quitó por molesto._

Toda acción existe en las tres formas (tabla en `docs/design/guia-visual.md`). Amplía ADR-0010.

## Consequences

- Cada pantalla nueva define su acción para las tres formas y tiene e2e de teclado y de teléfono táctil.
- La plataforma ya declara si admite puntero (`pointerInput`); la forma de uso activa es estado de la UI, no de la plataforma.
