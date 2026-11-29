import { Role } from '../enums/role.enum';

/** Contenido firmado dentro del token JWT. */
export interface JwtPayload {
  sub: number; // id del usuario
  email: string;
  role: Role;
}

/** Usuario que queda disponible en `req.user` tras validar el token. */
export interface AuthenticatedUser {
  id: number;
  email: string;
  role: Role;
}
