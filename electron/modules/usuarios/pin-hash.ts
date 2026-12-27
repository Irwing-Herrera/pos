import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const LONGITUD_CLAVE = 64;
const LONGITUD_SAL = 16;

/** Devuelve `scrypt$<sal>$<hash>` en base64. Nunca se guarda el PIN en claro. */
export async function hashPin(pin: string): Promise<string> {
  const sal = randomBytes(LONGITUD_SAL);
  const clave = await derivar(pin, sal, LONGITUD_CLAVE);
  return `scrypt$${sal.toString('base64')}$${clave.toString('base64')}`;
}

export async function verificarPin(pin: string, almacenado: string): Promise<boolean> {
  const [algoritmo, saltB64, hashB64] = almacenado.split('$');
  if (algoritmo !== 'scrypt' || !saltB64 || !hashB64) return false;

  const esperado = Buffer.from(hashB64, 'base64');
  const obtenido = await derivar(pin, Buffer.from(saltB64, 'base64'), esperado.length);
  return timingSafeEqual(esperado, obtenido);
}

function derivar(pin: string, sal: Buffer, longitud: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(pin, sal, longitud, (error, clave) => (error ? reject(error) : resolve(clave)));
  });
}
