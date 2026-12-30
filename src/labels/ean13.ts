// ---------- Codificación EAN-13 ----------
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

function checkDigit(c12: string): number {
  let s = 0;
  for (let i = 0; i < 12; i++) s += Number(c12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (s % 10)) % 10;
}

/** Devuelve los 95 módulos (0/1) de un EAN-13. Lanza error si el código no es válido. */
export function ean13Modules(code: string): string {
  if (!/^\d{13}$/.test(code)) {
    throw new Error(`El código de barras debe tener 13 dígitos: "${code}"`);
  }
  if (checkDigit(code.slice(0, 12)) !== Number(code[12])) {
    throw new Error(`Dígito verificador inválido en el código: "${code}"`);
  }
  const parity = PARITY[Number(code[0])];
  let m = '101';
  for (let i = 0; i < 6; i++) {
    const d = Number(code[i + 1]);
    m += parity[i] === 'L' ? L[d] : G[d];
  }
  m += '01010';
  for (let i = 0; i < 6; i++) m += R[Number(code[i + 7])];
  m += '101';
  return m;
}