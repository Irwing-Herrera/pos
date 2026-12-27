/** Reglas del PIN y del usuario, compartidas por la interfaz (formularios) y por Electron (validación de entrada). */

export const LONGITUD_PIN = 6;

const PATRON_PIN = /^\d{6}$/;
const PATRON_USUARIO = /^[a-z0-9._-]{3,30}$/;

export function pinValido(pin: string): boolean {
  return PATRON_PIN.test(pin);
}

export function usuarioValido(usuario: string): boolean {
  return PATRON_USUARIO.test(usuario);
}
