# Protección del registro y de las fotos

Implementación local: **no está desplegada ni configurada en el servidor público**.
No se han enviado fotos reales de usuarios a ningún proveedor.

## Qué protege

- Cloudflare Turnstile se verifica **en el servidor** en cada alta por correo o
  Google. Se comprueban resultado, hostname permitido, acción `register`, fecha
  y un ticket vinculado al correo y a la red de la solicitud.
- Tickets de 10 minutos y tokens de un solo uso. SQLite impide repetirlos incluso
  en solicitudes simultáneas o entre varios procesos de Node.
- Límites persistentes compartidos entre correo y Google: 20 intentos/hora,
  80/día y 5 cuentas/día por red, además de límites por correo. IPv6 se agrupa por
  prefijo /56. Se agrupan las variantes `+alias` y puntos de Gmail para la cuota,
  sin cambiar el correo de acceso del usuario.
- Los límites de intentos se aplican antes de leer el JSON. No se confía
  directamente en cabeceras de IP enviadas por el cliente.
- Campo trampa no visible. El CAPTCHA no sustituye la verificación del correo,
  los controles de edad ni las denuncias y bloqueos existentes.
- Las fotos nuevas de registro, edición de perfil e imágenes del chat se revisan
  en el servicio privado **antes de guardarlas**. La comprobación del chat vuelve
  a verificar sesión, bloqueos y acceso después de analizar la imagen.
- Si el detector no está disponible o responde de forma incompleta, no se acepta
  una imagen nueva. Una caída no impide editar texto conservando las fotos
  actuales ni iniciar sesión con una cuenta existente.

Los umbrales por red pueden afectar a redes compartidas. Ajusta
`REGISTRATION_ACCOUNTS_DAILY` y `REGISTRATION_ATTEMPTS_HOURLY` según tráfico real;
no desactives Turnstile como solución a un límite demasiado bajo.

## 1. Cloudflare Turnstile

Crear un widget **Managed** para el dominio público donde se sirve la API.
Configurar únicamente en el `.env` privado del servidor:

```dotenv
REGISTRATION_PROTECTION_ENABLED=true
TURNSTILE_SITE_KEY=clave_publica_del_widget
TURNSTILE_SECRET_KEY=secreto_del_widget
TURNSTILE_HOSTNAMES=onlyfachos.webrom.cc
PUBLIC_URL=https://onlyfachos.webrom.cc
```

La clave secreta nunca lleva prefijo `VITE_`. La clave pública se sirve en una
página aislada que contiene el widget, no en el paquete móvil. Se puede renovar
sin recompilar el APK.

El registro muestra ese widget en un iframe HTTPS del backend. Así Android no
necesita registrar `localhost` como dominio de producción de Turnstile.
La página permite únicamente los ancestros de `ALLOWED_ORIGINS`, usa CSP con
nonce y no puede embeberse desde un dominio ajeno. La app valida origen,
ventana emisora y ticket de cada `postMessage`.

Mantener el User-Agent normal y estable en WebView. Probar el widget real en
Android y en la PWA iOS antes del lanzamiento; no hay una prueba física con las
claves definitivas en esta implementación.

El servidor consulta exclusivamente
`https://challenges.cloudflare.com/turnstile/v0/siteverify`, con plazo máximo y
respuesta acotada. Cloudflare recibe el token y la IP, no fotos, contraseñas ni
mensajes. Se documentó este tratamiento en privacidad.

**Sin claves válidas, en producción se rechazan altas nuevas, no se omite el
CAPTCHA.** Las apps anteriores sin soporte del nuevo registro deberán actualizarse.
Las claves de prueba oficiales se reservan para desarrollo.

## 2. Detector privado

`services/photo-moderation/` contiene un servicio de CPU basado en NudeNet 3.4.2
y el modelo ONNX 320n incluido en ese paquete. Las dependencias están fijadas y
el hash del modelo se verifica al iniciar. No se descargan modelos ni se envían
imágenes a Internet durante el análisis.

En un servidor propio con Docker:

```powershell
# Generar y guardar en un gestor de secretos; no subir el resultado al repositorio.
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Configurar el mismo `PHOTO_MODERATION_TOKEN`, de al menos 32 caracteres, en el
backend y en el entorno del contenedor. Después:

```sh
docker compose -f services/photo-moderation/compose.yaml up -d --build
```

En el `.env` privado de Node, si ambos servicios comparten máquina:

```dotenv
PHOTO_MODERATION_URL=http://127.0.0.1:8181/v1/moderate
PHOTO_MODERATION_TOKEN=el_mismo_secreto_privado
PHOTO_MODERATION_POLICY=nudity-v1
PHOTO_MODERATION_REQUIRED=true
PHOTO_MODERATION_REQUESTS_HOURLY=60
```

El puerto Docker solo se publica en `127.0.0.1`, no en Internet. Si el backend
está en otra máquina, usar HTTPS con certificado válido, firewall o red privada,
y permitir acceso solo desde el backend. Nunca exponer este servicio a la app
móvil ni poner el token en JavaScript del navegador.

Un hosting compartido de cPanel puede no permitir Docker, ONNX o un proceso
persistente adicional. En ese caso hace falta un VPS/servidor privado para el
detector. No desplegar el backend nuevo hasta que este servicio esté operativo.

El contenedor se ejecuta sin privilegios, con sistema de archivos de solo
lectura, 1 GB de memoria y dos CPU como límites iniciales. Revisar rendimiento
con el hardware real. El servicio limita solicitudes, tamaño, píxeles, formatos,
concurrencia y tiempo de lectura; no guarda fotos ni registra cuerpos o
cabeceras. Rechaza archivos animados y revisa solo JPEG/PNG/WebP decodificables.

Revisar las licencias del paquete y sus pesos derivados de YOLO antes de
redistribuir un contenedor o cambiar de modelo.

## Alcance y errores del detector

Se rechazan exposiciones explícitas de genitales, ano, pecho femenino y nalgas
con puntuación de al menos 0,65. Entre 0,40 y 0,65 no se publica automáticamente:
se pide otra foto o contactar con soporte. No se bloquean cuentas por una sola
clasificación. Rostros, piel ordinaria, abdomen o pecho masculino no son por sí
solos motivo de rechazo.

**No es un detector completo de pornografía, violencia, menores o suplantación.**
Puede cometer falsos positivos y negativos, y no determina edad ni identidad.
La revisión y las denuncias humanas siguen siendo necesarias. Este cambio no
escanea retrospectivamente las fotos ya guardadas ni crea una cola que almacene
material rechazado.

Al cambiar el modelo o los umbrales, cambiar también la versión de política en
ambos servicios para invalidar las aprobaciones antiguas de la caché.

## Datos técnicos y conservación

Las cuotas usan HMAC de red/correo con un secreto persistente en SQLite; no
guardan esos identificadores en claro. Eliminar una cuenta no borra la cuota,
para impedir altas y bajas repetidas. Los contadores caducan al terminar su
ventana, de como máximo 24 horas. Tickets y hashes de tokens caducan en 10 minutos.

La caché conserva únicamente hash de la imagen, política y aprobación durante
24 horas, no otra copia de la foto ni las detecciones del modelo. Los datos
caducados se purgan al usar las protecciones o al reiniciar el backend.

Configurar `TRUST_PROXY` según la topología real del hosting. No activar confianza
en proxies que permitan a un cliente elegir su propia IP. Para ataques
distribuidos se necesitan además límites en el proxy/WAF y monitorización.
Ningún CAPTCHA garantiza eliminar todos los bots.

## Validación

- Pruebas automáticas de CAPTCHA, replay, hostname, acción, ticket, fecha,
  cuotas persistentes, correos alternativos y cabeceras falsificadas.
- Pruebas de registro por correo y Google, fotos del perfil y del chat,
  interrupciones, respuestas incompletas y caché del detector.
- Pruebas Python de umbrales y del servicio HTTP privado.
- Modelo real instalado y ejecutado localmente con una imagen de prueba
  inocua; las pruebas de rechazo usan respuestas simuladas, no material explícito.

Desarrollo local sin claves utiliza las opciones desactivadas de desarrollo.
En producción ambas protecciones son obligatorias por defecto. Las opciones
`false` existen para pruebas aisladas y mantenimiento controlado, no son una
configuración recomendada para un registro público.
