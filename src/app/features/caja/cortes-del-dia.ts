import { Component, effect, inject, input, signal } from '@angular/core';
import type { CorteResumen } from '../../../../shared/types/pos-api';
import { CajaService } from '../../core/caja/caja.service';
import { SessionService } from '../../core/session/session.service';
import { fechaHoy, formatoPesos, textoDiferencia } from '../../shared/formato';

/** Cortes cerrados de hoy (CAJ-05). El administrador ve todos; el cajero, solo los suyos. */
@Component({
  selector: 'app-cortes-del-dia',
  template: `
    <section aria-labelledby="titulo-cortes" class="flex flex-col gap-3">
      <h2 id="titulo-cortes" class="m-0 text-xl font-bold">Cortes de hoy</h2>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }

      <div
        class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
      >
        <table class="w-full border-collapse text-left">
          <caption class="sr-only">
            Cortes cerrados hoy
          </caption>
          <thead class="bg-fondo text-sm text-texto-suave">
            <tr>
              <th scope="col" class="p-3 font-semibold">Cajero</th>
              <th scope="col" class="p-3 font-semibold">Cerrado</th>
              <th scope="col" class="p-3 text-right font-semibold">Esperado</th>
              <th scope="col" class="p-3 text-right font-semibold">Contado</th>
              <th scope="col" class="p-3 font-semibold">Diferencia</th>
              <th scope="col" class="p-3 font-semibold">Autorizó</th>
            </tr>
          </thead>
          <tbody>
            @for (corte of cortes(); track corte.turnoId) {
              <tr class="border-t border-borde">
                <td class="p-3 font-semibold">{{ corte.usuarioNombre }}</td>
                <td class="p-3 text-sm">{{ corte.cerradoEn }}</td>
                <td class="p-3 text-right">{{ formatoPesos(corte.esperadoCentavos) }}</td>
                <td class="p-3 text-right">{{ formatoPesos(corte.contadoCentavos) }}</td>
                <td class="p-3">{{ texto(corte.diferenciaCentavos) }}</td>
                <td class="p-3 text-texto-suave">{{ corte.autorizadoPorNombre ?? '—' }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="p-6 text-center text-texto-suave">
                  Todavía no hay cortes cerrados hoy.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class CortesDelDia {
  /** Cambia cuando se cierra un turno, para recargar la lista. */
  readonly actualizar = input<number>(0);

  private readonly caja = inject(CajaService);
  protected readonly session = inject(SessionService);

  protected readonly cortes = signal<readonly CorteResumen[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly formatoPesos = formatoPesos;

  constructor() {
    effect(() => {
      this.actualizar();
      void this.cargar();
    });
  }

  protected readonly texto = textoDiferencia;

  private async cargar(): Promise<void> {
    const resultado = await this.caja.cortes(fechaHoy());
    if (resultado.ok) {
      this.error.set(null);
      this.cortes.set(resultado.data);
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }
}
