import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'Rediseño del portal web', maxLength: 150 })
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Migración del portal a una arquitectura moderna' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-11-01', description: 'Formato YYYY-MM-DD' })
  @IsDateString({ strict: true }, { message: 'startDate debe tener formato YYYY-MM-DD' })
  startDate: string;

  @ApiPropertyOptional({ example: '2027-03-31', description: 'Formato YYYY-MM-DD' })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'endDate debe tener formato YYYY-MM-DD' })
  endDate?: string;
}
