import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TaskStatus } from '../../common/enums/task-status.enum';

export class UpdateTaskStatusDto {
  @ApiProperty({ enum: TaskStatus, example: TaskStatus.EN_PROGRESO })
  @IsEnum(TaskStatus, { message: 'El estado debe ser pendiente, en_progreso o completada' })
  status: TaskStatus;
}
