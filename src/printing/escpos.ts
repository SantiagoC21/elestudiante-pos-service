import { encode } from 'iconv-lite';

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export type Align = 'left' | 'center' | 'right';

// Caracteres que CP-850 no tiene: se cambian por parecidos para no imprimir "?"
const REPLACEMENTS: Array<[RegExp, string]> = [
  [/[\u2013\u2014]/g, '-'],
  [/[\u2018\u2019]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/\u2026/g, '...'],
  // eslint-disable-next-line no-control-regex
  [/[\u0000-\u001F\u007F]/g, ' '],
];

export function toPrinterText(text: string): string {
  return REPLACEMENTS.reduce((acc, [pattern, to]) => acc.replace(pattern, to), text);
}

/** Armador mínimo de comandos ESC/POS (modo texto, con la fuente interna de la impresora). */
export class EscPosBuilder {
  private readonly chunks: Buffer[] = [];

  constructor() {
    this.bytes(ESC, 0x40); // inicializar (deja el juego de caracteres por defecto: CP-850)
  }

  private bytes(...values: number[]): this {
    this.chunks.push(Buffer.from(values));
    return this;
  }

  align(align: Align): this {
    return this.bytes(ESC, 0x61, align === 'left' ? 0 : align === 'center' ? 1 : 2);
  }

  bold(on: boolean): this {
    return this.bytes(ESC, 0x45, on ? 1 : 0);
  }

  // Altura doble; el ancho no cambia, así siguen entrando las mismas columnas
  doubleHeight(on: boolean): this {
    return this.bytes(GS, 0x21, on ? 0x01 : 0x00);
  }

  text(value: string): this {
    this.chunks.push(encode(toPrinterText(value), 'cp850'));
    return this;
  }

  line(value = ''): this {
    return this.text(value).bytes(LF);
  }

  feed(lines: number): this {
    return this.bytes(ESC, 0x64, lines);
  }

  // Corte parcial (solo para impresoras con cortador)
  cut(): this {
    return this.bytes(GS, 0x56, 0x42, 0x00);
  }

  build(): Buffer {
    return Buffer.concat(this.chunks);
  }
}