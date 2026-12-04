# TaskFlow Pro — API REST

API REST para gestión de proyectos y tareas, construida con **NestJS + TypeScript**, **MySQL (TypeORM)**,
autenticación **JWT** (Passport + bcrypt), control de acceso por **roles** y documentación **Swagger**.

## Puesta en marcha

```bash
# 1. Dependencias
npm install

# 2. Base de datos (MySQL 8+ / MariaDB 10.6+)
mysql -u root -p -e "CREATE DATABASE taskflow_pro CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 3. Variables de entorno: edita .env (DB_PASSWORD, JWT_SECRET, SEED_ADMIN_PASSWORD)

# 4. Crear el primer ADMIN (las tablas se crean automáticamente en desarrollo)
npm run seed

# 5. Iniciar la API
npm run start:dev
```

- API: <http://localhost:3000>
- Swagger: <http://localhost:3000/api/docs>

### Tiempo real y límites de peticiones

- El Gateway Socket.IO se conecta en `http://localhost:3000` y requiere un JWT vigente.
  En el handshake envía `auth: { token: access_token }` (también se acepta
  `Authorization: Bearer <access_token>`). Cada cliente autenticado se une únicamente
  a su sala privada `user_<id>`.
- `taskAssigned` se emite al crear o asignar una tarea; `taskStatusUpdated`, al cambiar
  el estado. Ambos eventos contienen la tarea guardada.
- La API limita por defecto a 100 peticiones por minuto; `POST /auth/login` permite
  como máximo 5 peticiones por minuto por dirección IP.

Ejemplo mínimo con el paquete `socket.io-client`:

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: { token: '<access_token>' },
});
socket.on('connect', () => console.log('Conectado', socket.id));
socket.on('taskAssigned', (task) => console.log('Tarea asignada', task));
socket.on('taskStatusUpdated', (task) => console.log('Estado actualizado', task));
socket.on('disconnect', (reason) => console.log('Desconectado', reason));
```

Inicia sesión con `POST /auth/login` y usa el `access_token` en el ejemplo. Para probar
los eventos, conecta el usuario desarrollador asignado a una tarea, y después usa las
rutas REST `PATCH /tasks/:id/assign` o `PATCH /tasks/:id/status` con el usuario autorizado.
Para comprobar el límite, envía seis peticiones consecutivas a `POST /auth/login` dentro
de un minuto: la sexta debe responder `429 Too Many Requests`. Para ver el límite general,
realiza más de 100 peticiones dentro del mismo minuto a una ruta API.

### Correo de asignación de tareas (RF-02)

Cuando un GERENTE crea una tarea ya asignada (`POST /tasks` con `assignedToId`) o la asigna
después (`PATCH /tasks/:id/assign`), el DESARROLLADOR recibe un correo HTML con los datos
de la tarea (título, proyecto, estado, descripción y gerente que la asignó). El envío usa
**Nodemailer** y se configura en el `.env`:

```dotenv
FRONTEND_URL=http://localhost:5173   # destino del botón "Ver tarea"
MAIL_HOST=smtp.gmail.com             # vacío = envío deshabilitado (solo log)
MAIL_PORT=587
MAIL_USER=tu_usuario
MAIL_PASSWORD=tu_password_de_aplicacion
MAIL_FROM="TaskFlow Pro" <no-reply@taskflow.com>
```

Para pruebas locales sin cuenta SMTP real, levanta un servidor de correo de prueba con
`npx tsx src/mailer/preview/ethereal-preview.ts` o usa [Ethereal Email](https://ethereal.email):
crea una cuenta, copia sus credenciales al `.env` y revisa la bandeja generada.

Notas de diseño:

- El correo se envía **después** de guardar la asignación; si el SMTP falla, el error se
  registra en el log pero la asignación NO se revierte (la notificación es "best effort").
- Restricción del proyecto: el correo se usa **solo** para asignación de tareas; no sirve
  para recuperar contraseñas ni envía códigos OTP.
- La plantilla (`src/mailer/templates/task-assignment.template.ts`) usa tablas anidadas y
  estilos inline para renderizar bien en Gmail, Outlook y webmails, con diseño moderno
  y sobrio: tarjeta blanca de 600 px, cabecera azul marino y botón de acceso directo.

### CORS (RNF-02)

`main.ts` llama a `app.enableCors()` con orígenes y métodos restringidos por variables de
entorno, de modo que solo los dominios autorizados pueden consumir la API desde un navegador:

```dotenv
CORS_ORIGINS=http://localhost:5173,https://app.tudominio.com   # separados por coma
CORS_METHODS=GET,POST,PATCH,DELETE
```

- `credentials: false` porque la autenticación es por `Authorization: Bearer`, sin cookies.
- Solo se aceptan los headers `Content-Type` y `Authorization`.
- Las respuestas preflight (`OPTIONS`) se cachean 10 minutos (`maxAge: 600`).
- Un origen no listado recibe el bloqueo estándar del navegador (sin `Access-Control-Allow-Origin`).

Puedes verificarlo con:

```bash
# Origen permitido → respuesta con Access-Control-Allow-Origin
curl -i -X OPTIONS http://localhost:3000/auth/login \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST"

# Origen no permitido → sin el header Access-Control-Allow-Origin
curl -i -X OPTIONS http://localhost:3000/auth/login \
  -H "Origin: http://evil.example.com" \
  -H "Access-Control-Request-Method: POST"
```

### Probar en Swagger
1. `POST /auth/login` con el ADMIN del seed (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).
2. Copia el `access_token`, pulsa **Authorize** (candado) y pégalo.
3. Con el ADMIN crea un GERENTE y un DESARROLLADOR: `POST /users`.
   (Un DESARROLLADOR también puede crearse con `POST /auth/register`.)

## Modelo de datos

```
User (1) ──< Project   (Project.createdById → User)      onDelete: RESTRICT
Project (1) ──< Task   (Task.projectId → Project)         onDelete: CASCADE
User (1) ──< Task      (Task.assignedToId → User, null)   onDelete: SET NULL
```

## Endpoints y permisos

| Método | Ruta | Acceso |
|---|---|---|
| POST | `/auth/register` | Público (siempre crea rol DESARROLLADOR) |
| POST | `/auth/login` | Público |
| POST | `/users` | ADMIN |
| GET | `/users` | ADMIN, GERENTE |
| GET | `/users/me` | Cualquier usuario autenticado |
| POST | `/projects` | ADMIN, GERENTE |
| GET | `/projects` · `/projects/:id` | Cualquier usuario autenticado |
| PATCH | `/projects/:id` | Creador del proyecto o ADMIN |
| DELETE | `/projects/:id` | ADMIN |
| POST | `/tasks` | GERENTE |
| PATCH | `/tasks/:id/assign` | GERENTE (solo a usuarios DESARROLLADOR) |
| GET | `/tasks/project/:projectId` | Cualquier usuario autenticado |
| PATCH | `/tasks/:id/status` | **Solo** el usuario asignado a la tarea |
| DELETE | `/tasks/:id` | ADMIN |

## Decisiones de diseño

- **Registro público seguro:** `/auth/register` ignora cualquier rol y crea DESARROLLADOR; los demás roles
  solo los asigna un ADMIN (`POST /users`). El primer ADMIN se crea con `npm run seed`.
- **Estado de tarea:** la regla "solo el asignado" se aplica sin excepciones (ni ADMIN ni GERENTE).
- **Contraseñas:** hash bcrypt; la columna usa `select: false`, por lo que nunca se devuelve en respuestas.
- **Login:** mismo mensaje de error para email inexistente y contraseña incorrecta.
- **Token:** la estrategia JWT consulta la BD en cada petición, así que un usuario eliminado pierde acceso
  y el rol siempre es el vigente.
- **Validación global:** `whitelist` + `forbidNonWhitelisted` rechazan campos no declarados en los DTOs.
- **Correo de asignación (RF-02):** el módulo `MailerModule` es global y el envío es "best effort":
  si el SMTP falla solo se registra en el log, la asignación de la tarea nunca se revierte.
- **CORS (RNF-02):** orígenes y métodos se definen por `.env` (`CORS_ORIGINS`, `CORS_METHODS`);
  no se permiten cookies (`credentials: false`) porque la autenticación es por Bearer token.

## Estructura

```
src/
├── main.ts · app.module.ts
├── config/        database.config.ts
├── common/        enums · decorators (@Roles, @CurrentUser) · guards (JwtAuthGuard, RolesGuard) · interfaces
├── auth/          controller · service · JwtStrategy · DTOs
├── users/         entity · controller · service · DTOs
├── projects/      entity · controller · service · DTOs
├── tasks/         entity · controller · service · gateway · DTOs
├── mailer/        MailerService (Nodemailer, RF-02) · plantilla HTML · vista previa
└── database/      seed.ts
```

## Producción

`synchronize` solo está activo si `NODE_ENV !== 'production'`. En producción usa migraciones de TypeORM,
un `JWT_SECRET` largo y aleatorio, y `npm run build && npm run start:prod`.