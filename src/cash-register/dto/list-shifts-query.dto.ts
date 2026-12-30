import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import * as cashShiftEntity from '../entities/cash-shift.entity';

export class ListShiftsQueryDto {
  @IsOptional()
  @IsIn(['open', 'closed'])
  status?: cashShiftEntity.CashShiftStatus;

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
  limit?: number = 20;
}