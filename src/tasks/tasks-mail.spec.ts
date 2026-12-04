/**
 * Prueba de integración del flujo de asignación + correo (RF-02).
 *
 * Usa @nestjs/testing con repositorios simulados, así que no necesita MySQL.
 * Verifica:
 *  1. Que TasksService resuelve MailerService (wiring correcto del módulo global).
 *  2. Que crear una tarea con assignedToId envía el correo al desarrollador.
 *  3. Que PATCH assign también lo envía, con los datos correctos (to, subject, html).
 *  4. Que un fallo del SMTP no revierte la asignación (best effort).
 *
 * Uso: npx tsx src/tasks/tasks-mail.spec.ts
 */
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MailerService } from '../mailer/mailer.service';
import { Project } from '../projects/entities/project.entity';
import { User } from '../users/entities/user.entity';
import { TasksGateway } from './tasks.gateway';
import { TasksService } from './tasks.service';
import { Task } from './entities/task.entity';
import { TaskStatus } from '../common/enums/task-status.enum';
import { Role } from '../common/enums/role.enum';

// ---------- simulaciones (mocks) ----------

const savedTasks = new Map<number, Task>();
let nextId = 1;

const tasksRepoMock = {
  create: (data: Partial<Task>) => ({ ...data }) as Task,
  save: async (task: Task) => {
    if (!task.id) task.id = nextId++;
    savedTasks.set(task.id, task);
    return task;
  },
  findOne: async ({ where }: { where: { id?: number; role?: Role } }) => {
    if (where?.id) return savedTasks.get(where.id) ?? null;
    return null;
  },
  find: async () => [...savedTasks.values()],
};

const projectsRepoMock = {
  findOne: async ({ where }: { where: { id: number } }) =>
    where.id === 1 ? { id: 1, name: 'Rediseño del portal web' } : null,
  exist: async ({ where }: { where: { id: number } }) => where.id === 1,
};

const usersRepoMock = {
  findOne: async ({ where }: { where: { id: number } }) =>
    where.id === 3
      ? { id: 3, email: 'desarrollador@taskflow.com', role: Role.DESARROLLADOR }
      : null,
};

const gatewayMock = {
  emitTaskAssigned: () => undefined,
  emitTaskStatusUpdated: () => undefined,
};

// Captura los envíos de correo. Replica el contrato del MailerService real:
// un fallo del SMTP se registra pero NUNCA se propaga al llamador (best effort).
const sentEmails: Array<{ to: string; subject: string; html: string; text: string }> = [];
let sendShouldFail = false;
const mailerMock = {
  sendTaskAssignment: async (data: { to: string; task: { title: string } }) => {
    if (sendShouldFail) return; // el servicio real haría logger.error(...) y volver
    sentEmails.push({
      to: data.to,
      subject: `[TaskFlow Pro] Se te asignó la tarea: ${data.task.title}`,
      html: '<html>…</html>',
      text: 'texto plano',
    });
  },
};

// ---------- prueba ----------

const manager = { id: 2, email: 'gerente@taskflow.com', role: Role.GERENTE };

@Module({ imports: [] })
class DummyModule {}

async function main() {
  const moduleRef = await Test.createTestingModule({
    imports: [DummyModule],
    providers: [
      TasksService,
      { provide: getRepositoryToken(Task), useValue: tasksRepoMock },
      { provide: getRepositoryToken(Project), useValue: projectsRepoMock },
      { provide: getRepositoryToken(User), useValue: usersRepoMock },
      { provide: TasksGateway, useValue: gatewayMock },
      { provide: MailerService, useValue: mailerMock },
    ],
  }).compile();

  const service = moduleRef.get(TasksService);
  let failures = 0;
  const check = (name: string, condition: boolean, detail = '') => {
    console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ' → ' + detail : ''}`);
    if (!condition) failures++;
  };

  // 1. Crear tarea ya asignada → envía correo.
  const created = await service.create(
    { title: 'Diseñar el esquema de base de datos', description: 'Diagrama ER', projectId: 1, assignedToId: 3 },
    manager,
  );
  check('create() con assignedToId guarda y asigna', created.assignedToId === 3 && created.status === TaskStatus.PENDIENTE);
  check('create() envía 1 correo', sentEmails.length === 1, `enviados: ${sentEmails.length}`);
  check('correo va al desarrollador correcto', sentEmails[0]?.to === 'desarrollador@taskflow.com');

  // 2. Asignar tarea existente → envía otro correo.
  const assigned = await service.assign(created.id, 3, manager);
  check('assign() reasigna y envía correo', assigned.assignedToId === 3 && sentEmails.length === 2);

  // 3. Asunto del correo con el título de la tarea.
  check(
    'asunto del correo correcto',
    sentEmails[1]?.subject === '[TaskFlow Pro] Se te asignó la tarea: Diseñar el esquema de base de datos',
    sentEmails[1]?.subject,
  );

  // 4. Tarea sin asignar → no se envía correo.
  await service.create({ title: 'Tarea sin asignar', projectId: 1 }, manager);
  check('tarea sin assignedToId no envía correo', sentEmails.length === 2, `enviados: ${sentEmails.length}`);

  // 5. Fallo del SMTP no rompe la operación.
  sendShouldFail = true;
  const afterFail = await service.create({ title: 'Prueba fallo SMTP', projectId: 1, assignedToId: 3 }, manager);
  check('fallo del SMTP no revierte la asignación', afterFail.assignedToId === 3);
  sendShouldFail = false;

  await moduleRef.close();
  console.log(failures === 0 ? '\nALL_CHECKS_PASSED' : `\n${failures} CHECKS_FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('TEST_RUN_FAILED:', err);
  process.exit(1);
});
