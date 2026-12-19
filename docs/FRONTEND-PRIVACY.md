# Auditoría de seguridad y privacidad del frontend

Revisión estática del frontend realizada el 19 de diciembre de 2026 para la fase 11.6. Describe el comportamiento observado en el código; no sustituye una revisión legal ni la auditoría de la infraestructura desplegada.

## Información que guarda la aplicación

| Dato | Ubicación y finalidad | Retención observada |
| --- | --- | --- |
| Tema (`light` o `dark`) | `localStorage`, clave `tradeLens.theme`, para restaurar la preferencia visual | Sin vencimiento definido por la aplicación. Permanece hasta que se cambia o se borra el almacenamiento del sitio en el navegador. |
| Idioma (`en` o `es`) | `localStorage`, clave `tradeLens.language`, para restaurar el idioma | Sin vencimiento definido por la aplicación. Permanece hasta que se cambia o se borra el almacenamiento del sitio en el navegador. |
| Filtros, selección, comparación, página, tamaño y orden | Parámetros de la URL en Countries, Products y Trade Explorer, para restaurar o compartir el estado de consulta | No se guardan en almacenamiento web; permanecen en la URL y pueden aparecer en marcadores, historial o registros de la infraestructura. Las páginas actualizan la URL con `replaceUrl`. |
| Datos de catálogos y observaciones | Memoria de la aplicación, recibidos desde la API | No se encontró persistencia propia en `localStorage`, `sessionStorage` ni caché de aplicación. La memoria se libera al cerrar o recargar la página; la retención del servidor queda fuera del alcance de esta revisión. |

La aplicación no lee ni escribe cookies ni `sessionStorage`. No se encontró almacenamiento de cuentas, credenciales ni datos de perfil en el frontend.

## Solicitudes y recursos externos

- **API de TradeLens:** el frontend usa rutas relativas bajo `/api`, del mismo origen. En desarrollo, `proxy.conf.json` las reenvía a `http://localhost:8080`; la configuración de producción y sus registros deben revisarse por separado.
- **Google Fonts:** `index.html` carga hojas de estilo de `fonts.googleapis.com` para Roboto y Material Symbols. El navegador también puede pedir los archivos de fuente a `fonts.gstatic.com`. Esas solicitudes externas necesariamente exponen la IP al servidor que entrega el recurso y pueden incluir datos técnicos de la petición. Google describe el funcionamiento de la API en su [documentación técnica](https://developers.google.com/fonts/docs/technical_considerations) y su [nota de privacidad de Google Fonts](https://fonts.googleblog.com/2022/11/your-privacy-and-google-fonts.html). No se pudo establecer desde el repositorio un plazo de retención del proveedor.
- **Geografía de los mapas:** MapLibre consume `/geodata/world-countries.geojson`, alojado en la misma aplicación. El código no configura un proveedor externo de mosaicos. El archivo identifica su origen como Natural Earth y muestra la atribución “Made with Natural Earth”; Natural Earth declara sus datos cartográficos como dominio público y permite ese uso en sus [términos](https://www.naturalearthdata.com/about/terms-of-use/).
- **Eurostat:** un enlace voluntario abre la página del conjunto de datos en `ec.europa.eu` en otra pestaña. La apertura ocurre solo si el usuario sigue el enlace; se usa `rel="noopener noreferrer"`.
- **Analítica en tiempo de ejecución:** no se encontraron SDKs de analítica, píxeles de seguimiento ni cookies de seguimiento en el código de la aplicación.
- **Telemetría del CLI:** `frontend/angular.json` contiene un identificador de analítica de Angular CLI. En este entorno, `npx ng analytics info` informó que la analítica global y local están habilitadas. Según la [documentación de Angular CLI](https://angular.dev/cli/analytics), esta telemetría corresponde al uso de comandos de desarrollo/build y puede incluir comandos y opciones, versiones, información del workspace y tamaños/tiempos de compilación; no es analítica de usuarios del sitio. No se modificó la configuración durante esta fase. El equipo debe decidir si mantiene esa telemetría en sus entornos de desarrollo.

## Revisión de seguridad del código

- No se encontraron usos de `innerHTML`, `outerHTML`, `DomSanitizer.bypassSecurityTrust*`, `eval` ni `new Function` en el código de la aplicación. El contenido dinámico se presenta mediante plantillas Angular.
- Los filtros HTTP se envían como `HttpParams`; el enrutador serializa los parámetros de consulta. Los identificadores usados en la ruta de observaciones se codifican con `encodeURIComponent`.
- El único enlace externo construido por la aplicación usa un código de dataset codificado con `encodeURIComponent` y protección `noopener noreferrer`.
- Los valores guardados en `localStorage` se validan contra las opciones permitidas (`light`/`dark`, `en`/`es`); los fallos de lectura o escritura no impiden usar la aplicación.
- No se agregaron cookies, herramientas de seguimiento ni un banner de consentimiento.

## Pendientes antes de producción

1. Solicitar revisión legal/de privacidad del uso de fuentes alojadas por Google y de la información que se debe comunicar a los usuarios según los mercados de despliegue. Esta revisión debe decidir si se mantienen externas o se sirven desde TradeLens; este documento no determina una base jurídica ni si hace falta consentimiento.
2. Definir y documentar la retención de registros del proxy, API y alojamiento de producción; no puede inferirse del código Angular.
3. Decidir si se conserva la telemetría del Angular CLI en los entornos del equipo. No se transmite desde la aplicación desplegada a sus usuarios.
