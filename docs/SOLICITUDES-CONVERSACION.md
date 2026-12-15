# Segunda entrega: solicitudes de conversación

Implementación local, **sin despliegue, cambios en Play ni nueva compilación Android publicada**.

## Comportamiento

- Los contactos directos nuevos creados por `/api/conversations` requieren
  aceptación. No se añade swipe ni match obligatorio.
- Se permite una presentación de **texto de hasta 1.000 caracteres**. Hasta la
  aceptación no se pueden enviar más mensajes, stickers, fotos ni audios.
- Abrir el compositor no notifica ni añade un chat vacío a la bandeja del
  destinatario. La solicitud aparece cuando se envía la presentación.
- Solo el destinatario puede aceptar o rechazar. Leer, archivar, consultar un
  perfil, reabrir la conversación o añadir likes no acepta la solicitud.
- Por compatibilidad, **responder con texto también acepta** en ambas rutas de
  mensajes. Es una acción deliberada del destinatario, no una aceptación por
  silencio. Los clientes anteriores pueden responder o bloquear; los botones y
  el filtro nuevos necesitan un cliente actualizado.
- Al aceptar se habilitan archivos, reacciones, señales e invitaciones/propuestas
  de cita. Aceptar un chat **no acepta una cita**, que sigue siendo bilateral.
- Rechazar cierra los envíos de ambos participantes. El historial sigue disponible
  para denunciar; no equivale a bloquear ni a denunciar.
- Un rechazo impide reintentar desde el mismo par de cuentas, incluso si después
  se bloquea, desbloquea o usa la ruta antigua de likes. No existe reapertura de
  un rechazo en esta entrega. Borrar cualquiera de las cuentas elimina la decisión.

## Límites y compatibilidad

- **10 presentaciones nuevas por cuenta en una ventana móvil de 24 h**. No es una
  cuota para cada conversación, dispositivo o IP. Un chat aceptado no la consume.
- Las reservas se guardan en SQLite y no se recuperan al bloquear/eliminar un chat
  ni al reiniciar Node. Los registros vencidos se purgan en el mantenimiento.
- El límite anterior de 30 intentos por minuto sigue vigente en ambas rutas.
- Los chats existentes, con o sin mensajes, se mantienen abiertos: no se insertan
  solicitudes retroactivas ni se reescriben mensajes/cuentas.
- Los matches nuevos por interés mutuo de la API antigua y la demo conservan su
  comportamiento. Un match/like posterior **no transforma** una solicitud
  pendiente o rechazada en un chat abierto.

## Integridad y privacidad

- Estado y mensaje se guardan en una misma transacción `BEGIN IMMEDIATE`:
  envíos simultáneos no pueden consumir varias presentaciones, y una respuesta
  fallida no concede consentimiento. Respuestas conflictivas devuelven `409`.
- Los permisos de archivos se verifican antes del detector y otra vez al guardar.
  La comprobación asíncrona nunca mantiene una transacción abierta.
- Las reglas también cubren reacciones, señales, invitaciones y propuestas para
  que no actúen como canales alternativos de contacto.
- La tabla de rechazos es independiente del chat eliminado al bloquear, pero
  mantiene claves foráneas a ambas cuentas. La cuota pertenece solo al remitente.
- La exportación propia incluye solicitudes y las decisiones de rechazo tomadas
  por esa persona. No se añade acceso administrativo general a chats.
- El formulario de denuncia de la primera entrega sigue disponible, con muestra
  limitada, retención de 90 días y acceso administrativo web auditado.

## Interfaz y validación

Filtro **Solicitudes**, estados recibido/enviado/por enviar/cerrado y controles de
aceptación. Compositor, archivos y citas se habilitan según el estado recibido
del servidor. Los textos nuevos están disponibles en ES/EN/DE.

`tests/conversation-requests.test.mjs` cubre presentación única, compatibilidad de
ambas rutas, consentimiento explícito/por respuesta, ausencia de aceptación al
leer, controles alternativos, rechazos, bloqueo/desbloqueo, concurrencia,
rollback, cuota y frontera temporal, reinicio/migración, borrado y filtros.

Las pruebas existentes de chats aceptados pasan por una aceptación explícita en
su preparación; conservan sus comprobaciones de fotos, citas, notificaciones y
privacidad. No se desactiva la protección en las pruebas.

Validación: **224 pruebas correctas** (17 nuevas, incluidos subcasos), comprobación
de sintaxis y compilaciones de app, administración y servidor correctas.
En el navegador se comprobó con dos cuentas ficticias y SQLite en memoria el envío
de la presentación, la espera con compositor/archivos deshabilitados y la aceptación
que habilita chat y citas, sin errores de JavaScript. No se notifican aceptaciones
como si fueran mensajes: el siguiente mensaje real conserva su aviso habitual.

Antes de desplegar: respaldo y ensayo de migración sobre una copia, suite completa,
compilación de app/servidor/panel y preparación del cliente móvil con los controles
nuevos. No se modificaron cuentas reales, secretos ni artefactos de Play.
