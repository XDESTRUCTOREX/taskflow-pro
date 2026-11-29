import { PartialType } from '@nestjs/swagger';
import { CreateProjectDto } from './create-project.dto';

/** Todos los campos de creación, pero opcionales. */
export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
