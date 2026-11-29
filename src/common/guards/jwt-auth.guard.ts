import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Exige un token JWT válido (header `Authorization: Bearer <token>`). */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
