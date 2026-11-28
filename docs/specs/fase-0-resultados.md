# Fase 0: resultados en el televisor

Mediciones de las hipótesis de la [spec](fase-0-prueba-de-concepto.md) en el televisor real (Samsung QN50QEF1AGXZS). Completa la tabla siguiendo la guía de abajo; con eso se cierra el ticket 10 y se decide si la fase 1 sigue tal cual.

## Resultados

| # | Hipótesis | Umbral | Medido | ¿Cumple? |
|---|---|---|---|---|
| H1 | Instalación reproducible | Un comando desde un clon limpio | `npm run tizen:deploy` compiló, firmó, instaló y abrió la app (SDK de la extensión Tizen de VS Code: `tz pack` + `sdb`) | ✅ |
| H2 | Todas las teclas llegan | ↑↓←→, OK, Back, CH±, Play/Pause, 0–9, colores | Todas llegan (flechas, OK, CH±, Play/Pausa, colores y números) | ✅ |
| H3 | Zapping rápido | Mediana < 1,5 s (10 Zappings) | **Mediana de 10: 870 ms** (Canales 7–17). Video con AVPlay y la página transparente encima. El respaldo de Fuentes funcionó: el Canal 17 probó sus 3 Fuentes antes de quedar como Canal no disponible | ✅ |
| H4 | Lista de Chile en el televisor | Sin errores; procesamiento < 100 ms | 106 Canales · 188 Fuentes · descarga 633 ms · **procesamiento 80 ms** | ✅ (justo) |
| H5 | Lista fluida | ≥ 50 FPS promedio; ningún cuadro > 100 ms | Manteniendo ↓: **56 FPS · peor cuadro 33 ms**, con nombres y logos visibles | ✅ |
| H6 | Persistencia | Sobrevive a cerrar la app y a apagar el televisor | *Aperturas* pasó de 1 a 2 tras un reinicio completo del televisor | ✅ |
| H7 | Arranque rápido | < 3 s hasta poder usarla; JS inicial < 60 KiB | *Arranque* 776 ms · JS inicial Tizen 14,7 KiB | ✅ |

**Datos del televisor** (Diagnóstico, 28-11-2026): versión 0.1.0 · Tizen **9.0** · Chromium **120.0.6099.5** · QN50QEF1AGXZS · firmware T-RSLFUABC-0090-1300.9 · 1920×1080 @1x · CPU **armv7** (32 bits, según `sdb capability`).

**Observaciones**

- El procesamiento de la Lista (80 ms para 247 entradas, ~0,3 ms por entrada) escalaría a cientos de ms con listas de miles de canales: optimizar el parser antes de la fase 3 (catálogo iptv-org).
- La mediana de Zapping y el medidor de FPS se reinician al cambiar de pantalla, y la mediana solo cuenta Canales que llegan a reproducir. En la fase 1 conviene registrar también los fallos.
- En el televisor se veían los botones táctiles "Canal anterior / siguiente" de Reproducción. Corregido: la plataforma declara si hay entrada por toque o puntero (`pointerInput`), y en Tizen no se muestran.

**Canales de Chile que muestran video:** la mayoría de los Canales 7 a 17; el 17 (Canal Sur Patagonia) no, con sus 3 Fuentes caídas.

**Veredicto (28-11-2026): seguir con la fase 1 tal cual.** Las 7 hipótesis se cumplen en el televisor real (Tizen 9.0, armv7), y SolidJS, el gestor de foco propio y AVPlay quedan confirmados (ADR-0007, ADR-0008). Ajustes que entran al plan:

- **Antes de la fase 3:** optimizar el parser M3U. 80 ms para 247 entradas no escala a listas de miles de Canales.
- **En la fase 1:** las mediciones de Zapping registran también los fallos y no se reinician al cambiar de pantalla.
- **Operación:** el televisor solo acepta la IP del computador configurada en *Host PC IP*. Si cambia la IP del computador, hay que actualizarla (ver `docs/tizen.md`).

## Guía de la sesión (≈ 1 hora)

Antes, una sola vez: pasos 1 a 4 de [`docs/tizen.md`](../tizen.md) (Tizen Studio, modo desarrollador, certificado y `.env.local`).

1. **H1 · Instalar.** En un clon limpio: `git checkout v0.1.0 && npm ci && VERTELES_VERSION=0.1.0 npm run tizen:deploy`. Anota si funcionó sin pasos manuales y cualquier error. La app abre en **Diagnóstico**.
2. **Datos del televisor.** Anota Versión, Tizen, Chromium, Modelo, Firmware y Resolución.
3. **H4 · Lista.** Anota la fila *Lista de Chile*: Canales, Fuentes, descarga y procesamiento.
4. **H2 · Teclas.** Presiona cada tecla de la tabla y mira *Última tecla*: debe decir su nombre (por ejemplo `ChannelUp (427)`). Anota cualquiera que no llegue o que haga otra cosa (por ejemplo, abrir un menú del televisor). Al final, Back dos veces debe cerrar la app.
5. **H7 · Arranque.** Abre la app tres veces desde el ícono, cronometrando hasta ver Diagnóstico. Anota los tres tiempos y el valor de *Arranque*.
6. **H6 · Persistencia.** *Aperturas* debe haber subido con cada apertura. Apaga el televisor por completo (desenchufado 10 s), enciéndelo, abre la app: debe seguir subiendo.
7. **H3 · Zapping.** Tecla **verde** (Reproducción). Haz CH+ diez veces, esperando a ver imagen en cada canal, y anota la *mediana* que aparece. Cuenta cuántos de los primeros 20 canales muestran video y cuántos quedan en *Canal no disponible*.
8. **H5 · Lista.** Tecla **amarilla** (Lista 2000). Mantén ↓ presionado unos 10 s y anota *FPS* y *peor cuadro*.

Si algo falla o se ve raro, una foto de la pantalla sirve más que una descripción.
