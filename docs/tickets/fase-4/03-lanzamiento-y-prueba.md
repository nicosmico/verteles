# 03 — Lanzamiento v0.5.0 y prueba en teléfonos

**Tipo:** HITL · **Depende de:** 01, 02 · **Issue:** pendiente

## Qué construir

Publicar `v0.5.0` con el workflow Release y probar con el dueño en teléfonos reales. Resultados en `docs/specs/fase-4-resultados.md` y roadmap actualizado.

## Criterios de aceptación

- [ ] Release `v0.5.0` publicado (web + Tizen) y la vista previa del PR abre y registra su worker.
- [ ] **HITL**:
  - Android con Chrome: se ofrece instalar, abre en ventana propia con el ícono (recorte *maskable* correcto) y sin barra del navegador;
  - iPhone con Safari: Compartir → Agregar a inicio, abre a pantalla completa con su ícono; confirmar la barra de estado (`black`) y que no tapa el contenido;
  - computador con Chrome o Edge: instalar y abrir en ventana propia;
  - modo avión: abre con la Lista guardada;
  - publicar una versión posterior y ver que llega en la siguiente apertura con red;
  - el televisor sigue abriendo igual (sin cambios).
- [ ] Decidir con el dueño la pregunta abierta 1 (botón *Instalar app*).
