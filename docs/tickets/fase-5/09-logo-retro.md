# 09 — Logo retro: letras cortadas, punto y línea fina

**Tipo:** AFK · **Depende de:** — · **Issue:** [#96](https://github.com/nicosmico/verteles/issues/96) · **Estado:** pedido por el dueño (09-12-2026)

El dueño quiere un logo más retro, sin cambiar la fuente, las formas ni los colores. Eligió la opción **B** entre las variantes probadas en el hilo del proyecto (el panel oscuro y los colores de hoy).

## Qué construir

- **Ícono VTL** (logo, favicon, íconos de la app y del televisor): la parte baja de la sigla se corta con **tres franjas horizontales**, como los logos de TV y VHS de los 70 y 80, que se van ensanchando hacia abajo. La barra ámbar pasa a ser **una línea fina**. Se mantienen el punto de "en vivo", el panel `--color-bg`, el borde crema y la regla de tamaños chicos (a 48 px sin borde; a 32 px sin borde ni punto).
- **Logotipo VERTELES** (nuevo) para la pantalla de carga y la de error: el nombre completo en IBM Plex Mono Bold (la fuente de la sigla), con los mismos cortes, el punto y la línea fina. Va **abombado como el vidrio de una tele de tubo**: el centro se acerca al espectador y los bordes se curvan hacia atrás. No lleva panel. Reemplaza al ícono más el nombre en Big Shoulders; "TV en vivo" sigue debajo.
- Todo se dibuja con **trazos ya resueltos** (cortes y curvatura incluidos): ni fuentes, ni máscaras, ni filtros, sin costo en el televisor.
- Se rasterizan de nuevo los PNG (`node scripts/brand-icons.mjs`) y se actualizan `favicon.svg`/`favicon.png`, `docs/design/logo.svg`, `docs/design/icono-app.svg` y la guía visual.

## Criterios de aceptación

- [ ] E2E: la pantalla de carga y la de error muestran el logotipo VERTELES con su nombre accesible ("Verteles").
- [ ] El ícono VTL tiene los cortes y la línea fina en el logo, el favicon y los íconos de la app (Tizen, `icon-512`, `icon-192`, `apple-touch-icon`).
- [ ] El logotipo cabe y se lee en las tres formas de uso (televisor, teléfono vertical y horizontal), con capturas en el PR.
- [ ] La guía visual describe el logo nuevo y el logotipo.
