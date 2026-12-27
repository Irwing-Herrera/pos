import type { CredencialHasher } from '../application/puertos';
import { hashPin, verificarPin } from '../pin-hash';

/** Adaptador: implementa el puerto CredencialHasher con scrypt (node:crypto). */
export const scryptHasher: CredencialHasher = {
  hash: (credencial) => hashPin(credencial),
  verificar: (credencial, hash) => verificarPin(credencial, hash),
};
