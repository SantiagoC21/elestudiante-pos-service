import { Module } from '@nestjs/common';
import { PrintingModule } from '../printing/printing.module';
import { LabelsController } from './labels.controller';
import { LabelsService } from './labels.service';
import { LabelsPrintService } from './labels-print.service';

@Module({
  imports: [PrintingModule],
  controllers: [LabelsController],
  providers: [LabelsService, LabelsPrintService],
  exports: [LabelsPrintService],
})
export class LabelsModule {} 