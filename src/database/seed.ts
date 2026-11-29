/**
 * Crea el primer usuario ADMIN usando SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD del .env.
 * Uso: npm run seed
 */
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from '../app.module';
import { UsersService } from '../users/users.service';

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const config = app.get(ConfigService);

  const email = config.get<string>('SEED_ADMIN_EMAIL');
  const password = config.get<string>('SEED_ADMIN_PASSWORD');
  if (!email || !password) {
    console.error('Define SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD en el .env');
    await app.close();
    process.exit(1);
  }

  const { created } = await app.get(UsersService).ensureAdmin(email, password);
  console.log(created ? `ADMIN creado: ${email}` : `El ADMIN ${email} ya existe, no se hicieron cambios`);
  await app.close();
}

seed().catch((err) => {
  console.error('Error ejecutando el seed:', err);
  process.exit(1);
});
