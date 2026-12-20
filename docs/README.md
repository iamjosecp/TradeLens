# TradeLens — diseño aprobado V1

Abre `prototype.html` en un navegador de escritorio para revisar el prototipo interactivo. El diseño corresponde a la tercera iteración aprobada el 18/12/2026; no se incluyen las versiones descartadas para no confundir a Codex.

- `DESIGN.md`: guía visual y funcional para llevar al repositorio de TradeLens (se sugiere `docs/design/DESIGN.md`).
- `prototype.html`: demostración con navegación, filtros, selector de idioma, tema, cuatro vistas y datos simulados. Las visualizaciones emplean D3 y geometrías geográficas de ejemplo, no llamadas HTTP reales. Algunos iconos pueden depender de recursos externos si se abre sin conexión.
- `references/`: capturas de la portada, dashboard, mapa, vista mixta, filtros, modo oscuro y móvil. Son referencias visuales de los estados revisados, no capturas de la futura aplicación Angular.

**Uso con Codex:** extraer el ZIP, copiar la guía y las referencias que interesen al repositorio o adjuntarlas a la conversación. Pedir que lea la guía antes de implementar cada componente, pero que revise primero los modelos y contratos reales del backend. Mantener la maqueta como referencia independiente y no sustituir el proyecto Angular por ella.

El prototipo utiliza datos simulados. Las cifras no son estadísticas reales ni una cobertura completa de Eurostat. El globo es una proyección esférica interactiva, todavía no un motor WebGL definitivo. Las ampliaciones de Home se describen en la guía para implementarlas en la V1; no están incluidas en la maqueta guardada.
