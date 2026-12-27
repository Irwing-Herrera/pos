import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { errorPeriodo } from '../../../../shared/reglas/reportes';
import type { ReporteVentas } from '../../../../shared/types/pos-api';
import { ReportesService } from '../../core/reportes/reportes.service';
import { fechaHoy, formatoCantidad, formatoPesos } from '../../shared/formato';

/** Fecha AAAA-MM-DD de hace `dias` días, en hora local. */
function fechaHace(dias: number): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() - dias);
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

/** Reporte de ventas por periodo (REP-01, REP-02). Acceso de administrador. */
@Component({
  selector: 'app-reportes-pagina',
  imports: [ReactiveFormsModule],
  template: `
    <section class="flex flex-col gap-6">
      <header>
        <h1 class="text-[28px] font-bold">Reportes de ventas</h1>
      </header>

      <div class="flex flex-wrap items-end gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="reporte-desde" class="font-semibold">Desde</label>
          <input
            id="reporte-desde"
            type="date"
            [formControl]="desde"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
          />
        </div>
        <div class="flex flex-col gap-1.5">
          <label for="reporte-hasta" class="font-semibold">Hasta</label>
          <input
            id="reporte-hasta"
            type="date"
            [formControl]="hasta"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
          />
        </div>
        <button
          type="button"
          (click)="consultar()"
          class="h-11 rounded-control bg-marca px-5 font-bold text-white"
        >
          Consultar
        </button>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Periodos rápidos">
          <button
            type="button"
            (click)="preset(0)"
            class="h-11 rounded-control border border-borde-fuerte px-4 font-semibold"
          >
            Hoy
          </button>
          <button
            type="button"
            (click)="preset(6)"
            class="h-11 rounded-control border border-borde-fuerte px-4 font-semibold"
          >
            Últimos 7 días
          </button>
          <button
            type="button"
            (click)="presetMes()"
            class="h-11 rounded-control border border-borde-fuerte px-4 font-semibold"
          >
            Este mes
          </button>
        </div>
      </div>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }

      @if (reporte(); as r) {
        <dl class="m-0 grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
          <div class="rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
            <dt class="text-texto-suave">Importe vendido</dt>
            <dd class="m-0 text-[32px] font-extrabold">
              {{ formatoPesos(r.resumen.importeCentavos) }}
            </dd>
          </div>
          <div class="rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
            <dt class="text-texto-suave">Ventas</dt>
            <dd class="m-0 text-[32px] font-extrabold">{{ r.resumen.ventas }}</dd>
          </div>
          <div class="rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
            <dt class="text-texto-suave">Ticket promedio</dt>
            <dd class="m-0 text-[32px] font-extrabold">
              {{ formatoPesos(r.resumen.ticketPromedioCentavos) }}
            </dd>
          </div>
          <div class="rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
            <dt class="text-texto-suave">Canceladas</dt>
            <dd class="m-0 text-[32px] font-extrabold">{{ r.resumen.canceladas }}</dd>
            <dd class="m-0 text-sm text-texto-suave">
              {{ formatoPesos(r.resumen.canceladasCentavos) }} que no suman
            </dd>
          </div>
        </dl>

        <div class="grid gap-6 xl:grid-cols-2">
          <div
            class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Ventas por día
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Fecha</th>
                  <th scope="col" class="p-3 text-right font-semibold">Ventas</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (fila of r.porDia; track fila.fecha) {
                  <tr class="border-t border-borde">
                    <td class="p-3">{{ fila.fecha }}</td>
                    <td class="p-3 text-right">{{ fila.ventas }}</td>
                    <td class="p-3 text-right">{{ formatoPesos(fila.importeCentavos) }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="p-6 text-center text-texto-suave">
                      No hay ventas en este periodo.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div
            class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Ventas por cajero
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Cajero</th>
                  <th scope="col" class="p-3 text-right font-semibold">Ventas</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (fila of r.porCajero; track fila.usuarioNombre) {
                  <tr class="border-t border-borde">
                    <td class="p-3">{{ fila.usuarioNombre }}</td>
                    <td class="p-3 text-right">{{ fila.ventas }}</td>
                    <td class="p-3 text-right">{{ formatoPesos(fila.importeCentavos) }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="p-6 text-center text-texto-suave">Sin datos.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div
            class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Ventas por producto
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Producto</th>
                  <th scope="col" class="p-3 text-right font-semibold">Cantidad</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (fila of r.porProducto; track $index) {
                  <tr class="border-t border-borde">
                    <td class="p-3">{{ fila.nombre }}</td>
                    <td class="p-3 text-right">
                      {{ formatoCantidad(fila.cantidad, fila.unidad) }}
                    </td>
                    <td class="p-3 text-right">{{ formatoPesos(fila.importeCentavos) }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="p-6 text-center text-texto-suave">Sin datos.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div
            class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Ventas por método de pago
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Método</th>
                  <th scope="col" class="p-3 text-right font-semibold">Ventas</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                </tr>
              </thead>
              <tbody>
                @for (fila of r.porMetodoPago; track fila.metodo) {
                  <tr class="border-t border-borde">
                    <td class="p-3">{{ etiquetaMetodo(fila.metodo) }}</td>
                    <td class="p-3 text-right">{{ fila.ventas }}</td>
                    <td class="p-3 text-right">{{ formatoPesos(fila.importeCentavos) }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3" class="p-6 text-center text-texto-suave">Sin datos.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </section>
  `,
})
export class ReportesPagina {
  private readonly servicio = inject(ReportesService);

  protected readonly desde = new FormControl(fechaHoy(), { nonNullable: true });
  protected readonly hasta = new FormControl(fechaHoy(), { nonNullable: true });
  protected readonly reporte = signal<ReporteVentas | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly formatoPesos = formatoPesos;
  protected readonly formatoCantidad = formatoCantidad;

  constructor() {
    void this.consultar();
  }

  protected preset(diasAtras: number): void {
    this.desde.setValue(fechaHace(diasAtras));
    this.hasta.setValue(fechaHoy());
    void this.consultar();
  }

  protected presetMes(): void {
    const hoy = fechaHoy();
    this.desde.setValue(`${hoy.slice(0, 8)}01`);
    this.hasta.setValue(hoy);
    void this.consultar();
  }

  protected async consultar(): Promise<void> {
    const desde = this.desde.value;
    const hasta = this.hasta.value;
    const problema = errorPeriodo(desde, hasta);
    if (problema) {
      this.reporte.set(null);
      this.error.set(problema);
      return;
    }
    const resultado = await this.servicio.ventas(desde, hasta);
    if (resultado.ok) {
      this.error.set(null);
      this.reporte.set(resultado.data);
    } else {
      this.reporte.set(null);
      this.error.set(resultado.error.mensaje);
    }
  }

  protected etiquetaMetodo(metodo: 'efectivo'): string {
    return metodo === 'efectivo' ? 'Efectivo' : metodo;
  }
}
