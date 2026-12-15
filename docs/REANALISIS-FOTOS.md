# Reanálisis de fotos · integración del mini PC

**Implementación local, sin desplegar.** Reutiliza la conexión privada existente:
`PHOTO_MODERATION_URL`, `PHOTO_MODERATION_TOKEN` y `PHOTO_MODERATION_POLICY`.
No cambia el modelo, los umbrales, el túnel ni la instalación del mini PC.

## Flujo

- Una caída permite seguir registrándose por correo o Google con las protecciones
  existentes. La transacción de alta guarda una referencia pendiente por imagen
  única realmente guardada; nunca una aprobación falsa ni una copia adicional.
- También se distingue el detector opcional sin configurar de un análisis real.
  En desarrollo, las imágenes locales de demostración no se envían al detector.
- `server/index.mjs` inicia el trabajador. Al arrancar y cada 30 segundos busca
  trabajos vencidos; primero consulta `/health` autenticado, exige `ready: true`
  y la misma política. Usa después el mismo `/v1/moderate` privado del registro.
- Procesa como máximo cinco fotos por lote, una por solicitud. Dos procesos
  comparten una reserva global de 120 segundos y reservas de trabajo de 90 segundos.
  Un reinicio recupera las reservas vencidas; un resultado tardío pierde el derecho
  a escribir si la foto, el trabajo o la decisión han cambiado.
- Una caída, saturación, timeout, respuesta inválida o fallo de autenticación
  mantiene el trabajo pendiente, sin aprobación ni rechazo inventados. La espera
  por trabajo crece desde un minuto hasta una hora. No se abandona definitivamente
  una foto que aún está en el perfil; se mantienen reintentos limitados por lote
  y tiempo. Los errores registrados no contienen respuestas, secretos ni imágenes.
- Al apagar el servidor se detienen los nuevos lotes y se espera el trabajo en
  curso antes de cerrar SQLite.

## Rechazos y revisión

`approved` deja visible la foto. `rejected` y `review` la ocultan públicamente,
incluidos feeds, ficha, conversaciones y lista de bloqueados. Si se oculta la
principal, se muestra otra visible o ninguna. **No se borra el original, no se
cierra la cuenta y no se impone una sanción automática.**

El propietario conserva sus fotos en edición y ve un aviso en Mi perfil
(ES/EN/DE), con posibilidad de reemplazarlas o contactar con soporte. Las fotos
pendientes de un alta tolerada siguen visibles mientras esperan el análisis,
como en el comportamiento de registro existente; pendiente nunca significa
aprobada. Una decisión negativa elimina la antigua aprobación de caché de esa
imagen/política.

Las ediciones revalidan sesión/perfil y recomputan la máscara pública dentro de
una transacción. Reordenar fotos no elude la ocultación. Quitar una foto elimina
su referencia de revisión; borrar la cuenta elimina todas sus referencias por
cascada. El original del registro que ya se conservaba durante 90 días sigue
teniendo su retención independiente.

## Administración exclusivamente web

La sección **Fotos** de `/admin` está disponible para `owner` y `support`, no
para `analyst` ni para las cuentas de la app.

- La lista paginada carga metadatos, nunca imágenes ni credenciales del detector.
- «Comprobar detector privado» consulta salud sin enviar fotos; si se recuperó,
  permite adelantar el siguiente intento de la cola.
- Consultar una foto exige acción explícita, CSRF, contraseña administrativa
  reciente y un factor nuevo si está activado el 2FA. El acceso queda auditado.
- Aprobar u ocultar exige otra confirmación, motivo y versión vigente de la
  revisión; la decisión y la auditoría son atómicas. Una respuesta automática
  en vuelo no puede sobrescribirla.
- Se puede solicitar reanálisis de las fotos actuales de **una cuenta concreta**
  indicando su ID y motivo, con reautenticación y auditoría. No reabre decisiones
  humanas. Las fotos ya ocultas continúan así hasta una aprobación.

No se escanean automáticamente cuentas antiguas: antes de esta tanda no se
guardaba qué altas omitieron el detector. No es posible reconstruir esa cola con
fiabilidad. La acción concreta del panel permite revisar una cuenta identificada
sin iniciar un barrido general.

## Datos y despliegue pendiente

Migración aditiva: `users.photo_review_json`, `profile_photo_reviews` y
`photo_review_worker`. Solo estados, hash, referencias y coordinación; las fotos
siguen exclusivamente en los campos de perfil existentes. El token continúa en
el entorno privado del backend, nunca en SQLite ni en el cliente.

El enlace `https://fotos-onlyfachos.webrom.cc/health` respondió **401 sin token**:
es accesible y exige autenticación. Esto por sí solo **no verifica que el modelo
esté listo**. Falta comprobar salud autenticada y una imagen inocua desde el
backend con sus credenciales privadas al autorizar el despliegue. No se han
analizado fotos reales ni modificado cuentas, producción o Play.

Pruebas en `tests/photo-review.test.mjs`: ambos registros, caída/recuperación,
respuestas inválidas, ocultación, reordenación, borrado/edición en vuelo,
reservas concurrentes, reapertura SQLite, revisión humana y permisos/CSRF/2FA.
El contrato HTTP también se prueba contra un servicio local aislado.

Validación local: **261 pruebas correctas**, sintaxis y compilaciones de app,
administración y servidor correctas. En navegador, con SQLite en memoria y
cuentas ficticias: soporte consultó una foto inocua mediante reautenticación,
la aprobó con confirmación y la cola actualizó su estado; no hubo errores de
consola. Analítica no mostró Fotos y recibió `403` al consultar su API. El
servidor temporal se detuvo y se cerró la pestaña de prueba.
