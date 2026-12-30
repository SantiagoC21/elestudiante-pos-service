import { ean13Modules } from './ean13';

// Etiqueta de 50 x 25 mm a 203 dpi (8 puntos/mm). Medidas ya probadas en la impresora.
export const LABEL_WIDTH_MM = 50;
export const LABEL_HEIGHT_MM = 25;
export const LABEL_GAP_MM = 2;

const MODULE = 3; // puntos por módulo (0.375 mm). No achicar.
const BITMAP_X = 32; // múltiplo de 8: el BITMAP debe empezar en un límite de byte
const BITMAP_Y = 30;
const BARCODE_X = 56; // también múltiplo de 8
const WIDTH_BYTES = 40;
const BAR_ROWS = 128;
const GUARD_ROWS = 136; // las barras de guarda son 8 puntos más largas
const DIGITS_TOP = 139;
const HEIGHT = 153;
const GLYPH_SCALE = 2; // fuente 5x7 ampliada x2 = 10x14 puntos
const GLYPH_W = 5 * GLYPH_SCALE;

const FONT: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

export interface LabelBitmap {
  /** Posición del bitmap dentro de la etiqueta, en puntos. */
  x: number;
  y: number;
  width: number; // en puntos (múltiplo de 8)
  widthBytes: number;
  height: number;
  /** Una celda por punto, fila por fila. 1 = negro. */
  pixels: Uint8Array;
}

/** Arma la imagen de la etiqueta: código EAN-13 con barras de guarda y dígitos debajo. */
export function renderLabelBitmap(code: string): LabelBitmap {
  const modules = ean13Modules(code); // valida el código
  const width = WIDTH_BYTES * 8;
  const pixels = new Uint8Array(width * HEIGHT);
  const set = (col: number, row: number) => {
    pixels[row * width + col] = 1;
  };

  // Barras
  for (let i = 0; i < modules.length; i++) {
    if (modules[i] !== '1') continue;
    const isGuard = i < 3 || (i >= 45 && i <= 49) || i >= 92;
    const rows = isGuard ? GUARD_ROWS : BAR_ROWS;
    for (let k = 0; k < MODULE; k++) {
      const col = BARCODE_X - BITMAP_X + i * MODULE + k;
      for (let r = 0; r < rows; r++) set(col, r);
    }
  }

  // Dígitos: el primero a la izquierda de las barras, luego 6 + 6 bajo cada mitad
  const centers = [
    BARCODE_X - 12,
    ...Array.from({ length: 6 }, (_, k) => BARCODE_X + 19.5 + 21 * k),
    ...Array.from({ length: 6 }, (_, k) => BARCODE_X + 160.5 + 21 * k),
  ];
  for (let d = 0; d < 13; d++) {
    const glyph = FONT[code[d]];
    const left = Math.round(centers[d] - GLYPH_W / 2) - BITMAP_X;
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] !== '1') continue;
        for (let sy = 0; sy < GLYPH_SCALE; sy++) {
          for (let sx = 0; sx < GLYPH_SCALE; sx++) {
            set(left + gx * GLYPH_SCALE + sx, DIGITS_TOP + gy * GLYPH_SCALE + sy);
          }
        }
      }
    }
  }

  return { x: BITMAP_X, y: BITMAP_Y, width, widthBytes: WIDTH_BYTES, height: HEIGHT, pixels };
}

/** La misma imagen como SVG, para la vista previa en pantalla. */
export function bitmapToSvg(b: LabelBitmap): string {
  const { width, height, pixels } = b;
  const sameRow = (a: number, c: number): boolean => {
    for (let x = 0; x < width; x++) {
      if (pixels[a * width + x] !== pixels[c * width + x]) return false;
    }
    return true;
  };

  let d = '';
  let r = 0;
  while (r < height) {
    let n = 1; // filas consecutivas idénticas se dibujan como un solo rectángulo
    while (r + n < height && sameRow(r, r + n)) n++;
    for (let c = 0; c < width; ) {
      if (pixels[r * width + c] === 1) {
        let e = c;
        while (e < width && pixels[r * width + e] === 1) e++;
        d += `M${c} ${r}h${e - c}v${n}h${c - e}z`;
        c = e;
      } else {
        c++;
      }
    }
    r += n;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges"><rect width="${width}" height="${height}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}