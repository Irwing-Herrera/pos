import type { UsuarioSesion } from '../../../../shared/types/pos-api';

/** Sesión activa del proceso principal. Las reglas de permisos la consultan; la interfaz no decide nada. */
export interface SesionStore {
  actual(): UsuarioSesion | null;
  iniciar(usuario: UsuarioSesion): void;
  cerrar(): void;
}
