# TradeLens · Propuesta visual para aprobación

Este borrador complementa la [guía original aprobada](../DESIGN.md). El [prototipo interactivo](prototype.html) permite recorrer Inicio, Panel, Países, Productos y Comercio con datos ficticios. La [lámina de estados](states.html) fija el tratamiento de foco, filtros aplicados, carga, vacío y error. Los cambios se limitan al material de diseño.

## Identidad y color

Cabecera horizontal `#101B32` y navegación contextual `#101E37` en ambos temas. El marino y el turquesa conservan la identidad y los estados de navegación. La acción principal usa un único tono salmón `#F0A77C`, con texto marino, como acento cálido puntual. Verde y rojo se reservan para estados y variaciones con significado. Las series comparativas usan tonos apagados y estilos de trazo distintos.

| Token | Claro | Oscuro |
|---|---|---|
| `--tl-bg` | `#E8F0F2` | `#0B1922` |
| `--tl-surface` | `#FFFFFF` | `#112631` |
| `--tl-surface-alt` | `#EDF5F6` | `#183441` |
| `--tl-text` | `#122A34` | `#EAF6F7` |
| `--tl-muted` | `#4F6672` | `#9FB9C2` |
| `--tl-border` · Separador | `#D8E3E4` | `#2D454C` |
| `--tl-border-strong` · Límite de control | `#77849A` | `#70829D` |
| `--tl-primary` · Turquesa | `#00696D` | `#64D8CF` |
| `--tl-action` / `--tl-on-action` | `#F0A77C` / `#0B1922` | `#F0A77C` / `#0B1922` |
| `--tl-series-secondary` / `--tl-series-tertiary` | `#315C68` / `#68898D` | `#8ABDB8` / `#A6C8C7` |
| `--tl-positive` / `--tl-negative` / `--tl-warning` | `#0F6E53` / `#A32D49` / `#874D0E` | `#56D4AE` / `#F2879E` / `#F0B467` |
| `--tl-no-data` · Tierra neutra | `#CBD5DA` | `#38515D` |

El texto marino sobre el botón salmón mantiene contraste suficiente. El salmón queda limitado al CTA principal; los enlaces, la navegación y la selección conservan los turquesas existentes. Los estados de error y advertencia llevan texto explícito. En comparativas, verde y rojo se reservan para variaciones y estados, con signo o etiqueta.

## Tipografía y medidas

Inter con `system-ui` como respaldo. Titular de Inicio 48/52 px en escritorio y 32/36 px en móvil. Título de página 26/32, sección 18/24, cuerpo 14/20 y etiquetas 12/16. Los 11/16 px se reservan para metadatos. Usar cifras tabulares en indicadores y tablas, valores alineados a la derecha y el mismo número de decimales dentro de cada columna.

Mantener la escala de 4, 8, 12, 16, 20, 24 y 32 px. Radio de 4 px para controles compactos, 6 px para agrupaciones y hasta 8 px para paneles. Divisores de 1 px. El foco de teclado no dibuja anillos ni altera la geometría: usa el borde existente o subraya botones y enlaces. El buscador conserva el fondo oscuro de la barra lateral al recibir foco. La lista de países oculta su barra visual y sigue permitiendo desplazamiento cuando no caben todas las opciones.

## Dirección de las pantallas

| Área | Composición | Decisión que preserva la jerarquía |
|---|---|---|
| Inicio | Titular y accesos junto al globo, banda de indicadores y accesos asimétricos | La primera acción explora el panel. El globo y la composición editorial llevan el peso visual. |
| Panel | Visualización dominante, banda de indicadores rotulados y análisis secundario | Globo por defecto. Mapa, Globo, Analítica y Mixta comparten filtros. Sin selección individual, se resaltan todos los países con registros. |
| Países | Directorio junto al perfil y la comparación | Nombre y bandera, contexto de importaciones y exportaciones, socios y balanza con período comparable. |
| Productos | Catálogo HS con perfil y ranking de mercados | Código HS junto al nombre, mercados y evolución por período. |
| Comercio | Filtros contextuales y tabla como superficie principal | Unidad y período visibles, columnas numéricas alineadas y paginación vinculada al contrato real. |

En escritorio, el encabezado y la barra lateral permanecen anclados al viewport mientras se desplaza el contenido; si los filtros superan la altura disponible, la barra lateral puede desplazarse internamente. En móvil, la barra vuelve al flujo normal. Proponer un resumen plegable de filtros con el número de filtros activos y conservar la selección entre modos. Colocar la visualización principal antes de las vistas secundarias y permitir el desplazamiento horizontal de tablas, con una alternativa tabular para el contenido del mapa.

## Estados y reglas de datos

- **Foco y selección.** Indicador sin anillo ni cambio de geometría, etiquetas accesibles y navegación por teclado. En autocompletados, las flechas recorren opciones, Enter selecciona y Escape cierra. La bandera acompaña el nombre visible del país.
- **Carga y vacío.** Mantener los filtros visibles y anunciar el estado. Un vacío dice si la búsqueda quedó sin coincidencias o si el período seleccionado carece de datos. Ofrecer restablecer filtros cuando tenga sentido.
- **Error.** Mostrar el motivo, una acción de reintento y el contexto activo. Un rango inválido explica el límite junto a los campos, conserva sus valores y deja el foco en el primer campo inválido.
- **ES y EN.** Localizar unidades, moneda, números, fechas y textos. Añadir unidad a los ejes o al título de la gráfica. «Sin datos» se representa con relleno neutro. No se convierte un valor ausente en cero. Usar marcadores o trazos diferentes para períodos comparados.
- **Datos de ejemplo.** La maqueta etiqueta sus cifras como ilustrativas. Ingestions pertenece al ámbito interno.

## Integración futura

Angular 22 y TypeScript para la aplicación. Tailwind consume variables `--tl-*` y Angular Material las refleja en sus roles de tema. ECharts presenta series y unidades. MapLibre GL usa los colores semánticos sobre capas geográficas. Lucide mantiene una sola familia de iconos. Las capacidades de filtros, agrupación y paginación se contrastarán con la API antes de trasladar cada vista a producción.

## Revisión de diseño

La primera evaluación independiente del diseño visible detectó etiquetas ausentes en los indicadores de la maqueta rasterizada, ambigüedad en la leyenda de mapa, un panel de filtros alto en móvil y estados insuficientes para revisar recuperación y teclado. El prototipo HTML conserva etiquetas en los indicadores y usa tierra neutra para «Sin datos». La lámina hace explícitos los estados. El resumen móvil plegable y la localización completa de ejes quedan como criterios para aprobación y verificación posterior.

La segunda evaluación comprobó en Chrome las cinco áreas, los cuatro modos del Panel y la lámina de estados a 1440 × 1000 y 390 × 844. Se verificaron los cambios ES/EN, el foco por teclado, el rango inválido y los resultados vacíos. En móvil, los filtros siguen desplazando el mapa por debajo del primer pliegue. Los controles compactos de idioma y restablecimiento necesitan revisar el área táctil en producción. El detector automatizado de Impeccable no se pudo ejecutar en este entorno. La comprobación de renderizado se hizo directamente en el navegador.
