# Fase 2: resultados en el televisor

Criterios de salida de la [spec](fase-2-navegar.md) medidos en el televisor real (Samsung QN50QEF1, Tizen 9) con Diagnóstico de la **v0.3.1** y confirmados por el dueño en la prueba del 03-12-2026 (v0.4.2 y v0.4.3, ver [fase 3](fase-3-resultados.md)).

## Criterios de salida

| Criterio | Umbral | Resultado | ¿Cumple? |
|---|---|---|---|
| Abrir el Selector | En el mismo cuadro en que se suelta OK | Abre al instante | ✅ |
| Recorrer el Selector con ▼ mantenido | ≥ 50 FPS; ningún cuadro > 100 ms | **60 FPS, peor cuadro 33 ms** | ✅ |
| Mantener OK | Marca Favorito sin abrir el Selector | Funciona | ✅ |
| Números del control | Saltan al Canal correcto | Funcionan | ✅ |
| JS inicial | < 60 KiB gzip | ~52 KiB (Tizen) | ✅ |

## Otros datos de Diagnóstico (v0.3.1)

- Arranque: 1039 ms.
- Apertura → video: 4299 ms (la app sintoniza a los 1179 ms; los 3120 ms restantes son de video).
- Zapping: mediana 1177 ms.
- El Zapping por Grupo funciona.

## Notas

La fase no tuvo release propio: `v0.3.0` se saltó y todo salió dentro de `v0.4.x`. El tiempo de video queda para el análisis de mejoras del [roadmap](../roadmap.md).

**Veredicto: fase 2 cerrada.**
