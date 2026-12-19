# TradeLens — Design system V1

**Estado:** dirección visual aprobada por José, 18/12/2026. La referencia es la tercera iteración del prototipo visual. Este documento define la primera versión de producto, no las funcionalidades de versiones posteriores.

## Regla para Codex

Antes de escribir componentes, leer este archivo y abrir `prototype.html`. Consultar las capturas en `references/` como referencia de composición, color y comportamiento. Mantener el diseño aprobado sin reinventarlo ni copiar literalmente el código de la maqueta. Revisar la estructura, configuración, dependencias, rutas, modelos y contratos reales del repositorio antes de editar. Trabajar módulo por módulo y solo en el alcance pedido. No hacer commits ni cambios en backend, ETL o infraestructura a menos que José los solicite.

## Identidad visual

TradeLens es una plataforma de análisis de comercio internacional: profesional, editorial, sobria y orientada a datos. Combinar el carácter tecnológico de la portada y de las visualizaciones geográficas con la legibilidad de un escritorio analítico. Evitar la apariencia de un conjunto de tarjetas genéricas generadas por IA.

- Cabecera global oscura horizontal, con marca a la izquierda; navegación Inicio, Dashboard, Países, Productos, Comercio al centro; selector EN/ES y tema a la derecha.
- Navegación activa blanca y de mayor peso, con subrayado azul; navegación inactiva azul grisáceo. La cabecera no debe trasladarse a una barra lateral global.
- Menú lateral contextual oscuro únicamente dentro de las áreas de análisis. El menú contiene los apartados de esa sección y los filtros compartidos que correspondan. Inicio no tiene sidebar.
- Composición con rejillas asimétricas, diferentes proporciones y jerarquía clara. Tendencia a esquinas discretas de 4–8 px, separadores finos y bloques unidos; minimizar sombras, píldoras, marcos redundantes, decoraciones y textos repetidos. Usar geometría angular con moderación como en la portada.
- Tipografía Inter (alternativa system-ui). Referencias aproximadas: titulares de portada 40–50 px en escritorio; títulos de página 24–26 px; texto principal 13–14 px; etiquetas no inferiores a 11 px. Ajustar según viewport; no reducir el texto para forzar el diseño.
- Usar espacios consistentes (4, 8, 12, 16, 20, 24, 32 px). No tratar cada grupo de contenido como una tarjeta independiente.

## Tokens de color

Implementar como variables CSS/tema semántico, no repetir hexadecimales en cada componente. Las referencias provienen del prototipo; ajustar contrastes si lo requiere la accesibilidad.

| Token | Claro | Oscuro |
|---|---|---|
| `--tl-bg` | `#EDF1F7` | `#0E1728` |
| `--tl-surface` | `#FFFFFF` | `#152136` |
| `--tl-surface-alt` | `#EEF3FB` | `#1D2C43` |
| `--tl-border` | `#DFE5EF` | `#2C3C55` |
| `--tl-text` | `#14213A` | `#EDF3FF` |
| `--tl-muted` | `#617088` | `#9CACC6` |
| `--tl-primary` | `#245BD8` | `#80A9FF` |
| `--tl-blue` | `#36A1E8` | `#53C3F6` |
| `--tl-purple` | `#8259DB` | `#B99AFC` |
| `--tl-positive` | `#138A69` | `#56D4AE` |
| `--tl-negative` | `#C74560` | `#F2879E` |
| `--tl-warning` | `#C28236` | `#F0B467` |

Cabecera: `#101B32`. Sidebar: `#101E37`. Selección lateral: `#263D64`, texto blanco y borde azul. Globo: fondo marino `#0A172D`, conexiones elevadas azules, violetas y turquesas. En modo claro la portada y el globo mantienen su identidad oscura, mientras las superficies de análisis son claras.

## Áreas de la V1

| Ruta propuesta (verificar routing existente) | Contenido | Navegación contextual |
|---|---|---|
| `/` | Portada con planeta giratorio, presentación y accesos; cifras y exploración asimétrica | No |
| `/dashboard` | Indicadores, visualización global y análisis | Vista global, flujos, tendencias/rankings |
| `/countries` | Directorio y perfil de país, comparación cuando haya datos | Directorio, perfil, comparación |
| `/products` | Catálogo HS, perfil del producto, ranking de mercados | Catálogo, perfil, mercados |
| `/trade` | Observaciones comerciales, explorador de flujos y balanza | Observaciones, flujos, balanza |

La vista interna de Ingestions existe como referencia para una futura administración autenticada. No registrar una ruta pública de Ingestions, no exponerla en el header ni implementar autenticación por ahora. El enlace de desarrollo en la maqueta es para ver el diseño, no para el frontend público final.

### Inicio

Hero con titular y descripción breves a la izquierda, planeta interactivo oscuro a la derecha, CTA hacia Dashboard y países. Una banda de indicadores sin tarjetas repetidas. Debajo: composición editorial de accesos a países, productos y comercio (un bloque dominante y dos apilados). Se acordó ampliar posteriormente con tendencias destacadas, fuente Eurostat y metodología de ingestión y footer con documentación/GitHub. Esas ampliaciones son parte de la dirección de la V1, pero no están desarrolladas en el prototipo guardado. No mostrar cifras inventadas como estadísticas reales.

### Dashboard y análisis

Ofrecer cuatro modos de análisis: **Mapa**, **Globo**, **Analítica**, **Mixta**. Por defecto, globo. Mapa: países proyectados con geometría geográfica real, intensidad por valor y conexiones bilaterales; Globo: esfera giratoria, conexiones elevadas, zoom y restablecimiento; Analítica: tendencias, composición, mercados líderes y observaciones; Mixta: mapa y gráfica de tendencia lado a lado, seguidos de rankings y composición. En pantallas estrechas apilar, no ocultar datos esenciales.

- Indicadores en banda compacta con separadores: valor total, países con datos, grupos HS, variación interanual si hay período comparable. En contexto de país: exportaciones, importaciones y balanza cuando sean comparables.
- Las gráficas deben tener unidades, período, leyendas y escalas coherentes. Usar azul, violeta, turquesa y colores de estado con significado; nunca inventar tendencias cuando no existen observaciones. Distinguir valor reportado de agregaciones derivadas y evitar duplicar flujos de importación/exportación al agregar.
- Cuando se elige «Todos los países», eliminar cualquier foco artificial en España. Resaltar todos los países con registros que coinciden con los filtros y sus conexiones; neutro para países sin datos. Un país puede quedar en el hemisferio posterior del globo hasta rotarlo. Seleccionar un país centra el globo y permite abrir su perfil. Mantener el filtro elegido entre vistas.

### Filtros, tablas e idioma

- País declarante, país socio y producto: campo de texto con lista desplegable/autocompletado, selección explícita, teclado (flechas, Enter, Escape), búsqueda por nombre/código ISO o HS, sin distinguir mayúsculas ni tildes. Si se usa regex, escapar la entrada literal del usuario; no enviar patrones arbitrarios como SQL. En listas grandes, debounce y búsqueda de servidor según contrato real, no cargar conjuntos gigantes innecesariamente.
- Países: banderas SVG con `flag-icons` usando ISO alpha-2 normalizado a minúsculas. Mostrar bandera + nombre en listas, tablas y rankings; el código sigue siendo identificador y puede aparecer de forma secundaria, nunca sustituir el nombre visible.
- Período, flujo, valor comercial mínimo/máximo, con estado de filtros y botón para restablecer. Validar números no negativos y mínimo ≤ máximo. Usar la unidad de valor real del indicador; en la maqueta el rango está en millones de euros. No asumir volumen físico disponible. Mostrar sin datos cuando no haya coincidencias.
- Tablas compactas, cabeceras legibles, valores alineados a la derecha, mini barras donde aporten información, etiquetas HS y banderas; no colorear todo indiscriminadamente. Incluir carga, vacío, error y paginación si el contrato la soporta.
- Selector EN/ES y tema claro/oscuro en header. Textos mediante claves de traducción; nombres y formatos de euros, cantidades, fechas y porcentajes según idioma. Mantener preferencia del usuario. No traducir identificadores de API, códigos de país, HS o claves internas.

## Arquitectura Angular (adaptar a lo que existe)

- `core`: configuración, cliente/interceptor HTTP y tratamiento de errores globales, preferencias globales de idioma/tema si encaja con la arquitectura existente.
- `layouts/main-layout`: header, navegación contextual y router outlet. No duplicar header por feature.
- `features/{dashboard,country,product,trade,ingestion}`: páginas, componentes, modelos DTO e interfaces TypeScript y servicios de datos propios de cada dominio. Añadir Home en su propia feature, no dentro de Dashboard.
- `shared`: UI reutilizable (selector de países/productos, rango, estado vacío/error/loading, gráficos o adaptadores cuando haya reutilización real). No mover todos los DTO de dominio a shared.
- Modelos TypeScript deben reflejar DTOs de Spring Boot y sus nulabilidades, formatos, paginación y tipos. No copiar los objetos de ejemplo del prototipo como respuestas de producción. Reutilizar HttpClient y configuración existente, no instanciar clientes nuevos en cada página; usar RxJS/señales según el estilo del repositorio. Separar llamadas HTTP, estado de filtros, transformación de datos y presentación. Preservar precisión monetaria cuando la API la requiera.
- No inventar endpoints para obtener indicadores globales o comparativas. Primero comprobar si ya existen y, si falta capacidad de agregación, documentarla y decidir el alcance con José. No descargar indiscriminadamente todas las observaciones para calcular paneles.

## Bibliotecas previstas (verificar compatibilidad y las ya instaladas)

- Angular Material/CDK: controles, overlay/autocompletado, accesibilidad.
- Tailwind CSS y CSS semántico del tema: layout/espaciado y tokens.
- Lucide: iconos funcionales.
- Apache ECharts: gráficos de producción; inicializar y limpiar instancias, redimensionar y actualizar series a partir de datos reales.
- MapLibre GL: mapas geográficos de producción; evaluar una implementación de globo y arcos cuando se alcance esa fase. D3-geo se utilizó en el prototipo para la proyección, no obliga a incluir D3 en Angular si MapLibre resuelve el requisito. Evitar dos motores de mapa en producción sin necesidad.
- Flag Icons y Transloco: opciones propuestas para banderas y cambio de idioma en tiempo de ejecución. Instalar solo al implementar esas funcionalidades, verificando compatibilidad con la versión de Angular del proyecto.

## Criterios de aceptación V1

- Composición fiel a las capturas y al prototipo; navegación superior y sidebar contextual; Home separado de Dashboard.
- Los DTO y servicios corresponden con la API real. Probar primero la conexión, después los componentes.
- Filtros y vistas reaccionan a datos reales; no hay resultados falsos, controles decorativos ni enlaces rotos.
- Banderas, selección de países, tema y traducciones operativas; estados vacíos, carga y errores tratados.
- Todos los países con datos resaltados en vista global. No hay focalización predeterminada en España.
- Navegación por teclado, contraste, responsive desktop y móvil, gráficos comprensibles.
- Sin ruta pública de Ingestions y sin cambios ajenos al módulo solicitado. Ejecutar build y tests del módulo antes de darlo por completo.

## Próxima fase, antes del diseño final en Angular

1. Revisar los modelos ya creados y contrastarlos con DTOs/contrato del backend.
2. Crear y probar un servicio HTTP por dominio, empezando por Country, después Product, Trade Observation y los que correspondan. Ingestion queda preparado internamente si se necesita; no publicar su ruta.
3. Conectar un flujo vertical mínimo (servicio → componente → vista) con datos reales y verificar filtros/errores. A continuación convertir la maqueta a componentes y construir Home + Dashboard.

El archivo `prototype.html` es una maqueta aprobada con datos simulados y una proyección esférica interactiva; no es una aplicación Angular lista para producción. No copiar su JavaScript y CSS monolíticos a src/app.
