# 10 — Fuera de vivo y volver al vivo

**Tipo:** AFK · **Depende de:** 03 · **Issue:** pendiente de crear · **Estado:** propuesto, acotado por el dueño

## Problema

Al salir de la app y volver, el video sigue desde donde quedó, atrasado respecto a la señal en vivo, pero el Banner sigue diciendo "En vivo".

## Qué pidió el dueño (29-11-2026)

No le interesa *cuánto* atrás va el video. Solo quiere:
- que se vea que **ya no va en vivo**;
- y que **al tocar ese mismo estado** (o con OK en el TV) se vuelva al vivo.

## Propuesta (por confirmar los detalles al implementar)

- **Estados del Banner:**
  - *En vivo*.
  - *Fuera de vivo* (o similar), cuando el video no está al día. Se puede tocar y vuelve al vivo.
  - *Cargando…*, cuando el video se detiene esperando datos.
  - *Sin señal*, cuando se cortó: reintenta con las Fuentes y, si ninguna responde, pasa a *Canal no disponible*.
- **Al volver a la app:** saltar al vivo solo (web: `visibilitychange` → ir al final de lo cargado; TV: volver a sintonizar).
- **TV:** detectar el atraso con AVPlay es más difícil; ahí basta con volver a sintonizar al regresar, más *Cargando…* y *Sin señal*.
