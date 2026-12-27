import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { AlertaRespaldo } from '../../../../shared/types/pos-api';
import { RespaldosService } from '../../core/respaldos/respaldos.service';
import { SessionService } from '../../core/session/session.service';

/** Textos del aviso de respaldos (CFG-05). */
export const TEXTO_ALERTA_RESPALDO: Readonly<Record<AlertaRespaldo, string>> = {
  sin_respaldos: 'Todavía no hay respaldos de la base de datos.',
  ultimo_fallido: 'El último respaldo falló. Revisa la carpeta de respaldos y el disco.',
  antiguo: 'El último respaldo exitoso tiene más de 48 horas.',
};

/** Aviso para el administrador cuando los respaldos no están al día (CFG-05). */
@Component({
  selector: 'app-aviso-respaldo',
  imports: [RouterLink],
  template: `
    @if (texto(); as mensaje) {
      <div
        role="status"
        class="flex flex-wrap items-center justify-between gap-3 border-b border-borde bg-marca-suave px-5 py-2.5"
      >
        <span class="font-semibold text-marca-oscura">{{ mensaje }}</span>
        <a routerLink="/configuracion" class="font-semibold text-marca-oscura underline"
          >Ir a respaldos</a
        >
      </div>
    }
  `,
})
export class AvisoRespaldo {
  private readonly servicio = inject(RespaldosService);
  private readonly session = inject(SessionService);

  private readonly alerta = signal<AlertaRespaldo | null>(null);
  protected readonly texto = computed(() => {
    const valor = this.alerta();
    return valor ? TEXTO_ALERTA_RESPALDO[valor] : null;
  });

  constructor() {
    if (this.session.usuario()?.rol !== 'administrador') return;
    void this.revisar();
    // El respaldo automático corre cada hora: se vuelve a revisar cada 10 minutos.
    const temporizador = setInterval(() => void this.revisar(), 10 * 60 * 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(temporizador));
  }

  private async revisar(): Promise<void> {
    const resultado = await this.servicio.estado();
    this.alerta.set(resultado.ok ? resultado.data.alerta : null);
  }
}
