import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { Project } from './entities/project.entity';

@Injectable()
export class ProjectsService {
  constructor(@InjectRepository(Project) private readonly projectsRepo: Repository<Project>) {}

  create(dto: CreateProjectDto, user: AuthenticatedUser): Promise<Project> {
    this.assertValidDates(dto.startDate, dto.endDate);
    const project = this.projectsRepo.create({
      name: dto.name,
      description: dto.description ?? null,
      startDate: dto.startDate,
      endDate: dto.endDate ?? null,
      createdById: user.id,
    });
    return this.projectsRepo.save(project);
  }

  findAll(): Promise<Project[]> {
    return this.projectsRepo.find({ order: { id: 'DESC' } });
  }

  async findOne(id: number): Promise<Project> {
    const project = await this.projectsRepo.findOne({ where: { id } });
    if (!project) throw new NotFoundException(`Proyecto ${id} no encontrado`);
    return project;
  }

  async update(id: number, dto: UpdateProjectDto, user: AuthenticatedUser): Promise<Project> {
    const project = await this.findOne(id);

    if (user.role !== Role.ADMIN && project.createdById !== user.id) {
      throw new ForbiddenException('Solo el creador del proyecto o un ADMIN pueden modificarlo');
    }

    this.assertValidDates(dto.startDate ?? project.startDate, dto.endDate ?? project.endDate ?? undefined);

    if (dto.name !== undefined) project.name = dto.name;
    if (dto.description !== undefined) project.description = dto.description;
    if (dto.startDate !== undefined) project.startDate = dto.startDate;
    if (dto.endDate !== undefined) project.endDate = dto.endDate;

    return this.projectsRepo.save(project);
  }

  /** La autorización (solo ADMIN) se aplica en el controlador. */
  async remove(id: number): Promise<{ message: string }> {
    const project = await this.findOne(id);
    await this.projectsRepo.remove(project); // las tareas se eliminan por ON DELETE CASCADE
    return { message: `Proyecto ${id} eliminado correctamente` };
  }

  private assertValidDates(startDate: string, endDate?: string) {
    if (endDate && endDate < startDate) {
      throw new BadRequestException('endDate no puede ser anterior a startDate');
    }
  }
}
