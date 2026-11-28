# 03 — Pantalla Ver TV y Banner de canal

**Tipo:** AFK · **Depende de:** 01, 02

## Qué construir

La pantalla principal que reemplaza al spike: video a pantalla completa, sintoniza el último Canal (o el 1), Zapping con CH± / ▲▼, y el **Banner de canal** del diseño (logo o inicial, Grupo traducido con línea ámbar, `Número NOMBRE` en Big Shoulders, estado). Estados *Conectando… · Fuente n de m* y *Canal no disponible*. Pastilla "Back · Presiona otra vez para salir". Ayuda de teclas en el televisor. Diagnóstico como capa con tecla azul / F4 / `?`.

- `domain/playlist/groupLabel.ts`: traducción de Grupos.
- `ui/tv/bannerVisibility.ts`: visible 4 s tras sintonizar, abrir u OK; permanente mientras conecta o no está disponible.

**De la revisión del ticket 01:** las fuentes propias no traen `● ○ ▲ ▼`. Dibujar el punto de "En vivo", el círculo de "Conectando…" y las flechas de la ayuda de teclas como elementos (CSS o SVG inline), no como caracteres. Borrar `src/ui/playback/Playback.module.css` del spike, que aún usa el color viejo y peso 700.

## Criterios de aceptación

- [ ] Unit (TDD): `groupLabel`; `bannerVisibility` con reloj falso.
- [ ] E2E: CH+ actualiza el Banner al instante; el Banner se oculta a los 4 s; Canal no disponible lo mantiene; Back dos veces sale; F4 abre Diagnóstico; reabre en el último Canal.
- [ ] E2E Tizen: arranca en Ver TV; tecla azul (406) abre Diagnóstico.
- [ ] Las pantallas del spike (Reproducción, Lista 2000, leyenda de colores) ya no existen; el gestor de foco y la lista virtualizada se conservan para la fase 2.
