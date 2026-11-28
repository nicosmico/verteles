# Fase 1: resultados en el televisor

Mediciones de los criterios de salida de la [spec](fase-1-ver-tv.md) en el televisor real (Samsung QN50QEF1AGXZS), con Diagnóstico (tecla azul). Sesión del 28-11-2026, versión **0.2.0**.

## Criterios de salida

| Criterio | Umbral | v0.2.0 | ¿Cumple? |
|---|---|---|---|
| Zapping (tecla → primer cuadro) | Mediana < 1,5 s | **Mediana de 9: 1152 ms** | ✅ |
| Feedback del Banner | Cambia en el mismo cuadro de la tecla | El Banner cambia al instante, antes del video | ✅ |
| Apertura con Lista guardada → video | < 2 s al primer cuadro del último Canal | **2203 ms** y **1835 ms** (dos aperturas) | ⚠️ en el límite → ticket 07 |
| JS inicial | < 60 KiB gzip | 18,0 KiB (Tizen) | ✅ |

**Otros datos de Diagnóstico**

- **Arranque** (hasta la interfaz lista), con Lista guardada: **544 ms** y **376 ms**. En la fase 0 fueron 776 ms.
- **Primera apertura**, justo después de reiniciar el televisor e instalar, sin Lista guardada: Arranque 4050 ms y Apertura → video 13 905 ms. Incluye descargar la Lista y es un caso en frío; no cuenta para los criterios.
- **Televisor**: Tizen 9.0 · Chromium 120.0.6099.5 · firmware T-RSLFUABC-0090-1300.9 · 1920×1080 @1x.

**Revisión del dueño del televisor**: todas las pruebas funcionan. Se lee bien desde el sillón, el ícono nuevo aparece en la fila de apps y Back muestra la pastilla de salida.

## Análisis de la apertura

*Apertura → video* varía entre 1,8 y 2,2 s de una apertura a otra, así que queda justo en el límite. La de 2203 ms se reparte así:

- Unos 1150 ms son de AVPlay: es lo mismo que mide el Zapping.
- Unos 1050 ms son de la app antes de sintonizar, todo en serie: cargar la página, abrir Storage, leer y procesar la Lista guardada, montar Ver TV y leer el último Canal.

El ticket 07 ataca la segunda parte. El último Canal se guarda completo y se sintoniza apenas abre Storage, sin esperar la Lista.

## Operación

- Al cambiar de red, el computador y el televisor cambiaron de IP: el televisor pasó a `192.168.1.86`. Hubo que actualizar *Host PC IP*, reiniciar el televisor y **reiniciar el servidor `sdb`** del computador, que seguía usando la red anterior (`sdb kill-server`). Quedó anotado en `docs/tizen.md`.
