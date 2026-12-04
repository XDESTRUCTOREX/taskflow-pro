import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';
import { Project } from '../projects/entities/project.entity';
import { User } from '../users/entities/user.entity';
import { CreateTaskDto } from './dto/create-task.dto';
import { Task } from './entities/task.entity';
import { TaskStatus } from '../common/enums/task-status.enum';
import { MailerService } from '../mailer/mailer.service';
import { TasksGateway } from './tasks.gateway';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasksRepo: Repository<Task>,
    @InjectRepository(Project) private readonly projectsRepo: Repository<Project>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    private readonly tasksGateway: TasksGateway,
    private readonly mailerService: MailerService,
  ) {}

  /** Crea una tarea (solo GERENTE, validado en el controlador). */
  async create(dto: CreateTaskDto, assignedBy: AuthenticatedUser): Promise<Task> {
    await this.assertProjectExists(dto.projectId);
    if (dto.assignedToId !== undefined) await this.assertIsDeveloper(dto.assignedToId);

    const task = this.tasksRepo.create({
      title: dto.title,
      description: dto.description ?? null,
      projectId: dto.projectId,
      assignedToId: dto.assignedToId ?? null,
      status: TaskStatus.PENDIENTE,
    });
    const savedTask = await this.tasksRepo.save(task);
    if (savedTask.assignedToId !== null) {
      this.tasksGateway.emitTaskAssigned(savedTask.assignedToId, savedTask);
      await this.notifyAssignmentByEmail(savedTask, assignedBy);
    }
    return savedTask;
  }

  async findByProject(projectId: number): Promise<Task[]> {
    await this.assertProjectExists(projectId);
    return this.tasksRepo.find({
      where: { projectId },
      relations: { assignedTo: true },
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number): Promise<Task> {
    const task = await this.tasksRepo.findOne({ where: { id } });
    if (!task) throw new NotFoundException(`Tarea ${id} no encontrada`);
    return task;
  }

  /** Asigna (o reasigna) la tarea a un DESARROLLADOR (solo GERENTE, validado en el controlador). */
  async assign(id: number, assignedToId: number, assignedBy: AuthenticatedUser): Promise<Task> {
    const task = await this.findOne(id);
    await this.assertIsDeveloper(assignedToId);
    task.assignedToId = assignedToId;
    const savedTask = await this.tasksRepo.save(task);
    this.tasksGateway.emitTaskAssigned(assignedToId, savedTask);
    await this.notifyAssignmentByEmail(savedTask, assignedBy);
    return savedTask;
  }

  /**
   * Regla de negocio: SOLO el usuario asignado a la tarea puede cambiar su estado.
   * Ningún otro rol (ni siquiera ADMIN) tiene excepción.
   */
  async updateStatus(id: number, status: TaskStatus, user: AuthenticatedUser): Promise<Task> {
    const task = await this.findOne(id);

    if (task.assignedToId === null || task.assignedToId !== user.id) {
      throw new ForbiddenException('Solo el usuario asignado a la tarea puede actualizar su estado');
    }

    const statusChanged = task.status !== status;
    task.status = status;
    const savedTask = await this.tasksRepo.save(task);
    if (statusChanged) {
      this.tasksGateway.emitTaskStatusUpdated(user.id, savedTask);
    }
    return savedTask;
  }

  /** La autorización (solo ADMIN) se aplica en el controlador. */
  async remove(id: number): Promise<{ message: string }> {
    const task = await this.findOne(id);
    await this.tasksRepo.remove(task);
    return { message: `Tarea ${id} eliminada correctamente` };
  }

  // ---------- helpers ----------

  /**
   * Envía el correo de asignación (RF-02) al DESARROLLADOR de la tarea.
   * Se llama después de guardar: un fallo del SMTP no debe revertir la asignación
   * (MailerService captura el error y solo lo registra en el log).
   */
  private async notifyAssignmentByEmail(task: Task, assignedBy: AuthenticatedUser): Promise<void> {
    const [developer, project] = await Promise.all([
      this.usersRepo.findOne({ where: { id: task.assignedToId! } }),
      this.projectsRepo.findOne({ where: { id: task.projectId } }),
    ]);
    if (!developer || !project) return; // no debería ocurrir: ambos ya se validaron

    await this.mailerService.sendTaskAssignment({
      to: developer.email,
      task: {
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
      },
      projectName: project.name,
      assignedBy: { email: assignedBy.email },
    });
  }

  private async assertProjectExists(projectId: number) {
    if (!(await this.projectsRepo.exist({ where: { id: projectId } }))) {
      throw new NotFoundException(`Proyecto ${projectId} no encontrado`);
    }
  }

  private async assertIsDeveloper(userId: number) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException(`Usuario ${userId} no encontrado`);
    if (user.role !== Role.DESARROLLADOR) {
      throw new BadRequestException('Las tareas solo pueden asignarse a usuarios con rol DESARROLLADOR');
    }
  }
}