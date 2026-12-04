/**
 * Vista previa del correo de asignación de tarea (RF-02).
 *
 * 1. Genera `email-preview.html` con datos de ejemplo para revisar el diseño
 *    sin necesidad de un servidor SMTP (ábrelo en el navegador).
 * 2. Si se definen credenciales de Ethereal (https://ethereal.email) en el .env,
 *    envía un correo real de prueba y muestra el enlace de la bandeja.
 *
 * Uso: npx tsx src/mailer/preview/ethereal-preview.ts
 */
import * as fs from 'fs';
import * as path from 'path';
import * as nodemailer from 'nodemailer';
import { taskAssignmentTemplate } from '../templates/task-assignment.template';
import { TaskAssignmentMailData } from '../interfaces/task-assignment-mail.interface';

const sampleData: TaskAssignmentMailData = {
  to: 'desarrollador@taskflow.com',
  task: {
    id: 42,
    title: 'Diseñar el esquema de base de datos',
    description: 'Incluir diagrama ER y script SQL con las tablas users, projects y tasks.',
    status: 'pendiente',
  },
  projectName: 'Rediseño del portal web',
  assignedBy: { email: 'gerente@taskflow.com' },
};

async function main() {
  // 1. Vista previa local del diseño.
  const html = taskAssignmentTemplate(sampleData);
  const outFile = path.join(process.cwd(), 'email-preview.html');
  fs.writeFileSync(outFile, html, 'utf-8');
  console.log(`Vista previa generada: ${outFile}`);
  console.log('Ábrela en el navegador para revisar el diseño del correo.\n');

  // 2. Envío de prueba con Ethereal (solo si hay credenciales en el .env).
  const host = process.env.MAIL_HOST;
  const user = process.env.MAIL_USER;
  const pass = process.env.MAIL_PASSWORD;
  if (!host || !user || !pass) {
    console.log('MAIL_HOST/MAIL_USER/MAIL_PASSWORD no definidos: no se envía correo de prueba.');
    return;
  }

  const transporter = nodemailer.createTransport({ host, port: 587, auth: { user, pass } });
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM ?? '"TaskFlow Pro" <no-reply@taskflow.com>',
    to: sampleData.to,
    subject: `[TaskFlow Pro] Se te asignó la tarea: ${sampleData.task.title}`,
    html,
  });
  console.log('Correo de prueba enviado:');
  console.log(nodemailer.getTestMessageUrl(info));
}

main().catch((err) => {
  console.error('Error en la vista previa:', err);
  process.exit(1);
});
