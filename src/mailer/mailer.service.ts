import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { TaskAssignmentMailData } from './interfaces/task-assignment-mail.interface';
import { taskAssignmentTemplate } from './templates/task-assignment.template';

/**
 * Servicio de correo basado en Nodemailer (RF-02).
 *
 * Alcance: SOLO notifica por correo la asignación de tareas.
 * Restricción del proyecto: no se usa para recuperación de contraseñas
 * ni para enviar códigos OTP.
 *
 * El envío es "fire-and-forget": un fallo del SMTP se registra en el log
 * pero NO interrumpe la operación principal (la tarea ya quedó asignada).
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transporter: nodemailer.Transporter | null = null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('MAIL_HOST');
    const port = Number(config.get<string>('MAIL_PORT', '587'));
    const user = config.get<string>('MAIL_USER');
    const pass = config.get<string>('MAIL_PASSWORD');

    this.from = config.get<string>('MAIL_FROM', `"TaskFlow Pro" <no-reply@taskflow.com>`);

    // Sin MAIL_HOST configurado el servicio queda deshabilitado (útil en desarrollo/tests).
    if (!host) {
      this.logger.warn('MAIL_HOST no definido: el envío de correos queda deshabilitado');
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465, // 465 usa TLS implícito; 587 arranca en claro y sube a TLS
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  /**
   * Envía el correo HTML de asignación de tarea al desarrollador correspondiente.
   * No lanza errores hacia el llamador: solo registra el fallo en el log.
   */
  async sendTaskAssignment(data: TaskAssignmentMailData): Promise<void> {
    if (!this.transporter) {
      this.logger.log(`Correo omitido (SMTP deshabilitado): tarea ${data.task.id} para ${data.to}`);
      return;
    }

    const appName = 'TaskFlow Pro';
    try {
      const info = await this.transporter.sendMail({
        from: this.from,
        to: data.to,
        subject: `[${appName}] Se te asignó la tarea: ${data.task.title}`,
        html: taskAssignmentTemplate(data),
        text: stripHtml(taskAssignmentTemplate(data)),
      });
      this.logger.log(`Correo de asignación enviado a ${data.to} (tarea ${data.task.id}): ${info.messageId}`);
    } catch (error) {
      this.logger.error(
        `No se pudo enviar el correo de asignación a ${data.to} (tarea ${data.task.id}): ${errorMessage(error)}`,
      );
    }
  }
}

/** Extrae un mensaje legible de un error desconocido. */
function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Versión de texto plano del correo (clientes sin soporte HTML). */
function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|tr|table|div|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&Oacute;/g, 'Ó')
    .replace(/&oacute;/g, 'ó')
    .replace(/&ntilde;/g, 'ñ')
    .replace(/&Ntilde;/g, 'Ñ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&middot;/g, '·')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
