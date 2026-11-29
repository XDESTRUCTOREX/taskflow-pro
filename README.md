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

## Estructura

```
src/
├── main.ts · app.module.ts
├── config/        database.config.ts
├── common/        enums · decorators (@Roles, @CurrentUser) · guards (JwtAuthGuard, RolesGuard) · interfaces
├── auth/          controller · service · JwtStrategy · DTOs
├── users/         entity · controller · service · DTOs
├── projects/      entity · controller · service · DTOs
├── tasks/         entity · controller · service · DTOs
└── database/      seed.ts
```

## Producción

`synchronize` solo está activo si `NODE_ENV !== 'production'`. En producción usa migraciones de TypeORM,
un `JWT_SECRET` largo y aleatorio, y `npm run build && npm run start:prod`.
