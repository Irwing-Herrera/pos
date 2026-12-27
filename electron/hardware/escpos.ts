/** Comandos ESC/POS de las térmicas (EQU-02 y EQU-03). */
const ESC = 0x1b;
const GS = 0x1d;

/** Pulso al cajón: ESC p 0 t1 t2. Conectado por RJ11 a la impresora. */
export const COMANDO_ABRIR_CAJON = Buffer.from([ESC, 0x70, 0x00, 25, 250]);
export const COMANDO_INICIAR = Buffer.from([ESC, 0x40]);
export const COMANDO_CORTAR = Buffer.from([GS, 0x56, 0x42, 0x00]);

/** Arma un trabajo de impresión: cajón opcional, líneas ASCII, avance y corte. */
export function construirTrabajo(
  lineas: readonly string[],
  opciones: { readonly abrirCajon: boolean; readonly cortar: boolean },
): Buffer {
  const partes: Buffer[] = [COMANDO_INICIAR];
  if (opciones.abrirCajon) partes.push(COMANDO_ABRIR_CAJON);
  partes.push(Buffer.from(lineas.map((linea) => `${linea}\n`).join(''), 'ascii'));
  partes.push(Buffer.from('\n\n\n'));
  if (opciones.cortar) partes.push(COMANDO_CORTAR);
  return Buffer.concat(partes);
}
