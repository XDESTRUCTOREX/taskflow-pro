import { Global, Module } from '@nestjs/common';
import { MailerService } from './mailer.service';

/**
 * Módulo global de correo (RF-02).
 *
 * Se registra como @Global() para que MailerService esté disponible
 * en TasksModule (y cualquier otro módulo) sin reimportarlo.
 */
@Global()
@Module({
  providers: [MailerService],
  exports: [MailerService],
})
export class MailerModule {}
