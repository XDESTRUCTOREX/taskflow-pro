import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Validación global de DTOs (class-validator + class-transformer).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // elimina propiedades no declaradas en el DTO
      forbidNonWhitelisted: true, // responde 400 si llegan propiedades extra
      transform: true, // convierte tipos automáticamente
    }),
  );

  // Documentación Swagger con soporte para token JWT.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('TaskFlow Pro API')
    .setDescription('API REST para la gestión de proyectos y tareas, con autenticación JWT y control de acceso por roles.')
    .setVersion('1.0')
    // Nombre por defecto ('bearer'), el mismo que usa @ApiBearerAuth() en los controladores.
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      description: 'Pega aquí el access_token obtenido en /auth/login',
    })
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = Number(app.get(ConfigService).get('PORT', 3000));
  await app.listen(port);
  console.log(`TaskFlow Pro corriendo en http://localhost:${port}`);
  console.log(`Swagger disponible en http://localhost:${port}/api/docs`);
}
bootstrap();
