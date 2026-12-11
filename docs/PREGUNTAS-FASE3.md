# Preguntas para conocerse · fase 3 · 2 de diciembre de 2026

Implementadas en la interfaz compartida de Android y la PWA de iOS. El titular aprobó esta fase y pidió continuar con Chats. Sin compilación de producción, sincronización nativa ni publicación.

## Funciones

- Desde Mi perfil → Más sobre ti se pueden agregar hasta tres preguntas opcionales y responderlas con un máximo de 150 caracteres cada una.
- Selector con 24 preguntas: Todas intercala las categorías Basadas y Para conocerte. Las preguntas que ya ocupan otro espacio aparecen desactivadas.
- Cambiar una pregunta borra su respuesta en el borrador y ofrece Deshacer. Quitar una pregunta también se puede deshacer. Elegir la misma pregunta conserva la respuesta.
- Guardar persiste las respuestas; Cancelar descarta el borrador completo. Volver, Escape y tocar el fondo del selector vuelven al editor sin guardar la selección. El foco regresa al editor.
- Las respuestas aparecen en tarjetas del perfil completo, usando el texto del catálogo y la respuesta personal. Las tarjetas de Comunidad permanecen iguales.
- Se conserva el texto anterior de Hablemos de y los campos históricos de perfil. La nueva pregunta Hablemos de… mantiene la terminología existente de la app.
- Tener una pregunta respondida cuenta en el indicador de completitud que antes correspondía a Hablemos de; no se exige responder las tres.
- Interfaz y catálogo con traducciones ES/EN/DE. Las respuestas personales se muestran tal como las escribió la persona.

## Datos y compatibilidad

El catálogo y los límites están en `server/profile-prompts.mjs`, compartido por cliente y servidor. Se guarda `community.prompts` como pares de código y respuesta en el JSON de perfil existente. No requiere nuevas tablas ni migración de cuentas.

El servidor valida códigos conocidos, respuestas no vacías, longitud, límite y ausencia de duplicados. Los clientes anteriores que no envían el campo conservan las preguntas ya guardadas, tanto al editar `/api/me` como `/api/me/community`; un arreglo vacío permite borrarlas explícitamente.

Las respuestas Basadas requieren consentimiento para publicar datos políticos. Si no estaba otorgado, el editor muestra una casilla con enlace a privacidad. Al revocar ese consentimiento, ambos puntos de guardado eliminan las respuestas Basadas y conservan las personales. Las respuestas se renderizan como texto, sin interpretar HTML. Se mantienen los controles existentes de bloqueo, denuncia y moderación de perfiles; no se añadió un servicio externo de moderación automática.

## Pruebas en desarrollo

- 34 pruebas correctas de preguntas, perfil, Comunidad, privacidad, afiliados, PWA y traducciones. Incluyen validación de servidor, persistencia HTTP, compatibilidad con clientes anteriores, borrado y revocación de consentimiento en ambas rutas de guardado.
- 20 vistas WebKit/Chrome en claro y oscuro, con anchos de 320, 360, 390, 430 y 768 px: sin desbordamientos en el editor o selector.
- Recorridos con cuentas ficticias y SQLite en memoria: tres pestañas, preguntas ya utilizadas, respuestas, límite de caracteres, tercer espacio, cambio y Deshacer, guardado, cancelación y vista previa con conservación del texto anterior y demás campos.
- Tres vistas adicionales WebKit a 320 px en ES/EN/DE. Verificados retorno de foco, rechazo de respuestas políticas sin consentimiento y guardado al aceptarlo, revocación y presentación literal de contenido con etiquetas HTML.
- Quince archivos protegidos conservan sus SHA-256 iniciales de esta fase: portada, acceso, push, registro, tarjetas de Comunidad, versiones y configuración nativa. La sección de Ajustes y push de BetaPages permanece idéntica.

Evidencias: `.qa/prompts-tests.log`, `.qa/prompts-browser-result.json`, `.qa/prompts-edge-result.json`, `.qa/prompts-selector-webkit-light.png`, `.qa/prompts-selector-webkit-dark.png`, `.qa/prompts-editor-webkit-light.png` y `.qa/prompts-editor-webkit-dark.png`.

Son pruebas de navegadores con tamaños móviles, no una validación de paquetes nativos ni de teléfonos físicos. Se mantiene la versión en preparación `1.0.0-beta.1.16` / Android `10020`. En la publicación final deberán actualizarse conjuntamente el cliente y el servidor para habilitar el nuevo campo; compilar y publicar sigue pendiente de acuerdo con el titular.
