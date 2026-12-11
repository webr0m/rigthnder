# PWA para iPhone y iPad · 2 de diciembre de 2026

Publicada en **https://onlyfachos.webrom.cc** el 2 de diciembre de 2026 a las **14:27 de Chile**. La portada incluye el enlace a **https://onlyfachos.webrom.cc/ios/**.

La portada informativa ofrece el enlace «Si eres iOS (iPhone/iPad, etc.), usa este link para usar Only Fachos» hacia `/ios/`. Conserva el código de invitación. Android mantiene Google Play; `/app` y `/demo` redirigen a la explicación de afiliados. El programa se activa desde Mi perfil tanto en Android como en la PWA: la versión sin anuncios y las funciones premium siguen siendo beneficios futuros con condiciones por anunciar.

En Safari, Compartir → Añadir a pantalla de inicio permite instalar la PWA. El manifiesto inicia en `/ios/`, usa iconos locales y modo independiente. El service worker raíz existente conserva las notificaciones y guarda únicamente la página pública de aviso sin conexión; las API, sesiones, perfiles y mensajes requieren red y no se almacenan en esa caché.

## Acceso por dispositivo

El servidor rechaza `/ios/` para agentes Android, Windows y Linux. El cliente verifica iPhone/iPad y contempla iPadOS con agente de escritorio y capacidad táctil; un Mac sin pantalla táctil no monta la aplicación. La API de la PWA comprueba también la identificación iOS. La portada general, recuperación de cuenta y moderación conservan sus rutas propias.

Estos controles se basan en la identificación del navegador y la capacidad táctil declarada. Se pueden falsificar; no constituyen una verificación física del dispositivo ni sustituyen la autenticación de la cuenta.

## Advertica

`server/advertica.mjs` contiene como valor predeterminado la etiqueta entregada por el titular para `data527.click`, colocación `default`, formato responsive 728 × 90. `ADVERTICA_TAG_FILE` permite usar otra etiqueta desde un archivo privado del servidor sin exponer claves de cuenta.

El banner se muestra únicamente en el feed de una cuenta real con sesión. Su iframe aislado no permite acceso al origen de la aplicación, envía `no-referrer` y tiene su propia CSP. La etiqueta original se conserva; un monitor separado informa de carga fallida. La interfaz muestra un aviso y un botón para reintentar manualmente, sin refresco automático ni clics simulados.

Ningún script garantiza que el anuncio sea imposible de bloquear. La falta de conexión, un bloqueo o un fallo del proveedor pueden impedir la carga. La detección informa del fallo; no certifica que cada impresión se haya servido o contabilizado.

## Validación local

- 120 pruebas de servidor y cliente correctas; compilación de producción correcta.
- WebKit con dispositivos emulados iPhone 13 e iPad Pro: acceso, sesión por cookie HttpOnly, panel de afiliados y control de ubicación del banner.
- Agentes de escritorio y Android rechazados; iPadOS con agente de escritorio comprobado mediante capacidad táctil.
- Fallo de la etiqueta de anuncios simulado: aviso y reintento visibles. Sin generar clics o impresiones publicitarias de prueba.
- Pendientes: instalación y recorrido en un iPhone físico y recepción de push allí. El acceso OAuth completo con una cuenta real no se volvió a probar para esta PWA. La entrega real de una creatividad se verificó después, con los límites de la sección siguiente.

## Publicación verificada

Paquete de alojamiento: `.deploy/rigthnder-2026-12-02T17-16-24-932Z`, actualizado con las correcciones de caché, ajuste del banner y botón de instalación. Delta final SHA-256: `7248ea77a5e3acde3f671ae9d390c776be43f1851cccbf2d98c643d38ab37300`.

Despliegue mediante el terminal de cPanel en Chrome, con respaldo privado `onlyfachos-ios-pwa-2026-12-02T17-27-02-382Z`. El ensayo de migración comprobó integridad SQLite y claves foráneas y conservó las 27 cuentas reales con sus datos sin cambios; `.env` se preservó y respaldó.

Comprobación del dominio público: salud `1.0.0-beta.1.15`; iPhone HTTP 200, Windows/Android HTTP 403; API iPhone sin sesión HTTP 401 y API PWA desde Windows/Android HTTP 403 `IOS_REQUIRED`; `/app` y `/demo` mantienen las redirecciones. Los 29 archivos web modificados coinciden por SHA-256 con el paquete local. La ruta de anuncio entrega la etiqueta aportada y su CSP aislada; esto no verifica que el proveedor sirva creatividades reales.

WebKit también comprobó el dominio público con iPhone 13 e iPad Pro emulados: enlace de portada y formulario de acceso visibles, sin errores de JavaScript y sin cargar anuncios antes del acceso. Safari de escritorio mostró el bloqueo y no montó el formulario. Evidencias locales en `.qa/pwa-production-result.json`, `.qa/pwa-production-webkit-result.json` y capturas `.qa/pwa-production-home.png` / `.qa/pwa-production-ios.png`.

Cloudflare imponía cuatro horas de caché al service worker. Se corrigió con `Cache-Control: no-store` y `Cloudflare-CDN-Cache-Control: no-store`; la respuesta pública devuelve `no-store` y estado `BYPASS`. Manifiesto y HTML requieren revalidación; la PWA registra el worker con `updateViaCache: none`.

## Verificación de Advertica · 2 de diciembre, 14:30 de Chile

Una vista de comprobación en WebKit con identificación iPhone cargó el iframe real sobre el origen público y con el mismo sandbox, tamaño y política de referencia del componente. Se insertó únicamente el marco de publicidad en la página de acceso para comprobar la integración sin iniciar sesión ni modificar cuentas de producción. El script, las respuestas del proveedor y una imagen de creatividad 728 × 90 devolvieron HTTP 200; la imagen terminó de cargarse y el monitor comunicó `loaded`. No se hicieron clics en el anuncio. Esto confirma entrega y renderizado en esa vista; no confirma ingresos, conteo del panel de Advertica ni disponibilidad de inventario para todos los visitantes.

La comprobación descubrió que la creatividad fija de 728 píxeles quedaba recortada en el marco móvil de 360. Se añadió un ajuste proporcional alrededor de la etiqueta original, contemplando el iframe y el contenido inline, sin cambiar el código generado por el proveedor. También se reconoce la carga posterior de imágenes inline para evitar un aviso de fallo incorrecto.

Seis comprobaciones WebKit con contenido controlado pasaron a 280, 320 y 360 píxeles, incluyendo redimensionado y carga tardía de imágenes. La corrección se publicó a las **14:35 de Chile**, con respaldo `onlyfachos-ios-pwa-2026-12-02T17-35-05-862Z`, ensayo SQLite correcto y 27 cuentas reales conservadas. Las cuatro pruebas PWA pasaron antes del ajuste final de borde, seguido de las seis comprobaciones de tamaño y compilación del servidor correcta.

Evidencias: `.qa/pwa-live-ad-install-result.json` y `.qa/pwa-live-ad.png` (entrega real inicial), `.qa/advertica-responsive-fixture-result.json` (tamaños y carga inline).

La versión publicada también pasó una reproducción controlada de la creatividad recibida, usando el script del proveedor y el marco real de producción, con las solicitudes de subasta interceptadas localmente para no generar nuevas impresiones de prueba: ancho completo a 280, 320 y 360 píxeles y monitor sin fallo. Evidencias: `.qa/pwa-ad-production-fit-result.json` y `.qa/pwa-ad-production-fit.png`. La prueba de entrega real y esta reproducción comprueban aspectos distintos; la reproducción no se cuenta como una nueva entrega real.

## Verificación de instalación en iPhone

En el dominio público y WebKit con iPhone emulado se comprobó: contexto seguro HTTPS, manifiesto HTTP 200 con inicio y ámbito `/ios/`, modo `standalone`, iconos PNG con dimensiones reales 192 × 192 y 512 × 512, metadatos Apple, service worker raíz en estado `activated` y página de aviso sin conexión tras recargar sin red.

La instalación se realiza desde Safari mediante Compartir → Añadir a pantalla de inicio → Abrir como app web, si se ofrece esa opción. Referencia: [guía de Apple](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26). El titular indicó que no dispone de un iPhone para probar. Por ello los requisitos técnicos están comprobados, pero no se afirma instalación, arranque desde el icono ni funcionamiento en hardware iPhone real.

## Botón Instalar en iPhone · 2 de diciembre, 14:42 de Chile

La portada y la cabecera de la PWA incluyen un botón visible «Instalar en iPhone». Abre y cierra un panel con cuatro pasos para Safari, el icono Compartir, la opción Añadir a pantalla de inicio, la opción Abrir como app web y la apertura desde el icono. Incluye un enlace directo a `/ios/` que conserva el código de invitación, textos en español/inglés/alemán y controles accesibles por teclado. El botón se oculta en la PWA cuando está abierta en modo independiente; no intenta instalar automáticamente.

La portada crece con el panel para evitar que las instrucciones se superpongan con la explicación de afiliados. Compilación correcta y comprobación local WebKit a 360, 390 y 1280 píxeles: expansión/cierre, teclado, cuatro pasos, código de invitación, enlace hacia PWA, ausencia de desbordamiento y ocultación del botón con modo independiente simulado.

Publicado con respaldo `onlyfachos-ios-pwa-2026-12-02T17-42-08-846Z`, ensayo SQLite correcto y 27 cuentas reales conservadas. El recorrido se repitió en el dominio público con los mismos resultados a 360, 390 y 1280 píxeles. Evidencias del recorrido en `.qa/ios-install-button-result.json` y capturas `.qa/ios-install-home-instructions.png` / `.qa/ios-install-pwa.png`.
