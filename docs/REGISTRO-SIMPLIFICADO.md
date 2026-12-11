# Registro simplificado

La pregunta obligatoria «¿Qué te hace diferente?» está implementada localmente,
pendiente de publicar. El despliegue del 11 de diciembre indicado al final
corresponde al registro anterior, sin esa nueva obligación.

## Recorrido

- Después del acceso por correo/contraseña o Google, el perfil pide únicamente
  nombre, fecha de nacimiento, dos fotos propias y **«¿Qué te hace diferente?»**.
- La respuesta es obligatoria, admite entre 1 y 200 caracteres sin contar los
  espacios exteriores y se guarda como la presentación (`bio`) ya existente.
  Se valida también en el servidor, para altas por correo y Google; no puede
  omitirse al saltar los pasos opcionales. No se exige a cuentas existentes.
- Ciudad, sexo, trabajo y preferencias se agrupan en un desplegable opcional.
  Los otros dos pasos también son opcionales.
- Al pie de todos los pasos de creación aparece **«Saltar por ahora y crear mi
  cuenta»**. Guarda los datos ya completados y permite terminar sin recorrer los
  pasos restantes.
- La mayoría de edad y los consentimientos del perfil siguen siendo obligatorios.
  No se altera la verificación de correo ni Google.
- El pie del registro no flota sobre los campos: evita que un toque en las
  sugerencias termine creando la cuenta accidentalmente.

## Recordatorio

Comunidad muestra una tarjeta destacada y persistente mientras el perfil esté
incompleto, con porcentaje real y acceso a Mi perfil. Mi perfil también destaca
los pasos pendientes. El texto indica que completar los datos ayuda a que otras
personas te conozcan y **puede aumentar las posibilidades de hacer match**,
sin prometer resultados.

No bloquea el chat ni usa parpadeos. Se oculta cuando el perfil alcanza el 100 %
y no aparece en las cuentas de demostración. Política y religión no son necesarias
para completar el indicador.

## Datos y compatibilidad

- No se inventan sexo, ciudad ni idiomas cuando se omiten. El indicador ya no
  cuenta la intención predeterminada como un dato completado por la persona.
- El servidor acepta los campos opcionales vacíos tanto en correo como en Google,
  y permite completarlos después.
- El registro mínimo requiere sus fotos; se conserva la compatibilidad del
  formato completo de clientes antiguos que no enviaban un objeto `community`.
- Los datos políticos y religiosos solo se guardan con consentimiento explícito.
  Al saltar sin ese consentimiento no se envían esas respuestas.
- Dos ciudades desconocidas no se interpretan como personas cercanas.
- No hay migraciones ni cambios sobre cuentas existentes.

## Validación

- Pruebas de API para correo, Google, edad, fotos, consentimientos, edición posterior,
  filtros y datos sensibles, además de la suite existente.
- Recorridos en Chromium con los componentes reales: salto en el primer paso,
  bloqueo sin fotos, salto desde el segundo paso conservando las respuestas
  no sensibles y aviso de perfil incompleto.
- Aviso comprobado en español y alemán, sin desbordamiento a 320 px de ancho.
- Las pruebas de navegador usan una vista local aislada: no crean cuentas reales,
  envían correo ni contactan con Google.

Backend y PWA publicados el 11 de diciembre de 2026; ver
[registro del despliegue](REGISTRO-DESPLIEGUE-2026-12-11.md). No se generó ni
publicó un nuevo APK/AAB: los clientes Android anteriores que no envían el
comprobante de Turnstile necesitan una actualización para crear cuentas.
