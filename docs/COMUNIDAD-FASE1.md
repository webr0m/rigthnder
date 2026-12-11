# Comunidad · fase 1 · 2 de diciembre de 2026

Implementación en el código compartido por Android y la PWA de iOS, guiada por los mockups. El titular aprobó las tarjetas y pidió continuar con Mi perfil. No publicada.

## Cambios

- Cabecera con foto, nombre, edad, ocupación, ciudad y acceso directo a Escribir.
- Una fila con Fe, Hijos y Se define. Las etiquetas de corriente y denominación se adaptan al género del dueño del perfil donde corresponde, sin modificar sus datos.
- Tres grupos de referentes: VE reúne streamings y creadores existentes sin duplicados; LEE y ESCUCHA conservan autores y artistas. Hasta tres etiquetas visibles por grupo; el indicador de adicionales abre el perfil completo.
- Accesos al perfil completo y al menú de seguridad al pie de cada tarjeta.
- Cabecera y nombres largos adaptados a móvil; personas en línea con nombres acotados visualmente y pestañas más compactas.
- Textos nuevos traducidos a inglés y alemán, preservando todas las traducciones anteriores.

Los datos que se dejaron de mostrar en la tarjeta no se borraron ni se migraron. Se conservan búsqueda, filtros, paginación, chat directo y ubicaciones de anuncios.

## Verificación

- 123 pruebas correctas, incluidas tres sobre presentación, privacidad de fe y combinación de referentes sin modificar datos.
- Comprobación de sintaxis correcta.
- 20 vistas en WebKit y Chrome, con anchos de 320, 360, 390, 430 y 768 px en ambos temas: sin desbordamiento de página ni superposición en la cabecera.
- Recorridos con cuentas ficticias y SQLite en memoria: búsqueda, filtro Cerca, filtros avanzados, perfil completo, referentes adicionales, seguridad y apertura de chat directo. Publicidad sustituida por contenido local de prueba, sin tráfico publicitario real.
- Once archivos protegidos conservan su SHA-256 inicial, entre ellos portada, estilos de acceso, configuración nativa y código push. El componente Access permanece idéntico.
- Evidencias locales: `.qa/community-browser-result.json`, `.qa/community-review-light.png` y `.qa/community-review-dark.png`.

No se afirma validación de esta interfaz en teléfonos físicos.

## Versiones y compilación aplazada

El código prepara `1.0.0-beta.1.16` y Android `10020`. Esto no cambia la versión instalada ni publicada.

Antes de la corrección del titular se generaron paquetes locales preliminares y se comprobó el arranque de un APK release en emulador. No se enviaron a Google Play ni se desplegó la PWA. Estos paquetes están marcados **NO DISTRIBUIR**: además de faltar la revisión del titular, la comprobación del ID nativo de AdMob detectó que los recursos locales aún contenían el identificador de prueba.

Por indicación del titular, el trabajo continúa por fases, con pruebas y revisión antes de compilar. No generar nuevos paquetes ni publicar hasta acordar la compilación final. En ese momento usar el flujo `mobile:android` con publicidad de producción y comprobar nuevamente firma, versiones, recursos, anuncios y conservación de push. No modificar push para esta fase.
