# Chats · fase 4 · 2 de diciembre de 2026

Implementado en la interfaz compartida de Android y la PWA de iOS; aprobado por el titular al continuar con el flujo de citas. Trabajo y pruebas en desarrollo, sin generar compilaciones de producción, sincronizar Capacitor ni publicar.

## Bandeja y conversación

- Bandeja con tarjetas, vista previa del último mensaje y distinción de texto, fotos, audio y stickers. Se identifica el mensaje propio con Tú.
- Filtros Todos, Sin leer, Citas y Archivados con contadores de conversaciones. La búsqueda admite nombres sin tildes. Los filtros sin resultados muestran una explicación y permiten volver a Todos.
- Rachas y planes confirmados visibles en cada fila, con hora o fecha del último mensaje. Citas reconoce propuestas e invitaciones aceptadas.
- Encabezado compacto y acciones de invitación más pequeñas, conservando las reglas de citas actuales.
- Altura de conversación ajustada al espacio disponible, la navegación inferior y la franja de instalación de la PWA. Comprobado en ventanas reducidas; el teclado real de un teléfono sigue pendiente de prueba física.
- Menú desde los tres puntos: Ver su perfil, Invitar a salir, Dar luz verde, Archivar/Desarchivar y Reportar o bloquear. Muestra mensajes y racha reales. Referencias quedan para una fase posterior.

## Archivo privado

La nueva tabla `conversation_archives` guarda el estado por conversación y participante. Es una ampliación aditiva: no altera las cuentas ni los mensajes existentes. Se usa `PUT /api/conversations/:id/archive`, con acceso restringido a sus participantes y validación estricta del estado.

Archivar no borra mensajes, no modifica la bandeja de la otra persona y no genera mensajes ni avisos push. Un mensaje entrante recupera el chat; se compara la cantidad de mensajes recibidos, por lo que funciona aun con marcas de tiempo iguales y se conserva tras compactar o reabrir SQLite. Desarchivar devuelve el chat a la bandeja y reinicia el período de inactividad. Se mantiene el archivo automático después de catorce días sin actividad.

## Verificación

- 38 pruebas correctas de filtros, archivo, medios, Comunidad, perfiles, preguntas, privacidad, afiliados, PWA y traducciones.
- Ensayo con SQLite temporal: incorporación de la tabla a una base anterior, cuentas/mensajes preservados, persistencia al reabrir, compactación, archivo privado y silencioso, recuperación con mensajes de igual fecha, restauración de chats antiguos, rechazo de terceros y bloqueo.
- 20 vistas WebKit/Chrome, claro y oscuro, a 320, 360, 390, 430 y 768 px. Sin desbordamientos; compositor dentro del área visible y por encima de la navegación.
- Recorridos con cuentas ficticias: búsqueda, filtros, perfil, seguridad, editor de cita, texto, stickers, fotos y archivo/restauración. Grabación y envío con micrófono simulado en Chrome; audio de muestra sintético en la conversación.
- Tres vistas adicionales WebKit en ES/EN/DE, con nombre largo y altura reducida de 450 px. Recuperación de un chat archivado mediante mensaje de la otra cuenta ficticia.
- Los 22 archivos protegidos mantienen su SHA-256 inicial de esta fase. Portada, acceso, push, registro, Comunidad, Mi perfil, preguntas, versiones y configuración nativa preservados. La lógica de envío de mensajes/medios y los diálogos de cita permanecen idénticos.
- Comprobaciones de sintaxis, formato y diferencias sin errores.

Evidencias: `.qa/chats-tests.log`, `.qa/chats-browser-result.json`, `.qa/chats-edge-result.json`, `.qa/chats-review-list-light.png`, `.qa/chats-review-list-dark.png`, `.qa/chats-review-menu-light.png`, `.qa/chats-review-menu-dark.png` y `.qa/chats-conversation-webkit-light.png`.

Son pruebas en navegadores con cuentas aisladas; no se enviaron mensajes a cuentas reales ni se afirma prueba de hardware físico. Continúa la preparación de beta `1.0.0-beta.1.16` / Android `10020`. Cliente y servidor deberán actualizarse juntos cuando el titular acuerde compilar y publicar.
