import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive } from 'class-validator';

export class AssignTaskDto {
  @ApiProperty({ example: 3, description: 'ID del usuario DESARROLLADOR al que se asigna' })
  @IsInt()
  @IsPositive()
  assignedToId: number;
}
