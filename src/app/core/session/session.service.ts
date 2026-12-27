import { Service, computed, signal } from '@angular/core';
import type { UsuarioSesion } from '../../../../shared/types/pos-api';

interface TurnoActivo {
  readonly id: number;
}

/** Estado de sesión y turno en memoria. La persistencia real vive en la base de datos. */
@Service()
export class SessionService {
  private readonly usuarioActual = signal<UsuarioSesion | null>(null);
  private readonly turnoActual = signal<TurnoActivo | null>(null);

  readonly usuario = this.usuarioActual.asReadonly();
  readonly turnoAbierto = computed(() => this.turnoActual() !== null);

  iniciarSesion(usuario: UsuarioSesion): void {
    this.usuarioActual.set(usuario);
  }

  cerrarSesion(): void {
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
