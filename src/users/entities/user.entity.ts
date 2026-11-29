import { Column, CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { Project } from '../../projects/entities/project.entity';
import { Task } from '../../tasks/entities/task.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 150 })
  email: string;

  /** Hash bcrypt. `select: false` evita que se devuelva en consultas normales. */
  @Column({ select: false })
  password: string;

  @Column({ type: 'enum', enum: Role, default: Role.DESARROLLADOR })
  role: Role;

  @CreateDateColumn()
  createdAt: Date;

  /** Proyectos creados por este usuario. */
  @OneToMany(() => Project, (project) => project.createdBy)
  projects: Project[];

  /** Tareas asignadas a este usuario. */
  @OneToMany(() => Task, (task) => task.assignedTo)
  assignedTasks: Task[];
}
