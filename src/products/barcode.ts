// EAN-13 de uso interno de la tienda: prefijo 2 + contador (11 dígitos) + verificador.
// Ejemplo: contador 24 -> 2000000000244
export const BARCODE_PATTERN = '^2[0-9]{12}$';

export function eanCheckDigit(body12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(body12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

export function barcodeFromNumber(n: number): string {
  const body = `2${String(n).padStart(11, '0')}`;
  return body + String(eanCheckDigit(body));
}