# Verteles — guía para agentes

App IPTV para televisores de bajos recursos. **Rendimiento en el televisor** es el criterio que decide los empates.

## Antes de trabajar

- Usa el vocabulario de `CONTEXT.md` en código, tests, commits y conversación. Si un término nuevo aparece o uno existente cambia, actualiza `CONTEXT.md` en el momento (skill `domain-modeling`).
- Lee los ADR de `docs/adr/` que toquen el área. Una decisión difícil de revertir y con alternativas reales se registra como ADR nuevo.

## Flujo de trabajo: spec → tickets → TDD

1. **Spec**: cada fase tiene una spec en `docs/specs/` con problema, solución, historias, decisiones de implementación, decisiones de testing y fuera de alcance.
2. **Tickets**: la spec se corta en tickets en `docs/tickets/<fase>/`, cada uno una *tracer bullet* vertical (atraviesa domain → platform → ui y se puede demostrar). Cada ticket declara tipo (**AFK**: lo cierra un agente; **HITL**: necesita a una persona, por ejemplo probar en el televisor), de qué tickets depende y sus criterios de aceptación.
   - **Issues de GitHub** para seguir el avance: una issue por fase (por ejemplo "Fase 1 · Ver TV (v0.2.0)") y una sub-issue por ticket, con su resumen, tipo, dependencias y criterios de aceptación como checklist. El archivo del ticket sigue siendo la fuente de verdad; la issue enlaza al archivo y el `README.md` de los tickets enlaza a la issue. Las issues las crea y actualiza el agente; marca las casillas a medida que se cumplen.
3. **TDD**: cada ticket se implementa con la skill `tdd` (red → green), con tests en los seams que declaran la spec y el ticket.
   - **Lo que se ve, no solo lo que se hace**: los e2e comprueban también el estado visible. Toda lista virtualizada pasa por `expectListFills` (inicio, medio y final, en cada forma de uso).
   - **Motores reales**: los flujos del teléfono corren también en WebKit (motor de Safari), no solo en Chromium.
   - **Revisión usando la app**: quien revisa recorre los flujos como el espectador (desplazarse, volver, girar el teléfono, abrir y cerrar) y adjunta capturas en movimiento, no solo de la pantalla recién abierta.
4. **PR y preview**: con `typecheck`, `test`, `build` y `test:e2e` en verde, se abre un PR por ticket, con `Closes #<issue>` para que la issue del ticket se cierre al mergear. El workflow `PR preview` publica la web en `https://nicosmico.github.io/verteles/pr-preview/pr-<n>/` y comenta el link; se adjuntan capturas en el PR.
5. **Merge**: solo con el visto bueno explícito del dueño del repo y el CI en verde. Después de mergear, la rama de trabajo se reinicia desde `main`.

Los Releases los crea el workflow `release` de GitHub Actions, no un push de tags.

## Delegación a subagentes

El agente principal **orquesta**: escribe specs y tickets, toma las decisiones de diseño, delega la implementación acotada en subagentes más baratos, revisa su trabajo (skill `code-review`) y hace los merges. Elige el modelo según la complejidad de la tarea delegada: **Sonnet** (esfuerzo alto) para trabajo mecánico o acotado, como búsquedas, cambios repetitivos, docs o revisar logs de CI; **Haiku** si es trivial; el modelo principal solo para diseño, depuración difícil o decisiones de arquitectura.

## Reglas de arquitectura

- Capas `domain/` → `platform/` → `ui/` (ADR-0005). `domain/` es TypeScript puro: sin Solid, sin DOM, sin `fetch`.
- La plataforma se elige al compilar; cada build incluye solo su adaptador.
- Todo el código y las dependencias deben correr en **Chromium 85 / ES2020** (ADR-0002).

## Reglas de rendimiento

- Anima solo `transform` y `opacity`.
- Los manejadores de teclas no leen layout (`getBoundingClientRect`, `offsetTop`, etc.); el foco es explícito (ADR-0008).
- Toda lista que pueda superar ~30 elementos se virtualiza.
- Las imágenes se piden y se muestran a su tamaño final, con `decoding="async"`.

## Convenciones

- **Habla con el usuario siempre en español**: mensajes, resúmenes, preguntas y descripciones de PR. Sin excepciones, aunque el contexto técnico esté en inglés.
- **Experiencia de usuario primero**: todo cambio y toda revisión se juzgan también como producto: que no sea extraño ni complejo para el espectador, que no pida pasos de más y que tenga sentido en las tres formas de uso. Las revisiones (`code-review`) lo incluyen como criterio.
- **Avisa antes de cambiar**: antes de cualquier cambio (código, docs, issues, PRs, merges, releases), explica en simple qué vas a hacer y espera el visto bueno del usuario. Un plan ya aprobado se sigue sin preguntar paso a paso; lo nuevo o distinto se vuelve a consultar.
- Docs en español. Código, identificadores y commits en inglés.
- Commits con Conventional Commits: `<tipo>(<ámbito>): <descripción>`.
