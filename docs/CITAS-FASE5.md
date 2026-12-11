# Flujo de citas · fase 5 · 2 de diciembre de 2026

Implementado en la interfaz compartida de Android y la PWA de iOS; aprobado por el titular al continuar con referencias. Los mockups orientan la presentación; se conservan las reglas y endpoints existentes. Pruebas en desarrollo, sin compilar paquetes de producción, sincronizar Capacitor, desplegar ni publicar.

## Invitación, acuerdo y coordinación

- Invitar a salir abre la elección del tipo de plan existente. Una invitación aceptada indica que ambas personas quieren verse; la cita se presenta como confirmada cuando hay día y lugar acordados.
- Coordinación en dos pasos: día/hora y lugar. Siete días de calendario, fecha alternativa, horarios sugeridos y hora personalizada; validación de fechas reales y futuras.
- El lugar lo escribe la persona, con nombre, dirección y ciudad. El mapa busca ese texto. No se agregan locales aliados, descuentos ni disponibilidad inventados.
- El editor recupera el plan confirmado o la propuesta que se quiere modificar. Indica que el plan anterior se conserva hasta que la otra persona acepte el cambio.
- Una propuesta pendiente impide abrir otra desde el editor. Si la otra persona acepta la invitación mientras el diálogo está abierto, se actualiza el paso que corresponde.
- Controles de envío ocupado y doble pulsación; los errores conservan el borrador. Cancelar la edición no envía propuestas.

## Cita confirmada

Tarjeta fija en la conversación con fecha, lugar, calendario, mapa, cambio y compartir. Al reducirse la altura, la tarjeta permite desplazarse por sus acciones para conservar el cuadro de mensaje visible. La fecha se muestra en la zona del dispositivo; el archivo de calendario usa el instante UTC y escapa el lugar.

Se mantienen la aceptación por la otra persona y el plan anterior ante una modificación rechazada o retirada. Compartir usa el mecanismo del dispositivo cuando está disponible y, en su defecto, copia el texto. No se incorporan recordatorios nuevos, referencias ni cambios de privacidad del rechazo en esta fase.

## Verificación

- 44 pruebas correctas: coordinación recíproca, helpers de fechas/calendario y regresión de Chats, medios, Comunidad, perfil, preguntas, afiliados, PWA y traducciones.
- 20 vistas WebKit/Chrome, temas claro/oscuro y anchos de 320, 360, 390, 430 y 768 px: editor, prellenado, navegación entre pasos, mapa, cancelación y geometría del chat.
- Tres recorridos adicionales WebKit ES/EN/DE a 320 px, altura de 450 px y zonas America/Santiago y Europe/Berlin: fecha pasada y lugar vacío rechazados, nombre largo, invitación, señal y cancelación sin modificar el plan. Se verificó la diferencia visual entre los dos pasos.
- Flujo local con dos cuentas ficticias: invitación, aceptación mutua, propuesta, aceptación de día/lugar, contrapropuesta prellenada, cambio aceptado y retirada de otro cambio. Los planes previos se conservaron en los casos correspondientes.
- Descarga de calendario comprobada en navegador; compartir comprobado con la API simulada, sin enviar datos a terceros. No se verificaron calendarios, hojas de compartir ni teclado de teléfonos físicos.
- SHA-256 de los 27 archivos protegidos sin cambios: portada, acceso, push, backend completo, fases anteriores, versiones y configuración nativa. El bloque de envío de mensajes/medios y las traducciones anteriores permanecen idénticos. Sintaxis, formato y diferencias sin errores.

Evidencias locales: `.qa/dates-tests.log`, `.qa/dates-browser-result.json`, `.qa/dates-edge-result.json`, `.qa/dates-flow-result.json` y capturas `.qa/dates-{day,place,invite,confirmed}-final-{light,dark}.png`. Servidor SQLite temporal y cuentas ficticias; no se usaron cuentas de producción ni se enviaron avisos push reales.

La fuente continúa preparada para `1.0.0-beta.1.16` / Android `10020`. Esta fase no modifica la versión ya preparada ni genera artefactos. La comprobación nativa y la distribución quedan para cuando el titular autorice compilar el conjunto.
