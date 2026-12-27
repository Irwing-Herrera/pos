import { Service, computed, inject, signal } from '@angular/core';
import type {
  IniciarSesionInput,
  Resultado,
  UsuarioResumen,
  UsuarioSesion,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

interface TurnoActivo {
  readonly id: number;
}

/**
 * Estado de sesión y turno en la interfaz. La fuente de verdad de la sesión es el proceso principal:
 * aquí solo se refleja lo que Electron confirma.
 */
@Service()
export class SessionService {
  private readonly pos = inject(PosApiService);

  private readonly usuarioActual = signal<UsuarioSesion | null>(null);
  private readonly turnoActual = signal<TurnoActivo | null>(null);

  readonly usuario = this.usuarioActual.asReadonly();
  readonly turnoAbierto = computed(() => this.turnoActual() !== null);

  /** Recupera la sesión que el proceso principal conserva mientras la app está abierta. */
  async restaurar(): Promise<void> {
    const resultado = await this.pos.api.sesion.actual();
    this.usuarioActual.set(resultado.ok ? resultado.data : null);
  }

  usuariosActivos(): Promise<Resultado<readonly UsuarioResumen[]>> {
    return this.pos.api.sesion.usuariosActivos();
  }

  async iniciar(entrada: IniciarSesionInput): Promise<Resultado<UsuarioSesion>> {
    const resultado = await this.pos.api.sesion.iniciar(entrada);
    if (resultado.ok) this.establecer(resultado.data);
    return resultado;
  }

  /** Usado cuando Electron ya abrió la sesión (por ejemplo, al terminar la configuración inicial). */
  establecer(usuario: UsuarioSesion): void {
    this.usuarioActual.set(usuario);
  }

  async cerrarSesion(): Promise<void> {
    await this.pos.api.sesion.cerrar();
    this.usuarioActual.set(null);
    this.turnoActual.set(null);
  }

  abrirTurno(id: number): void {
    this.turnoActual.set({ id });
  }

  cerrarTurno(): void {
    this.turnoActual.set(null);
  }
}
