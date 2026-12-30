import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import * as loginEventEntity from '../entities/login-event.entity';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class LoginHistoryQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @IsOptional()
  @IsIn(['login', 'login_failed', 'logout'])
  event?: loginEventEntity.LoginEventType;

  // Formato AAAA-MM-DD, interpretado en hora de Lima. Ambas fechas son inclusivas.
  @IsOptional()
  @Matches(DATE_ONLY, { message: 'from debe tener formato AAAA-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE_ONLY, { message: 'to debe tener formato AAAA-MM-DD' })
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 50;
}