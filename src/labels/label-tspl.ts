import { LABEL_GAP_MM, LABEL_HEIGHT_MM, LABEL_WIDTH_MM, LabelBitmap } from './label-bitmap';

/**
 * Comandos TSPL de una etiqueta con `copies` copias.
 * Todo va en un solo BITMAP (BARCODE y BAR fallan en este firmware). Polaridad: 0 = negro.
 */
export function buildTsplLabel(bitmap: LabelBitmap, copies: number): Buffer {
  const { width, widthBytes, height, pixels } = bitmap;

  const data = Buffer.alloc(widthBytes * height);
  for (let r = 0; r < height; r++) {
    for (let b = 0; b < widthBytes; b++) {
      let v = 0;
      for (let k = 0; k < 8; k++) v = (v << 1) | pixels[r * width + b * 8 + k];
      data[r * widthBytes + b] = ~v & 0xff;
    }
  }

  return Buffer.concat([
    Buffer.from(
      `SIZE ${LABEL_WIDTH_MM} mm,${LABEL_HEIGHT_MM} mm\r\nGAP ${LABEL_GAP_MM} mm,0 mm\r\nCLS\r\n`,
      'ascii',
    ),
    Buffer.from(`BITMAP ${bitmap.x},${bitmap.y},${widthBytes},${height},0,`, 'ascii'),
    data,
    Buffer.from(`\r\nPRINT 1,${copies}\r\n`, 'ascii'),
  ]);
}