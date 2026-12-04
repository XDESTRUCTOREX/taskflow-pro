import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // RNF-02 — CORS: solo los orígenes de CORS_ORIGINS pueden consumir la API,
  // y únicamente con los métodos HTTP declarados en CORS_METHODS.
  const corsOrigins = (config.get<string>('CORS_ORIGINS') ?? 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const corsMethods = (config.get<string>('CORS_METHODS') ?? 'GET,POST,PATCH,DELETE')
    .split(',')
    .map((method) => method.trim().toUpperCase())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: corsMethods,
    // El frontend envía el JWT en el header Authorization.
    allowedHeaders: ['Content-Type', 'Authorization'],
    // Expone el header para que el frontend pueda leerlo si lo necesita.
    exposedHeaders: ['Content-Disposition'],
    // Sin cookies/sesiones: la autenticación es por Bearer token.
    credentials: false,
    // Respuestas preflight cacheadas 10 minutos para reducir opciones OPTIONS.
    maxAge: 600,
  });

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

  const port = Number(config.get('PORT', 3000));
  await app.listen(port);
  console.log(`TaskFlow Pro corriendo en http://localhost:${port}`);
  console.log(`CORS activo. Orígenes permitidos: ${corsOrigins.join(', ')}`);
  console.log(`Métodos HTTP permitidos: ${corsMethods.join(', ')}`);
  console.log(`Swagger disponible en http://localhost:${port}/api/docs`);
}
bootstrap();