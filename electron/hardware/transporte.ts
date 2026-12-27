import { writeFile } from 'node:fs/promises';
import { createConnection } from 'node:net';
import type { ConfiguracionImpresora } from '../../shared/types/pos-api';
import { parsearDestinoRed } from '../../shared/reglas/impresora';

/** Tiempo máximo para conectar y enviar un trabajo a la impresora. */
const TIEMPO_LIMITE_MS = 4000;

/**
 * Envía bytes ESC/POS a la impresora: por red (puerto 9100) o escribiendo a un dispositivo o
 * impresora compartida. Lanza un Error si no se pudo entregar el trabajo.
 */
export async function enviarAImpresora(
  configuracion: ConfiguracionImpresora,
  bytes: Buffer,
): Promise<void> {
  if (configuracion.tipo === 'red') {
    const destino = parsearDestinoRed(configuracion.destino);
    if (!destino) throw new Error('El destino de red no es válido.');
    return enviarPorRed(destino.host, destino.puerto, bytes);
  }
  if (configuracion.tipo === 'archivo') {
    await writeFile(configuracion.destino, bytes);
    return;
  }
  throw new Error('No hay impresora configurada.');
}

function enviarPorRed(host: string, puerto: number, bytes: Buffer): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const socket = createConnection({ host, port: puerto });
    socket.setTimeout(TIEMPO_LIMITE_MS);
    socket.once('timeout', () => {
      socket.destroy();
      rechazar(new Error('La impresora no respondió a tiempo.'));
    });
    socket.once('error', (error) => rechazar(error));
    socket.once('connect', () => {
      socket.end(bytes, () => resolver());
    });
  });
}
