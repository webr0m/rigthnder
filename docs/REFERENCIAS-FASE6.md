# Referencias · fase 6 · 2 de diciembre de 2026

Implementadas en la interfaz compartida de Android y la PWA de iOS, pendientes de revisión del titular. La fase de citas fue aprobada al continuar con referencias. Desarrollo local con SQLite temporal y cuentas ficticias, sin compilar paquetes de producción, sincronizar Capacitor, desplegar ni publicar.

## Alcance acordado

El titular eligió **revisión antes de publicar la frase y cualidades visibles al instante**. El sistema se basa en haber conversado; no depende de invitaciones, citas ni su resultado. No añade avisos push, ofertas automáticas después de un rechazo ni el cuestionario posterior a la cita.

- Chats → opciones → Dejar referencia. Muestra los estados bloqueada, disponible y ya enviada, con progreso real.
- Desbloqueo inicial: 101 mensajes válidos, tres días calendario distintos en America/Santiago y al menos 30 mensajes de cada participante. Cuentan texto con letras o números, fotos y audio. No cuentan stickers, reacciones, texto vacío, mensajes de solo emojis —incluidos banderas y teclas numéricas— ni los avisos automáticos actuales de propuestas de cita. Las reglas están centralizadas en `server/reference-rules.mjs`.
- Una referencia por autor y destinatario; una a tres cualidades del catálogo, adaptadas al género del destinatario. Frase opcional de hasta 140 unidades de texto del formulario.
- Firma con nombre u opción anónima. Los datos públicos y la bandeja del destinatario no incluyen el nombre ni el identificador del autor de una anónima. El formulario explica que el contenido podría permitir reconocerle y que moderación puede revisar la autoría.
- Resumen en el perfil únicamente cuando hay referencias visibles, con total, dos cualidades destacadas y la más reciente. Pantalla de lectura con tres cualidades destacadas, lista y carga de más referencias. No se añaden datos de referencias al feed ni a su orden o filtros.
- Mi perfil → Mis referencias: recibidas y escritas. El destinatario puede ocultar y volver a mostrar; una oculta no aparece ni cuenta. El autor puede retirar lo escrito, previa confirmación. No se permite editar ni escribir otra después de retirarla.
- El formulario mantiene la opción privada Reportar mediante el flujo existente, sin publicar una denuncia como referencia.

## Frases y moderación

Las cualidades válidas se publican al enviar. Una frase nueva queda `pending`: solo su autor y el equipo de moderación pueden leerla. El destinatario y otros perfiles solo reciben la frase si está `approved`.

El panel privado incorpora Frases de referencias, con pendientes, aprobadas y no aprobadas, paginación y decisión con motivo obligatorio. Reutiliza la autenticación de moderadores, control de origen administrativo y auditoría existentes. Aprobar permite verla; no aprobar o retirar una aprobación la elimina de las respuestas públicas, conservando las cualidades. Las decisiones no crean notificaciones.

## Datos y compatibilidad

Nueva tabla aditiva `profile_references`, con claves foráneas y unicidad del par autor/destinatario. Al retirar se eliminan texto y cualidades, conservando una marca mínima para impedir una segunda referencia; borrar la cuenta elimina sus filas por cascada. La exportación personal incorpora las referencias escritas.

Rutas nuevas para publicar, leer, gestionar visibilidad, retirar y moderar. El detalle de conversación agrega `reference` con requisitos y estado de envío; las rutas y reglas anteriores permanecen compatibles. Bloqueos y autores con moderación inactiva excluyen sus referencias de las listas y totales públicos. El estado oculto no se comunica al autor.

## Verificación

- 51 pruebas correctas, incluidas reglas de desbloqueo, calendario chileno, exclusión de emojis/avisos, migración sobre cuentas y mensajes existentes, persistencia al reabrir SQLite, validación, anonimato, permisos, moderación con auditoría, ocultación, retirada, borrado por cascada y exportación. Regresión de citas, Chats, medios, perfiles, preguntas, Comunidad, afiliados, PWA e idiomas.
- 20 vistas WebKit/Chrome, temas claro y oscuro, a 320, 360, 390, 430 y 768 px: estados del menú, máximo de tres cualidades, cancelación sin publicar, resumen/lista y gestor personal, sin desbordamientos ni errores de ejecución.
- Tres recorridos WebKit adicionales ES/EN/DE a 320 × 450 px: idioma real de la pantalla, nombre largo, límite de frase, controles accesibles mediante desplazamiento, enlace a denuncia privada y gestor.
- Recorrido con dos cuentas y una cuenta de moderación: doble pulsación produce un envío; cualidades inmediatas y frase retenida; aprobación desde el panel; anonimato conservado; ocultar, volver a mostrar y retirar. Se impide volver a publicar para el mismo destinatario.
- 30 archivos protegidos con SHA-256 idéntico al inicio. Portada, acceso, push, Comunidad, preguntas, medios, editor de citas, configuración nativa y versiones preservados. También se compararon literalmente el acceso de correo, ajustes/push de Mi perfil, las rutas existentes de mensajes/citas, el envío de medios y las traducciones anteriores.
- Comprobaciones de sintaxis, formato y diferencias sin errores. No se probaron teléfonos físicos ni se generaron APK/AAB o paquetes PWA de producción.

Evidencias locales: `.qa/references-tests.log`, `.qa/references-browser-result.json`, `.qa/references-edge-result.json`, `.qa/references-flow-result.json`, `.qa/references-protection.mjs`, capturas `.qa/references-compose-*.png`, `.qa/references-list-*.png`, `.qa/references-menu-*.png`, `.qa/references-own-pending.png`, `.qa/references-hidden-review.png` y `.qa/references-moderation-review.png`.

La fuente conserva la versión preparada `1.0.0-beta.1.16` / Android `10020`. La publicación y la prueba nativa siguen pendientes de que el titular autorice compilar el conjunto.
