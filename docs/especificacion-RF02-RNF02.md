# Especificación Técnica — RF-02 y RNF-02

**Proyecto:** TaskFlow Pro — API REST (NestJS + TypeORM + MySQL)
**Rama individual:** `feature/mailer-cors`
**Responsable:** _Nombre del integrante_
**Fecha:** 4 de diciembre de 2026

---

## 1. Resumen ejecutivo

Este documento especifica el diseño técnico de dos capacidades asignadas al equipo de desarrollo de **TaskFlow Pro**: el requisito funcional **RF-02** (notificación por correo electrónico al asignar una tarea, implementado con **Nodemailer**) y el requisito no funcional **RNF-02** (control de acceso entre orígenes mediante **CORS**). Ambos componentes se integran en la API REST existente de NestJS, que ya cubre autenticación JWT, gestión de usuarios con roles ADMIN, GERENTE y DESARROLLADOR, proyectos, tareas y notificaciones en tiempo real por WebSocket.

Para RF-02 se creó el módulo `src/mailer`, compuesto por el servicio `MailerService` (transporte SMTP mediante Nodemailer), una plantilla HTML con diseño moderno y sobrio, y la integración en los dos flujos de asignación existentes: la creación de una tarea ya asignada (`POST /tasks` con `assignedToId`) y la asignación posterior (`PATCH /tasks/:id/assign`). El envío es de tipo *best effort*: si el servidor SMTP falla, el error se registra en el log pero la asignación de la tarea no se revierte. Conforme a la restricción del proyecto, el correo se usa **exclusivamente** para notificar asignaciones; no se emplea para recuperar contraseñas ni para enviar códigos OTP.

Para RNF-02 se configuró `app.enableCors()` en el archivo `main.ts` con listas explícitas de orígenes (`CORS_ORIGINS`) y métodos HTTP permitidos (`CORS_METHODS`), definidos por variables de entorno. Solo los dominios autorizados pueden consumir la API desde un navegador, únicamente con los métodos declarados y con los encabezados `Content-Type` y `Authorization`, sin cookies, ya que la autenticación se realiza por token Bearer. El trabajo se gestiona en la rama individual `feature/mailer-cors`; el plan de commits y del Pull Request final se documenta en la sección 6.

## 2. Alcance, contexto y convenciones

La API de TaskFlow Pro está construida con NestJS 10, TypeScript, TypeORM y MySQL, con autenticación JWT (Passport y bcrypt), control de acceso por roles mediante guards y decoradores (`@Roles`, `JwtAuthGuard`, `RolesGuard`), limitación de peticiones con `@nestjs/throttler`, documentación Swagger y un gateway Socket.IO que emite los eventos `taskAssigned` y `taskStatusUpdated`. Sobre esa base, el alcance de esta especificación comprende únicamente RF-02 y RNF-02; no modifica los flujos de autenticación, la estructura de datos ni los permisos existentes.

**Convenciones:** RF-02 y RNF-02 identifican los requisitos; HU-01 a HU-04 identifican las historias de usuario (dos por requisito); y CA-x.y identifica cada criterio de aceptación, numerado de forma correlativa dentro de su historia. Los fragmentos de código y rutas de archivo se refieren al repositorio del proyecto y a la rama `feature/mailer-cors`. Los comandos de verificación asumen que la API corre en `http://localhost:3000` con las variables de entorno del archivo `.env.example` ya configuradas.

## 3. RF-02 — Correo de asignación de tareas (Nodemailer)

### 3.1 Descripción y objetivo

RF-02 exige notificar automáticamente por correo electrónico al usuario al que se le asigna una tarea. El objetivo es que el DESARROLLADOR conozca la asignación aunque no tenga la aplicación abierta, complementando al evento `taskAssigned` del WebSocket (que solo llega a clientes conectados). El correo incluye el título de la tarea, el proyecto, el estado inicial, la descripción y el gerente que la asignó, además de un botón de acceso directo al detalle de la tarea en el frontend.

> **Restricción explícita del proyecto:** el servicio de correo se usa únicamente para notificar asignaciones de tareas. **No** se implementa ni se invoca para recuperación de contraseñas ni para el envío de códigos OTP (verificación en dos pasos); cualquier flujo futuro de esa naturaleza requerirá una especificación aparte y una revisión de seguridad.

### 3.2 Diseño de la solución

Se creó el módulo global `src/mailer` con cuatro piezas:

| Componente | Ruta | Responsabilidad |
|---|---|---|
| `MailerModule` | `src/mailer/mailer.module.ts` | Módulo `@Global()` que provee y exporta `MailerService` a toda la aplicación. |
| `MailerService` | `src/mailer/mailer.service.ts` | Crea el transporte SMTP desde el `.env` y envía el correo; captura errores sin propagarlos. |
| Plantilla HTML | `src/mailer/templates/task-assignment.template.ts` | Genera el cuerpo HTML (y texto plano) del correo con los datos de la tarea. |
| Interfaz | `src/mailer/interfaces/task-assignment-mail.interface.ts` | Define `TaskAssignmentMailData`: destinatario, tarea, proyecto y asignador. |

El módulo se registra en `AppModule` y, al ser global, `TasksService` lo inyecta directamente sin importarlo. La integración ocurre en `TasksService.notifyAssignmentByEmail()`, un método privado que se invoca después de guardar la asignación en los dos flujos: `create()` y `assign()`. El método consulta en paralelo el usuario asignado y el proyecto (`Promise.all`) y delega el envío en `MailerService.sendTaskAssignment()`, pasando el GERENTE autenticado como asignador (`assignedBy`), dato que el controlador ya recibe con el decorador `@CurrentUser()`.

El transporte SMTP se construye en el constructor de `MailerService` a partir de las variables `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD` y `MAIL_FROM`. Si `MAIL_HOST` no está definido, el servicio queda deshabilitado y registra un aviso: la API funciona con normalidad y el envío se omite (comportamiento pensado para desarrollo y pruebas). El puerto 465 usa TLS implícito (`secure: true`) y el 587 comienza en claro y negocia STARTTLS. El envío incluye las dos versiones del cuerpo, HTML y texto plano, para clientes sin soporte HTML.

### 3.3 Plantilla del correo (diseño moderno y sobrio)

La plantilla usa tablas anidadas y estilos *inline* porque los clientes de correo (Gmail, Outlook, webmails) no cargan CSS externo y su soporte de flexbox o grid es nulo o inconsistente. El diseño es moderno y sobrio: fondo gris claro, tarjeta blanca centrada de 600 píxeles con esquinas redondeadas, cabecera azul marino con la marca TaskFlow Pro, bloque de detalles con fondo gris suave, botón azul de acción y pie con la nota legal. El ancho se define con `width="100%"` y `max-width: 600px`, y una media query reduce paddings y columnas en pantallas menores a 480 px; se verificó que no haya desplazamiento horizontal en visores de 320 a 1280 píxeles. Los valores dinámicos (título, descripción, proyecto, correo del asignador) se escapan con una función `escapeHtml()` para evitar HTML roto o inyección en el correo.

### 3.4 Variables de entorno y configuración

Toda la configuración de correo vive en el archivo `.env` (ver plantilla `.env.example`). Ninguna credencial se escribe en el código.

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `MAIL_HOST` | *(vacío = deshabilitado)* | Servidor SMTP; sin valor, el envío se omite y se registra en el log. |
| `MAIL_PORT` | `587` | Puerto SMTP; 465 activa TLS implícito automáticamente. |
| `MAIL_USER` / `MAIL_PASSWORD` | *(vacío)* | Credenciales SMTP; si faltan, se envía sin autenticar. |
| `MAIL_FROM` | `"TaskFlow Pro" <no-reply@taskflow.com>` | Remitente mostrado en el correo. |
| `FRONTEND_URL` | `http://localhost:5173` | Base del botón "Ver tarea en TaskFlow Pro". |

### 3.5 Flujo de la notificación

Paso a paso del flujo completo cuando un GERENTE asigna una tarea:

```text
1. GERENTE → PATCH /tasks/42/assign  (JWT válido, rol GERENTE)
2. TasksController.assign() → TasksService.assign(id, assignedToId, user)
3. Se valida que el usuario destino exista y sea DESARROLLADOR
4. Se guarda la asignación (assignedToId) en la tabla tasks
5. Gateway → evento 'taskAssigned' a la sala user_<id> (si está conectado)
6. notifyAssignmentByEmail() consulta usuario y proyecto → MailerService
7. Nodemailer envía el correo HTML al DESARROLLADOR → respuesta 200
```

Los pasos 5 a 7 ocurren **después** de persistir la asignación: un fallo de SMTP en el paso 7 se registra con `logger.error` y la respuesta sigue siendo `200` con la tarea asignada, porque notificar es *best effort* y nunca debe revertir la operación de negocio. Este comportamiento quedó verificado con la prueba de integración `src/tasks/tasks-mail.spec.ts` (siete casos, todos aprobados), que usa repositorios simulados y no requiere MySQL.

### 3.6 Pruebas y verificación

- **Compilación:** `npm run build` termina sin errores con la nueva dependencia `nodemailer` 10.6.3.
- **Prueba de integración:** `npx ts-node src/tasks/tasks-mail.spec.ts` ejecuta siete comprobaciones (creación con asignación envía correo, `assign()` reasigna y envía, destinatario y asunto correctos, tarea sin asignar no envía, fallo de SMTP no revierte la asignación), todas aprobadas.
- **Diseño del correo:** `npx ts-node src/mailer/preview/ethereal-preview.ts` genera el archivo `email-preview.html` con datos de ejemplo; el HTML se abrió en Chromium a 320, 375, 768 y 1280 píxeles sin desplazamiento horizontal y con todos los textos visibles.
- **Bandeja de prueba:** crear una cuenta en [Ethereal Email](https://ethereal.email), copiar sus credenciales SMTP al `.env` y volver a ejecutar el script de vista previa, que imprime el enlace de la bandeja de prueba.

## 4. RNF-02 — Control de acceso entre orígenes (CORS)

### 4.1 Descripción y objetivo

RNF-02 exige restringir qué dominios externos y qué métodos HTTP pueden consumir la API desde un navegador. Sin CORS, la política de mismo origen del navegador bloquearía al frontend; con CORS mal configurado (por ejemplo `origin: true`), cualquier página web podría llamar a la API en nombre de un usuario. El objetivo es una lista explícita y configurable de orígenes y métodos autorizados.

### 4.2 Diseño de la solución

En `src/main.ts`, antes de registrar los pipes y Swagger, se llama a `app.enableCors()` con la siguiente configuración:

| Opción | Valor | Justificación |
|---|---|---|
| `origin` | Lista de `CORS_ORIGINS` separada por comas | Solo los dominios autorizados reciben `Access-Control-Allow-Origin`. |
| `methods` | `CORS_METHODS` (por defecto `GET,POST,PATCH,DELETE`) | Limita los verbos HTTP que un origen autorizado puede usar. |
| `allowedHeaders` | `Content-Type`, `Authorization` | El frontend solo necesita el tipo de contenido y el token JWT. |
| `exposedHeaders` | `Content-Disposition` | Permite al frontend leer el header si se añaden descargas de archivos. |
| `credentials` | `false` | La autenticación es por Bearer token; no se usan cookies de sesión. |
| `maxAge` | `600` (10 minutos) | Cachea las respuestas preflight `OPTIONS` y reduce peticiones repetitivas. |

Las dos listas se leen de variables de entorno con `split(",")`, `trim` y normalización a mayúsculas para los métodos, de modo que añadir un nuevo dominio autorizado no requiere tocar código. Al arrancar, la consola imprime los orígenes y métodos activos, lo que facilita detectar errores de configuración en despliegues.

```dotenv
CORS_ORIGINS=http://localhost:5173,https://app.tudominio.com
CORS_METHODS=GET,POST,PATCH,DELETE
```

### 4.3 Comportamiento esperado

Cuando un navegador envía una petición con el encabezado `Origin`, la API responde con `Access-Control-Allow-Origin` únicamente si ese origen está en la lista; en caso contrario el navegador bloquea la respuesta para el JavaScript de la página (la petición llega al servidor, pero el cliente no puede leerla). Para métodos no simples como `PATCH`, o para `POST` con JSON, el navegador envía primero una petición preflight `OPTIONS`; la API la responde con los métodos y encabezados permitidos y el navegador cachea esa respuesta durante 10 minutos (`maxAge`). Las peticiones sin encabezado `Origin` (curl, Postman, scripts de servidor) no se ven afectadas por CORS, que es una política de navegador y no del servidor.

Comandos de verificación con curl — el primero debe devolver `Access-Control-Allow-Origin: http://localhost:5173` con código 204; el segundo (origen ajeno) no debe incluir ese encabezado:

```bash
curl -i -X OPTIONS http://localhost:3000/auth/login \
  -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST"

curl -i -X OPTIONS http://localhost:3000/auth/login \
  -H "Origin: http://evil.example.com" -H "Access-Control-Request-Method: POST"
```

### 4.4 Pruebas y verificación

La verificación de RNF-02 es funcional: con la API corriendo (`npm run start:dev`), los dos comandos curl anteriores deben mostrar el encabezado `Access-Control-Allow-Origin` solo para el origen autorizado. Además, `npm run build` compila `main.ts` sin errores y el arranque imprime en consola los orígenes y métodos cargados. Como regresión, se recomienda comprobar que el frontend en el origen autorizado sigue pudiendo llamar a los endpoints públicos (`POST /auth/login`) y protegidos (`GET /users/me` con token), y que el panel de Swagger (`http://localhost:3000/api/docs`) sigue accesible desde el mismo host.

## 5. Historias de usuario y criterios de aceptación

Cada requisito se descompone en dos historias de usuario con sus criterios de aceptación verificables. Los criterios están redactados para poder comprobarse con pruebas funcionales (curl, Swagger o la bandeja de correo) sin necesidad de inspeccionar el código.

### 5.1 HU-01 (RF-02) — Correo al crear una tarea ya asignada

**Como** GERENTE, **quiero** que al crear una tarea directamente asignada a un desarrollador (`POST /tasks` con `assignedToId`) el sistema le envíe un correo de notificación, **para** que se entere de la tarea aunque no tenga la aplicación abierta en ese momento.

**Criterios de aceptación:**

- **CA-1.1** Al crear una tarea con `assignedToId` válido (usuario DESARROLLADOR), el correo llega a la dirección del asignado en menos de 60 segundos en condiciones normales de red.
- **CA-1.2** El asunto del correo contiene el título de la tarea y el identificador de la marca: `[TaskFlow Pro] Se te asignó la tarea: <título>`.
- **CA-1.3** El cuerpo HTML muestra proyecto, estado inicial (Pendiente), descripción (o "Sin descripción registrada.") y el correo del GERENTE que la creó.
- **CA-1.4** Si el SMTP falla o está apagado, `POST /tasks` responde 201 y la tarea queda asignada; el error se registra en el log de la API.
- **CA-1.5** El correo no contiene enlaces de recuperación de contraseña ni códigos OTP de ningún tipo.

### 5.2 HU-02 (RF-02) — Correo al asignar una tarea existente

**Como** DESARROLLADOR, **quiero** recibir un correo cuando un GERENTE me asigne una tarea existente mediante `PATCH /tasks/:id/assign`, **para** poder priorizar mi trabajo sin revisar la aplicación constantemente.

**Criterios de aceptación:**

- **CA-2.1** Tras `PATCH /tasks/:id/assign` con `assignedToId` válido, el correo llega a la dirección del desarrollador asignado.
- **CA-2.2** El correo incluye un botón "Ver tarea en TaskFlow Pro" cuyo enlace apunta a `FRONTEND_URL` con el identificador de la tarea.
- **CA-2.3** Si la tarea se reasigna de un desarrollador a otro, el segundo desarrollador recibe la notificación con los datos vigentes de la tarea.
- **CA-2.4** El correo se renderiza correctamente (sin desplazamiento horizontal) en visores de 320 a 1280 píxeles de ancho.
- **CA-2.5** Las tareas creadas o consultadas sin asignación no generan ningún correo.

### 5.3 HU-03 (RNF-02) — Acceso del frontend autorizado

**Como** frontend de TaskFlow Pro (que corre en un dominio distinto a la API), **quiero** que la API autorice explícitamente mi origen y los métodos que uso, **para** poder consumirla desde el navegador sin quedar bloqueado por la política de mismo origen.

**Criterios de aceptación:**

- **CA-3.1** Las peticiones con `Origin` igual a un valor de `CORS_ORIGINS` reciben el encabezado `Access-Control-Allow-Origin` con ese origen.
- **CA-3.2** Las peticiones preflight `OPTIONS` de los métodos listados en `CORS_METHODS` responden 204 con `Access-Control-Allow-Methods` y `Access-Control-Allow-Headers` (`Content-Type`, `Authorization`).
- **CA-3.3** El frontend autorizado puede completar el flujo login → listar proyectos → crear/consultar tareas sin errores de CORS en la consola del navegador.
- **CA-3.4** Las respuestas preflight incluyen `Access-Control-Max-Age: 600`.

### 5.4 HU-04 (RNF-02) — Bloqueo de orígenes no autorizados

**Como** ADMIN de la plataforma, **quiero** que la API rechace las peticiones de navegación desde dominios que no estén en la lista de orígenes permitidos, **para** reducir la superficie de abuso de la API desde páginas de terceros.

**Criterios de aceptación:**

- **CA-4.1** Las peticiones con un `Origin` no incluido en `CORS_ORIGINS` no reciben el encabezado `Access-Control-Allow-Origin`, por lo que el navegador bloquea su lectura desde la página de origen.
- **CA-4.2** Un método HTTP no incluido en `CORS_METHODS` (por ejemplo `PUT`) es rechazado en el preflight: la respuesta no lo lista en `Access-Control-Allow-Methods`.
- **CA-4.3** Añadir un nuevo origen autorizado solo requiere editar `CORS_ORIGINS` en el `.env` y reiniciar la API, sin cambios de código.
- **CA-4.4** Las herramientas sin navegador (curl, Postman, integraciones de servidor) no se ven afectadas por la política CORS.

## 6. Gestión en GitHub: rama, commits y Pull Request

### 6.1 Rama individual

Todo el trabajo de RF-02 y RNF-02 se realiza en la rama individual `feature/mailer-cors`, creada a partir de la rama principal del repositorio (`main`):

```bash
git checkout main && git pull origin main
git checkout -b feature/mailer-cors
```

### 6.2 Plan de commits

Los commits siguen la convención Conventional Commits (`tipo(ámbito): descripción`) y se agrupan por capacidad para facilitar la revisión. Ningún commit sube credenciales: las claves SMTP viven solo en el `.env` local, que está en `.gitignore`.

| # | Commit | Contenido |
|---|---|---|
| 1 | `feat(mailer): módulo de correo con Nodemailer y plantilla HTML` | `src/mailer` (module, service, template, interface), `.env.example`, `package.json`. |
| 2 | `feat(tasks): correo de asignación en create y assign` | Integración en `tasks.service.ts` y `tasks.controller.ts`, con `@CurrentUser`. |
| 3 | `feat(config): CORS con orígenes y métodos restringidos` | `app.enableCors()` en `main.ts` leyendo `CORS_ORIGINS` y `CORS_METHODS`. |
| 4 | `docs(readme): guía de correo, CORS y verificación` | `README.md` y `src/tasks/tasks-mail.spec.ts` con la prueba de integración. |

### 6.3 Pull Request final

Al terminar, se abre el Pull Request de `feature/mailer-cors` hacia `main` con el título **"feat: correo de asignación (RF-02) y CORS (RNF-02)"**. La descripción del PR debe incluir:

1. Un resumen de los cambios (módulo `mailer` + CORS en `main.ts`).
2. La lista de requisitos cubiertos (RF-02 y RNF-02 con sus historias HU-01 a HU-04).
3. Cómo probar cada capacidad (comandos curl del punto 4.3 y script de vista previa del punto 3.6).
4. Capturas del correo en escritorio y móvil.

**Checklist del PR:**

- [ ] El build pasa (`npm run build`).
- [ ] La prueba de integración pasa (`npx ts-node src/tasks/tasks-mail.spec.ts`).
- [ ] El `.env.example` documenta todas las variables nuevas.
- [ ] El README explica la configuración de correo y CORS.
- [ ] No hay secretos en el historial de commits.

Tras la aprobación del equipo, se hace *merge* (squash o merge commit según la política del repositorio) y se elimina la rama.

## 7. Anexo: archivos creados y modificados

| Archivo | Cambio | Propósito |
|---|---|---|
| `src/mailer/mailer.module.ts` | Nuevo | Módulo global del servicio de correo. |
| `src/mailer/mailer.service.ts` | Nuevo | Transporte SMTP y envío *best effort*. |
| `src/mailer/templates/task-assignment.template.ts` | Nuevo | Plantilla HTML + texto plano del correo. |
| `src/mailer/interfaces/task-assignment-mail.interface.ts` | Nuevo | Contrato de datos del correo. |
| `src/mailer/preview/ethereal-preview.ts` | Nuevo | Vista previa del diseño y envío de prueba. |
| `src/tasks/tasks.service.ts` | Modificado | Envío del correo en `create()` y `assign()`. |
| `src/tasks/tasks.controller.ts` | Modificado | Pasa el GERENTE autenticado (`@CurrentUser`). |
| `src/tasks/tasks-mail.spec.ts` | Nuevo | Prueba de integración del flujo (7 casos). |
| `src/app.module.ts` | Modificado | Registro de `MailerModule`. |
| `src/main.ts` | Modificado | `app.enableCors()` con listas del `.env`. |
| `.env.example` | Modificado | Variables SMTP, `FRONTEND_URL`, `CORS_ORIGINS` y `CORS_METHODS`. |
| `package.json` / `package-lock.json` | Modificado | Dependencias `nodemailer`, `@types/nodemailer`, `@nestjs/testing`, `tsx`. |
| `README.md` | Modificado | Secciones de correo, CORS y verificación. |
