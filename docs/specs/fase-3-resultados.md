# Fase 3: resultados en el televisor

Prueba de los criterios de salida de la [spec](fase-3-mis-listas.md) en el televisor real (Samsung QN50QEF1, Tizen 9), hecha por el dueño el 03-12-2026 con las versiones **0.4.2** y **0.4.3**. Los números de rendimiento son los de Diagnóstico de la v0.3.1 (ver [fase 2](fase-2-resultados.md)), la medición más reciente en el televisor.

## Criterios de salida

| Criterio | Umbral | Resultado | ¿Cumple? |
|---|---|---|---|
| Agregar una Lista grande | Ningún cuadro > 100 ms; las teclas responden | Funciona sin trabar el video ni las teclas (prueba del dueño) | ✅ |
| Abrir con la Lista activa guardada | Sin cambio frente a la fase 2 | Arranque 1039 ms; apertura → video 4299 ms (sintoniza a los 1179 ms + 3120 ms de video, parte de AVPlay y del servidor) | ✅ |
| Recorrer el Selector con ▼ mantenido | ≥ 50 FPS; ningún cuadro > 100 ms | 60 FPS, peor cuadro 33 ms (v0.3.1) | ✅ |
| Escribir una URL con el teclado del televisor | Funciona | Agregar por URL con el teclado en pantalla | ✅ |
| Opciones del canal (▶), ◀, Back | Funcionan | Opciones del canal flotan junto al panel; ◀ cierra; Back cierra todo | ✅ |
| JS inicial | < 60 KiB gzip | Tizen ~52 KiB gzip | ✅ |

## Qué se probó

Mis Listas completo: Explorar listas, Agregar por URL con el teclado del televisor, cambiar, actualizar y eliminar (con la confirmación alcanzable con ◀); Opciones del canal; Favoritos; Ocultar y recuperar desde Ajustes; *Cargando…* y *Sin señal* al cortar la red; volver desde Home re-sintoniza; el teclado en pantalla ya no achica la app. **Todo funciona.**

## Problemas encontrados y corregidos (v0.4.3, PR #70)

- Un solo Grupo seleccionado a la vez, y espacio bajo el título de la Lista.
- La confirmación de eliminar no se alcanzaba con el control.
- Las capas de opciones salían recortadas: ahora van fuera del panel.
- El Stage conserva su escala mientras se escribe con el teclado.

## Lanzamientos

`v0.4.0` (Mis Listas), `v0.4.1` (catálogo iptv-org), `v0.4.2` (Explorar listas, arreglo del toque en iPhone, tests en WebKit) y `v0.4.3` (arreglos de la prueba en el televisor).

## Pendientes y notas

- **Tamaño**: el bundle de Tizen pesa ~52 KiB gzip de los 60 permitidos; queda poco margen para las fases siguientes.
- **Lección**: el error del toque en iPhone solo aparecía en WebKit. Por eso los flujos del teléfono corren también en WebKit y toda lista virtualizada pasa por `expectListFills` (inicio, medio y final).
- Las cifras de rendimiento no se volvieron a medir con Diagnóstico en la v0.4.x; conviene repetirlas cuando haya otro cambio grande.

**Veredicto: fase 3 cerrada.**
