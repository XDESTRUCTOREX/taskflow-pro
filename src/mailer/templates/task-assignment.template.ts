import { TaskAssignmentMailData } from '../interfaces/task-assignment-mail.interface';

/**
 * Plantilla HTML del correo de asignación de tarea (RF-02).
 *
 * Diseño moderno y sobrio: fondo gris claro, tarjeta blanca centrada de 600px,
 * cabecera con acento de color y datos de la tarea en una tabla de dos columnas.
 * Usa tablas anidadas y estilos inline (los clientes de correo no cargan CSS externo
 * ni soportan bien flexbox/grid). El texto visible está en español.
 *
 * Restricción del proyecto: este correo SOLO notifica asignaciones de tareas;
 * no se usa para recuperar contraseñas ni para enviar códigos OTP.
 */
export function taskAssignmentTemplate(data: TaskAssignmentMailData): string {
  const { task, projectName, assignedBy } = data;
  const statusLabels: Record<string, string> = {
    pendiente: 'Pendiente',
    en_progreso: 'En progreso',
    completada: 'Completada',
  };
  const statusLabel = statusLabels[task.status] ?? task.status;
  const description = task.description?.trim()
    ? escapeHtml(task.description)
    : 'Sin descripción registrada.';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Se te asignó una tarea en TaskFlow Pro</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f3f8;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f1f3f8;">
    <tr>
      <td align="center" style="padding: 32px 16px;">

        <!-- Tarjeta principal -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="max-width: 600px; background-color: #ffffff; border-radius: 14px; overflow: hidden;
                      box-shadow: 0 2px 10px rgba(23, 37, 84, 0.07); font-family: 'Segoe UI', Helvetica, Arial, sans-serif;">

          <!-- Cabecera -->
          <tr>
            <td style="background-color: #1e2a4a; padding: 28px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="header-brand" style="color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">
                    TaskFlow Pro
                  </td>
                  <td align="right" class="header-tag" style="color: #9fb0d8; font-size: 12px; font-weight: 600;">
                    NOTIFICACI&Oacute;N DE TAREA
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Cuerpo -->
          <tr>
            <td class="card-padding" style="padding: 36px 40px 8px 40px;">
              <p style="margin: 0 0 6px 0; color: #1e2a4a; font-size: 22px; font-weight: 700;">
                Se te asign&oacute; una nueva tarea
              </p>
              <p style="margin: 0; color: #64748b; font-size: 14px; line-height: 22px;">
                Hola, se te ha asignado una tarea dentro del proyecto
                <strong style="color: #1e2a4a;">${escapeHtml(projectName)}</strong>.
                Revisa los detalles y empieza a trabajar en ella cuando puedas.
              </p>
            </td>
          </tr>

          <!-- Detalles de la tarea -->
          <tr>
            <td class="card-padding" style="padding: 24px 40px 8px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                     style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px;">
                <tr>
                  <td class="details-box" style="padding: 20px 24px;">
                    <p style="margin: 0 0 16px 0; color: #1e2a4a; font-size: 16px; font-weight: 700;">
                      ${escapeHtml(task.title)}
                    </p>
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 13px;">
                      <tr>
                        <td width="120" class="label-col" style="padding: 6px 0; color: #64748b;">Proyecto</td>
                        <td class="value-col" style="padding: 6px 0; color: #1e2a4a; font-weight: 600;">${escapeHtml(projectName)}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; color: #64748b;">Estado</td>
                        <td style="padding: 6px 0;">
                          <span style="display: inline-block; padding: 3px 12px; border-radius: 999px;
                                       background-color: #eef2ff; border: 1px solid #c7d2fe; color: #4338ca;
                                       font-size: 12px; font-weight: 600;">${statusLabel}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; color: #64748b; vertical-align: top;">Descripci&oacute;n</td>
                        <td style="padding: 6px 0; color: #334155; line-height: 20px;">${description}</td>
                      </tr>
                      <tr>
                        <td style="padding: 6px 0; color: #64748b;">Asignada por</td>
                        <td class="value-col" style="padding: 6px 0; color: #1e2a4a; font-weight: 600;">${escapeHtml(assignedBy.email)}</td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Botón -->
          <tr>
            <td align="center" class="card-padding" style="padding: 28px 40px 36px 40px;">
              <a href="${frontendUrl()}/tasks?task=${task.id}"
                 style="display: inline-block; padding: 12px 32px; background-color: #2563eb; border-radius: 8px;
                        color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none;">
                Ver tarea en TaskFlow Pro
              </a>
            </td>
          </tr>

          <!-- Pie -->
          <tr>
            <td class="card-padding" style="padding: 18px 40px; background-color: #f8fafc; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 18px;">
                Este es un mensaje autom&aacute;tico de TaskFlow Pro enviado al asignarte una tarea.
                No responde a este correo para recuperar contrase&ntilde;as ni contiene c&oacute;digos de verificaci&oacute;n.
                Si crees que lleg&oacute; por error, ign&oacute;ralo o consulta a tu gerente.
              </p>
            </td>
          </tr>
        </table>

        <p style="margin: 16px 0 0 0; color: #94a3b8; font-size: 11px;
                  font-family: 'Segoe UI', Helvetica, Arial, sans-serif;">
          &copy; 2026 TaskFlow Pro &middot; Gesti&oacute;n de proyectos y tareas
        </p>

        <!-- Ajuste para pantallas pequeñas: reduce los paddings laterales de la tarjeta. -->
        <style>
          @media only screen and (max-width: 480px) {
            .card-padding { padding-left: 24px !important; padding-right: 24px !important; }
            .details-box { padding: 14px 16px !important; }
            .label-col { width: 84px !important; }
            .value-col { word-break: break-word; }
            .header-brand { font-size: 17px !important; }
            .header-tag { font-size: 10px !important; }
          }
        </style>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** URL del frontend (para el botón "Ver tarea"), configurable por variables de entorno. */
function frontendUrl(): string {
  return process.env.FRONTEND_URL ?? 'http://localhost:5173';
}

/** Escapa los caracteres especiales para evitar HTML roto o inyección en el correo. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
