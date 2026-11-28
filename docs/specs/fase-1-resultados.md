# Fase 1: resultados en el televisor

Mediciones de los criterios de salida de la [spec](fase-1-ver-tv.md) en el televisor real (Samsung QN50QEF1AGXZS), con Diagnóstico (tecla azul). Sesión del 28-11-2026, versiones **0.2.0**, **0.2.1** y una versión de medición con el desglose de la apertura.

## Criterios de salida

| Criterio | Umbral | Medido | ¿Cumple? |
|---|---|---|---|
| Zapping (tecla → primer cuadro) | Mediana < 1,5 s | **Mediana de 9: 1152 ms** | ✅ |
| Feedback del Banner | Cambia en el mismo cuadro de la tecla | El Banner cambia al instante, antes del video | ✅ |
| Apertura con Lista guardada → la app pide el último Canal | < 1 s | **537, 629 y 564 ms** | ✅ |
| JS inicial | < 60 KiB gzip | 18,0 KiB (Tizen) | ✅ |

**Otros datos de Diagnóstico**

- **Arranque** (hasta la interfaz lista), con Lista guardada: **544 ms** y **376 ms**. En la fase 0 fueron 776 ms.
- **Primera apertura**, justo después de reiniciar el televisor e instalar, sin Lista guardada: Arranque 4050 ms y Apertura → video 13 905 ms. Incluye descargar la Lista y es un caso en frío; no cuenta para los criterios.
- **Televisor**: Tizen 9.0 · Chromium 120.0.6099.5 · firmware T-RSLFUABC-0090-1300.9 · 1920×1080 @1x.

**Revisión del dueño del televisor**: todas las pruebas funcionan. Se lee bien desde el sillón, el ícono nuevo aparece en la fila de apps y Back muestra la pastilla de salida.

## Análisis de la apertura

El criterio original era **< 2 s desde que se abre la app hasta el primer cuadro del último Canal**. Las mediciones:

| Versión | Apertura → video |
|---|---|
| 0.2.0 | 2203 y 1835 ms |
| 0.2.1 (ticket 07: sintoniza sin esperar la Lista) | 2061, 2035 y 1941 ms |
| Medición con desglose | 3771 ms = la app sintoniza a los **537 ms** + 3234 ms de video |
| | 2073 ms = **629 ms** + 1444 ms |
| | 3897 ms = **564 ms** + 3333 ms |

- **La parte de la app** es estable: pide el Canal entre 0,54 y 0,63 s, unos 100 ms después de que la interfaz está lista (*Arranque* 450–580 ms).
- **La parte del video** varía de 1,4 a 3,3 s con el mismo Canal: es AVPlay bajando el manifiesto y el primer segmento del servidor del Canal, que la app no controla.

**Decisión (28-11-2026, con el dueño del televisor):** el criterio pasa a medir solo la parte de la app (**< 1 s hasta pedir el Canal**), que se cumple. El tiempo del video queda para el **análisis de mejoras** al final del roadmap; una idea es ajustar el *buffering* inicial de AVPlay. Diagnóstico muestra ahora la apertura desglosada (`… ms · sintoniza a los … ms + … ms de video`).

**Veredicto: fase 1 cerrada.**

## Operación

- Al cambiar de red, el computador y el televisor cambiaron de IP: el televisor pasó a `192.168.1.86`. Hubo que actualizar *Host PC IP*, reiniciar el televisor y **reiniciar el servidor `sdb`** del computador, que seguía usando la red anterior (`sdb kill-server`). Quedó anotado en `docs/tizen.md`.
