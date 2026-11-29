import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Role } from '../common/enums/role.enum';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  /** Registro público: siempre crea usuarios con rol DESARROLLADOR. */
  async register(dto: RegisterDto) {
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      role: Role.DESARROLLADOR,
    });
    return { user, access_token: this.signToken(user.id, user.email, user.role) };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);
    // Mismo mensaje para email inexistente y contraseña errónea (no revela cuál falló).
    const valid = user && (await bcrypt.compare(dto.password, user.password));
    if (!user || !valid) throw new UnauthorizedException('Credenciales inválidas');

    return {
      access_token: this.signToken(user.id, user.email, user.role),
      user: { id: user.id, email: user.email, role: user.role },
    };
  }

  private signToken(id: number, email: string, role: Role): string {
    const payload: JwtPayload = { sub: id, email, role };
    return this.jwtService.sign(payload);
  }
}
