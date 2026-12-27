/** Contrato de impresora térmica. La implementación real llegará con el hardware. */
export interface Impresora {
  imprimirTicket(texto: string): Promise<void>;
}
