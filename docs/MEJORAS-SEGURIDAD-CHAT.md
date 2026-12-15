# Primera entrega: límites de chat y evidencia de denuncias

Estado: implementado localmente, **sin despliegue ni nueva publicación Android**.

## Límite compartido de envíos

- `/api/conversations/:id/messages` y `/api/matches/:id/messages` comparten un
  presupuesto de **30 intentos válidos por cuenta en una ventana móvil de 60 s**.
- El presupuesto incluye todas las conversaciones y sesiones de esa cuenta.
  No se comparte entre participantes ni depende de la IP.
- SQLite conserva las reservas entre procesos/reinicios. La operación usa una
  transacción corta `BEGIN IMMEDIATE`, sin esperar al detector dentro de ella.
- Una imagen reserva su turno antes de comprobarla. Si el detector rechaza la
  foto o falla, el intento sigue contando para evitar abusar del análisis.
  Solicitudes sin acceso o con formato inválido no consumen este presupuesto.
- Al agotarlo, ambas rutas devuelven `429`, `MESSAGE_RATE_LIMITED` y `Retry-After`.
  Las rutas y las respuestas de éxito existentes se mantienen.
- Los registros vencidos se limpian al enviar, al arrancar y en el mantenimiento
  periódico. El borrado de cuenta los elimina por cascada.

## Evidencia limitada por denuncia

- El formulario permite desmarcar «Adjuntar los últimos 50 mensajes».
- `includeConversation` es opcional y por defecto `true` para clientes anteriores:
  presentar una denuncia captura únicamente la conversación entre sus participantes.
  No se capturan conversaciones de terceros ni se recuperan historiales eliminados.
- Una denuncia sin conversación previa no crea evidencia de chat.
- Se conservan hasta los **50 últimos mensajes**, en orden cronológico, con
  identificador, lado del participante, tipo y fecha. Los textos/stickers están
  limitados a 1.000 caracteres; fotos y audios solo conservan el tipo y longitud
  codificada, **no su contenido ni una URL para recuperarlo**. La consulta SQL evita
  cargar los grandes archivos en memoria al construir la muestra.
- La muestra no demuestra el contenido de un archivo ni equivale a una copia
  íntegra del historial. No sustituye la investigación de un caso.
- Denuncia, captura y bloqueo simultáneo son una sola transacción. Un error
  revierte todo. Bloquear sigue retirando la conversación de ambos participantes.
- Bloquear sin denunciar no captura evidencia. Si se necesita denunciar mensajes,
  hay que enviar la denuncia antes de bloquear, o denunciar y bloquear juntos.
- El plazo es **90 días desde la captura**, sin renovarse por consultas. Al vencer
  deja de estar disponible inmediatamente en API; el mantenimiento elimina la fila.
  Borrar cualquiera de las cuentas también elimina la muestra por cascada.
- La exportación del denunciante incluye solo sus propios mensajes retenidos;
  no informa al denunciado de la existencia de la denuncia ni revela su autor.

## Consulta administrativa exclusivamente web

- La nueva sección **Denuncias** pertenece a `admin-dist/`, no a la app móvil.
- `/api/admin/reports` lista casos paginados y filtrados por estado, sin textos
  de chat. No incluye cuentas demo/semilla.
- `POST /api/admin/reports/:id/evidence` requiere la cookie administrativa
  independiente, origen web permitido y CSRF. Registra administrador, caso,
  fecha y número de mensajes antes de devolver la muestra; nunca copia los textos
  a la auditoría. Usa `no-store`.
- No se añadieron permisos de lectura de evidencia a los roles de las cuentas de
  citas ni a las rutas antiguas `/api/moderation/*`.
- Esta entrega permite consultar casos y evidencia; no añade todavía controles
  web de resolución/sanción ni segundo factor propio.

## Validación y publicación futura

`tests/chat-safety.test.mjs` cubre presupuesto combinado, sesiones, concurrencia,
reinicio de SQLite, frontera temporal, reserva durante análisis asíncrono,
migración aditiva, captura acotada, aislamiento, permisos, CSRF, auditoría,
exportación, opt-out, caducidad, borrado y rollback.

Validación local completada: **207 pruebas correctas** (13 nuevas, incluidos
subcasos), `npm run check` y compilaciones de app, panel y servidor correctas.
También se comprobó en el navegador el inicio/cierre de sesión administrativo,
la consulta de evidencia, su entrada de auditoría y los temas claro/oscuro, con
una base **en memoria** y un caso ficticio; no se usaron cuentas reales.

Para publicar después de aprobación:

1. Respaldar la base y el código actuales; ensayar la migración sobre una copia.
2. Compilar frontend, administración y servidor, ejecutar todas las pruebas.
3. Desplegar manteniendo SQLite, `.env`, cuentas y secretos existentes.
4. Comprobar registro, ambos chats y denuncia/bloqueo con cuentas de prueba
   autorizadas. No enviar mensajes de prueba a usuarios reales.
5. Preparar una nueva compilación Android para mostrar la opción de adjuntar
   evidencia y el aviso actualizado. No se modificó ningún artefacto de Play.

Pendiente para siguientes entregas: solicitudes de conversación con consentimiento,
segundo factor/permisos administrativos, cola persistente de reanálisis de fotos,
paginación de chat y medición de resultados.
