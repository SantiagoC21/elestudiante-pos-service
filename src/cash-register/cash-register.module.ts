import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CashRegisterController } from './cash-register.controller';
import { CashRegisterService } from './cash-register.service';
import { CashMovement } from './entities/cash-movement.entity';
import { CashShift } from './entities/cash-shift.entity';

@Module({
  imports: [TypeOrmModule.forFeature([CashShift, CashMovement])],
  controllers: [CashRegisterController],
  providers: [CashRegisterService],
})
export class CashRegisterModule {}