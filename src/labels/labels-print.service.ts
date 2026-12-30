import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrintingService } from '../printing/printing.service';
import { bitmapToSvg, renderLabelBitmap } from './label-bitmap';
import { buildTsplLabel } from './label-tspl';
import { LabelsService } from './labels.service';

@Injectable()
export class LabelsPrintService {
  private readonly logger = new Logger(LabelsPrintService.name);

  constructor(
    private readonly labelsService: LabelsService,
    private readonly printing: PrintingService,
    private readonly config: ConfigService,
  ) {}

  /** SVG de la etiqueta tal como se imprime (para la vista previa). */
  previewSvg(code: string): string {
    return bitmapToSvg(renderLabelBitmap(code));
  }

  /** Imprime `copies` etiquetas de la variante, como comandos TSPL directos a la cola LABEL. */
  async printVariant(variantId: number, copies = 1): Promise<{ printed: number; sku: string }> {
    if (!Number.isInteger(copies) || copies < 1 || copies > 200) {
      throw new BadRequestException('copies debe ser un entero entre 1 y 200');
    }
    const printer = this.config.get<string>('PRINTER_NAME');
    if (!printer) {
      throw new BadRequestException('Falta PRINTER_NAME en el .env');
    }

    const [variant] = await this.labelsService.findVariants([variantId]);
    if (!variant) {
      throw new NotFoundException(`No existe la variante ${variantId} (o no tiene código de barras)`);
    }

    let data: Buffer;
    try {
      data = buildTsplLabel(renderLabelBitmap(variant.barCode), copies);
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }

    await this.printing.printRaw(data, printer);
    this.logger.log(`Enviadas ${copies} etiqueta(s) de ${variant.sku} a "${printer}" (${data.length} bytes)`);
    return { printed: copies, sku: variant.sku };
  }
}