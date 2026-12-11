# Mi perfil · fase 2 · 2 de diciembre de 2026

Implementado en la interfaz compartida de Android y la PWA de iOS. El titular aprobó esta fase y pidió continuar con las preguntas para conocerse. Se trabajó y probó con el servidor de desarrollo, sin generar compilaciones de producción, sincronizar Capacitor ni publicar.

## Interfaz

- Cabecera compacta con foto, nombre, edad, corriente, ocupación y ciudad. La foto abre la vista previa. Las etiquetas de corriente siguen el género de la persona, como en Comunidad.
- Botones Editar perfil y Cómo me ven, fotos en una cuadrícula de tres columnas y acceso Editar fotos al editor existente.
- Porcentaje de perfil con sugerencia concreta y acceso a la sección pendiente. Se conserva el cálculo de diez indicadores y se reconocen también los creadores como referentes. Política y religión siguen siendo opcionales.
- Estadísticas reales de visitas, chats y citas. Si fallan, aparecen guiones con un aviso y reintento; no se inventan cifras. Las respuestas posteriores a abandonar la pantalla se descartan.
- Programa de afiliados conservado. El panel PRO mantiene su información de funciones futuras y ausencia de cobros en la beta.
- Pausa del perfil con indicador del estado y protección contra solicitudes repetidas mientras se guarda.

## Más sobre ti

Editor para los idiomas, niveles y países que la app ya admite. Permite guardar o cancelar, agregar y quitar entradas, validar idiomas vacíos y evitar países repetidos por mayúsculas o acentos.

El guardado reutiliza `/api/me` y conserva fotos, referentes, datos políticos y religiosos y el resto del perfil. No requiere migración de base de datos. El contador histórico de viajes se conserva hasta que la persona edita explícitamente la lista de países; a partir de ahí se calcula con esa lista. Se mantienen los límites actuales del servidor: ocho idiomas y doce países.

Hablemos de permanece en su editor actual. El catálogo de preguntas y los múltiples prompts se pueden abordar como una fase posterior.

## Pruebas sin compilación de producción

- 30 pruebas correctas de perfil, Comunidad, privacidad, afiliados, PWA y traducciones; dos pruebas nuevas verifican la sugerencia de completitud y la conservación de datos al editar extras.
- Comprobación de sintaxis y formato correctas.
- 20 vistas WebKit/Chrome en modos claro y oscuro, a 320, 360, 390, 430 y 768 px, sin desbordamientos en Mi perfil ni en el editor.
- Recorridos con SQLite en memoria y fotos/cuentas ficticias: vista previa, afiliados, editor de fotos, guardado y cancelación de idiomas/países, validación de entradas vacías y pausa/reactivación del perfil. Confirmación de que se conservan los demás campos al guardar.
- Tres vistas adicionales WebKit a 320 px con nombre largo, en español, inglés y alemán. Comprobado fallo de estadísticas con guiones y recuperación mediante Reintentar.
- Catorce archivos protegidos conservan sus SHA-256 iniciales de esta fase. Portada, acceso, push, registro, tarjetas de Comunidad, versiones y configuración nativa sin cambios. El componente Access y la sección BetaSettings permanecen idénticos.

Evidencias locales: `.qa/profile-tests.log`, `.qa/profile-browser-result.json`, `.qa/profile-edge-result.json`, `.qa/profile-review-webkit-light.png`, `.qa/profile-review-webkit-dark.png` y `.qa/profile-extras-review.png`.

Las pruebas visuales usan navegadores y tamaños móviles; no equivalen a una prueba en Android o iPhone físicos ni a una validación de un nuevo paquete nativo.

## Estado de versión

Continúa la preparación de `1.0.0-beta.1.16` / Android `10020`, sin incrementar versiones por cada fase. No se generaron paquetes nuevos ni se actualizó la versión publicada. La compilación y la publicación siguen aplazadas hasta acordarlas con el titular.
