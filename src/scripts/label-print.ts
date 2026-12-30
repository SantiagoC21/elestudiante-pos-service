import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { LabelsPrintService } from '../labels/labels-print.service';

async function main() {
  const variantId = Number(process.argv[2]);
  const copies = process.argv[3] ? Number(process.argv[3]) : 1;

  if (!Number.isInteger(variantId) || variantId < 1) {
    console.error('Uso: npm run label:print -- <variantId> [copias]');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const result = await app.get(LabelsPrintService).printVariant(variantId, copies);
    console.log(`OK: ${result.printed} etiqueta(s) enviadas (${result.sku})`);
  } catch (err) {
    console.error('ERROR:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main();