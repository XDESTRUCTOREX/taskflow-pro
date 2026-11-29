import { SetMetadata } from '@nestjs/common';
import { Role } from '../enums/role.enum';

export const ROLES_KEY = 'roles';

/**
 * Restringe un endpoint a los roles indicados.
 * Debe usarse junto con JwtAuthGuard y RolesGuard.
 * @example @Roles(Role.ADMIN, Role.GERENTE)
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
