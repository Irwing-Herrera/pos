import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { VentaResumen } from '../../../../shared/types/pos-api';
import { VentasService } from '../../core/ventas/ventas.service';
import { fechaHoy, formatoPesos } from '../../shared/formato';
import { DetalleVenta } from './detalle-venta';

/** Historial de ventas por folio o fecha (VEN, pantalla de historial). El cajero ve solo sus ventas. */
@Component({
  selector: 'app-historial-pagina',
  imports: [ReactiveFormsModule, DetalleVenta],
  template: `
    <section class="flex flex-col gap-5">
      <header>
        <h1 class="text-[28px] font-bold">Historial de ventas</h1>
      </header>

      <div class="flex flex-wrap items-end gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="filtro-fecha" class="font-semibold">Fecha</label>
          <input
            id="filtro-fecha"
            type="date"
            [formControl]="fecha"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="filtro-folio" class="font-semibold">Folio</label>
          <input
            id="filtro-folio"
            type="number"
            min="1"
            step="1"
            [formControl]="folio"
            class="h-11 w-40 rounded-control border border-borde-fuerte bg-superficie px-3"
          />
        </div>
        <button
          type="button"
          (click)="buscar()"
          class="h-11 rounded-control border border-borde-fuerte bg-superficie px-4 font-semibold"
        >
          Buscar
        </button>
      </div>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }

      <div class="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div
          class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <table class="w-full border-collapse text-left">
            <caption class="sr-only">
              Ventas encontradas
            </caption>
            <thead class="bg-fondo text-sm text-texto-suave">
              <tr>
                <th scope="col" class="p-3 font-semibold">Folio</th>
                <th scope="col" class="p-3 font-semibold">Hora</th>
                <th scope="col" class="p-3 font-semibold">Cajero</th>
                <th scope="col" class="p-3 text-right font-semibold">Total</th>
                <th scope="col" class="p-3 font-semibold">Estado</th>
                <th scope="col" class="p-3"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (venta of ventas(); track venta.id) {
                <tr class="border-t border-borde" [class.opacity-60]="venta.estado === 'cancelada'">
                  <td class="p-3 font-bold">{{ venta.folio }}</td>
                  <td class="p-3 text-sm">{{ venta.creadoEn }}</td>
                  <td class="p-3 text-texto-suave">{{ venta.usuarioNombre }}</td>
                  <td class="p-3 text-right">{{ formatoPesos(venta.totalCentavos) }}</td>
                  <td class="p-3">{{ venta.estado === 'cancelada' ? 'Cancelada' : 'Abierta' }}</td>
                  <td class="p-3 text-right">
                    <button
                      type="button"
                      (click)="seleccionar(venta)"
                      [attr.aria-pressed]="seleccionada() === venta.id"
                      class="h-10 rounded-control border border-borde-fuerte px-3 font-semibold"
                    >
                      Ver<span class="sr-only"> folio {{ venta.folio }}</span>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="p-6 text-center text-texto-suave">
                    No hay ventas para este filtro.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        @if (seleccionada(); as id) {
          <app-detalle-venta [id]="id" (cancelada)="alCancelar()" />
        } @else {
          <p
            class="rounded-tarjeta bg-superficie p-6 text-texto-suave shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            Elige una venta para ver su detalle.
          </p>
        }
      </div>
    </section>
  `,
})
export class HistorialPagina {
  private readonly ventasService = inject(VentasService);

  protected readonly fecha = new FormControl(fechaHoy(), { nonNullable: true });
  protected readonly folio = new FormControl<number | null>(null);
  protected readonly ventas = signal<readonly VentaResumen[]>([]);
  protected readonly seleccionada = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly formatoPesos = formatoPesos;

  constructor() {
    void this.buscar();
  }

  /** Con folio, busca ese folio; si no, la fecha elegida. */
  protected async buscar(): Promise<void> {
    const folio = this.folio.value;
    const resultado = await this.ventasService.listar(
      folio ? { folio } : { fecha: this.fecha.value },
    );
    if (resultado.ok) {
      this.error.set(null);
      this.ventas.set(resultado.data);
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }

  protected seleccionar(venta: VentaResumen): void {
    this.seleccionada.set(venta.id);
  }

  protected async alCancelar(): Promise<void> {
    await this.buscar();
  }
}
