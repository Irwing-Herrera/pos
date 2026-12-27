import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { pinValido, usuarioValido } from '../../../../shared/reglas/credenciales';

/** Errores con mensaje para mostrar junto al campo. */
export interface ErrorCampo {
  readonly mensaje: string;
}

const texto = (control: AbstractControl): string => String(control.value ?? '').trim();

export function campoTexto(etiqueta: string, maximo: number): ValidatorFn {
  return (control) => {
    const valor = texto(control);
    if (!valor) return { mensaje: `Escribe ${etiqueta}.` } satisfies ErrorCampo;
    if (valor.length > maximo) return { mensaje: `Usa máximo ${maximo} caracteres.` } satisfies ErrorCampo;
    return null;
  };
}

export const validarUsuario: ValidatorFn = (control) =>
  usuarioValido(texto(control))
    ? null
    : ({ mensaje: 'Usa de 3 a 30 letras minúsculas, números, punto, guion o guion bajo.' } satisfies ErrorCampo);

export const validarPin: ValidatorFn = (control) =>
  pinValido(String(control.value ?? '')) ? null : ({ mensaje: 'El PIN debe tener 6 dígitos.' } satisfies ErrorCampo);

/** Validador de grupo: el PIN y su repetición deben coincidir. */
export const pinesCoinciden: ValidatorFn = (grupo): ValidationErrors | null => {
  const pin = grupo.get('pin')?.value;
  const repetido = grupo.get('repetirPin')?.value;
  if (!repetido) return null;
  return pin === repetido ? null : { pinesDistintos: true };
};
