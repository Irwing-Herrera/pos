import { Service, computed, inject, signal } from '@angular/core';
import type {
  IniciarSesionInput,
  Resultado,
  Turno,
  UsuarioResumen,
  UsuarioSesion,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/**
 * Estado de sesión y turno en la interfaz. La fuente de verdad es el proceso principal:
 * aquí solo se refleja lo que Electron confirma.
 */
@Service()
export class SessionService {
  private readonly pos = inject(PosApiService);

  private readonly usuarioActual = signal<UsuarioSesion | null>(null);
  private readonly turnoEnCurso = signal<Turno | null>(null);

  readonly usuario = this.usuarioActual.asReadonly();
  readonly turno = this.turnoEnCurso.asReadonly();
  readonly turnoAbierto = computed(() => this.turnoEnCurso() !== null);

  /** Recupera la sesión y el turno que el proceso principal conserva mientras la app está abierta. */
  async restaurar(): Promise<void> {
    const resultado = await this.pos.api.sesion.actual();
    this.usuarioActual.set(resultado.ok ? resultado.data : null);
    if (resultado.ok && resultado.data) await this.refrescarTurno();
  }

  usuariosActivos(): Promise<Resultado<readonly UsuarioResumen[]>> {
    return this.pos.api.sesion.usuariosActivos();
  }

  async iniciar(entrada: IniciarSesionInput): Promise<Resultado<UsuarioSesion>> {
    const resultado = await this.pos.api.sesion.iniciar(entrada);
    if (resultado.ok) {
      this.establecer(resultado.data);
      await this.refrescarTurno();
    }
    return resultado;
  }

  /** Usado cuando Electron ya abrió la sesión (por ejemplo, al terminar la configuración inicial). */
  establecer(usuario: UsuarioSesion): void {
    this.usuarioActual.set(usuario);
  }

  /** Vuelve a leer el turno abierto desde Electron. Se llama después de abrir, movimientos o cortes. */
  async refrescarTurno(): Promise<void> {
    const resultado = await this.pos.api.caja.turnoActual();
    this.turnoEnCurso.set(resultado.ok ? resultado.data : null);
  }

  async cerrarSesion(): Promise<void> {
    await this.pos.api.sesion.cerrar();
    this.usuarioActual.set(null);
    this.turnoEnCurso.set(null);
  }
}
