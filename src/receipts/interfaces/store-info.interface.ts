// Datos del negocio que van en el encabezado y el pie del ticket.
export interface StoreInfo {
  name: string;
  ruc: string;
  address: string | null;
  phone: string | null;
  footer: string;
}