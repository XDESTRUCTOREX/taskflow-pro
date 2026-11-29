import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

export class CreateTaskDto {
  @ApiProperty({ example: 'Diseñar el esquema de base de datos', maxLength: 150 })
  @IsString()
  @IsNotEmpty({ message: 'El título es obligatorio' })
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional({ example: 'Incluir diagrama ER y script SQL' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 1, description: 'ID del proyecto al que pertenece' })
  @IsInt()
  @IsPositive()
  projectId: number;

  @ApiPropertyOptional({ example: 3, description: 'ID del DESARROLLADOR asignado (opcional)' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  assignedToId?: number;
}
