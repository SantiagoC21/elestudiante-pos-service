import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { PrintLabelDto } from './dto/print-label.dto';
import { LabelsPrintService } from './labels-print.service';
import { LabelsService } from './labels.service';

@Controller('labels')
export class LabelsController {
  constructor(
    private readonly labelsService: LabelsService,
    private readonly labelsPrint: LabelsPrintService,
  ) {}

  // GET /labels/variants            -> todas las variantes con código de barras
  // GET /labels/variants?ids=2,5,9  -> solo esas
  @Get('variants')
  findVariants(@Query('ids') ids?: string) {
    let parsed: number[] | undefined;
    if (ids) {
      parsed = ids.split(',').map((x) => Number(x.trim()));
      if (parsed.some((n) => !Number.isInteger(n) || n <= 0)) {
        throw new BadRequestException(
          'ids debe ser una lista de enteros positivos separados por coma',
        );
      }
    }
    return this.labelsService.findVariants(parsed);
  }

  // GET /labels/barcode/2000000000244 -> { barCode, svg } con la misma imagen que se imprime
  @Get('barcode/:code')
  barcode(@Param('code') code: string) {
    try {
      return { barCode: code, svg: this.labelsPrint.previewSvg(code) };
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  // POST /labels/variants/24/print  { "copies": 2 } -> manda las etiquetas a la impresora
  @Post('variants/:id/print')
  @HttpCode(200)
  @Roles('admin')
  printLabel(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: PrintLabelDto,
  ) {
    return this.labelsPrint.printVariant(id, dto?.copies ?? 1);
  }
}