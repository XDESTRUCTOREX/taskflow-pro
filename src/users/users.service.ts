import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './entities/user.entity';

const SALT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly usersRepo: Repository<User>) {}

  /** Crea un usuario con la contraseña encriptada. No devuelve el hash. */
  async create(dto: CreateUserDto): Promise<User> {
    const email = dto.email.toLowerCase().trim();
    if (await this.usersRepo.exist({ where: { email } })) {
      throw new ConflictException('Ya existe un usuario con ese email');
    }

    const user = this.usersRepo.create({
      email,
      password: await bcrypt.hash(dto.password, SALT_ROUNDS),
      role: dto.role,
    });
    const saved = await this.usersRepo.save(user);

    const { password: _omit, ...safe } = saved;
    return safe as User;
  }

  findAll(): Promise<User[]> {
    return this.usersRepo.find({ order: { id: 'ASC' } });
  }

  async findById(id: number): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`Usuario ${id} no encontrado`);
    return user;
  }

  /** Búsqueda por email incluyendo el hash (solo para el login). */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email: email.toLowerCase().trim() })
      .getOne();
  }

  /** Crea el ADMIN inicial si aún no existe (usado por el seed). */
  async ensureAdmin(email: string, password: string): Promise<{ created: boolean }> {
    const exists = await this.usersRepo.exist({ where: { email: email.toLowerCase() } });
    if (exists) return { created: false };
    await this.create({ email, password, role: Role.ADMIN });
    return { created: true };
  }
}
