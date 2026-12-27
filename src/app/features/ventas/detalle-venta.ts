import { Component, effect, inject, input, output, signal, computed } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import { LONGITUD_MIN_MOTIVO_CANCELACION } from '../../../../shared/reglas/venta';
import type { VentaDetalle, VentaResumen } from '../../../../shared/types/pos-api';
import { SessionService } from '../../core/session/session.service';
import { VentasService } from '../../core/ventas/ventas.service';
import { formatoCantidad, formatoPesos } from '../../shared/formato';

/** Detalle de una venta con sus líneas. Si es del turno abierto, permite cancelarla (VEN-06). */
@Component({
  selector: 'app-detalle-venta',
  imports: [ReactiveFormsModule],
  template: `
    <section
      aria-labelledby="titulo-detalle"
      class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
    >
      @if (detalle(); as venta) {
        <header class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-detalle" class="m-0 text-xl font-bold">Folio {{ venta.folio }}</h2>
          @if (venta.estado === 'cancelada') {
            <span class="rounded-md bg-marca-suave px-2.5 py-1 font-semibold text-marca-oscura"
              >Cancelada</span
            >
          }
        </header>

        <p class="m-0 text-texto-suave">{{ venta.creadoEn }} · Cajero: {{ venta.usuarioNombre }}</p>

        <table class="w-full border-collapse text-left">
          <caption class="sr-only">
            Productos de la venta
            {{
              venta.folio
            }}
          </caption>
          <thead class="bg-fondo text-sm text-texto-suave">
            <tr>
              <th scope="col" class="p-2 font-semibold">Producto</th>
              <th scope="col" class="p-2 text-right font-semibold">Cantidad</th>
              <th scope="col" class="p-2 text-right font-semibold">Importe</th>
            </tr>
          </thead>
          <tbody>
            @for (linea of venta.lineas; track $index) {
              <tr class="border-t border-borde">
                <td class="p-2">{{ linea.nombre }}</td>
                <td class="p-2 text-right">{{ formatoCantidad(linea.cantidad, linea.unidad) }}</td>
                <td class="p-2 text-right">{{ formatoPesos(linea.importeCentavos) }}</td>
              </tr>
            }
          </tbody>
        </table>

        <dl class="m-0 grid grid-cols-[1fr_max-content] gap-x-6 gap-y-1">
          <dt class="text-lg font-bold">Total</dt>
          <dd class="m-0 text-right text-lg font-bold">{{ formatoPesos(venta.totalCentavos) }}</dd>
          <dt class="text-texto-suave">Recibido</dt>
          <dd class="m-0 text-right">{{ formatoPesos(venta.recibidoCentavos) }}</dd>
          <dt class="text-texto-suave">Cambio</dt>
          <dd class="m-0 text-right">{{ formatoPesos(venta.cambioCentavos) }}</dd>
        </dl>

        @if (venta.estado === 'cancelada') {
          <p class="m-0 rounded-control bg-fondo p-3">Motivo: {{ venta.motivoCancelacion }}</p>
        }

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            (click)="reimprimir(venta.id)"
            [disabled]="reimprimiendo()"
            class="h-11 rounded-control border border-borde-fuerte px-4 font-semibold"
          >
            Reimprimir ticket
          </button>
          @if (aviso(); as texto) {
            <span role="status" class="text-sm text-texto-suave">{{ texto }}</span>
          }
        </div>

        @if (venta.cancelable) {
          <form
            [formGroup]="form"
            (ngSubmit)="cancelar()"
            class="flex flex-col gap-3 rounded-control border border-borde-fuerte p-4"
            novalidate
          >
            <h3 class="m-0 text-lg font-bold">Cancelar esta venta</h3>
            <p class="m-0 text-texto-suave">
              Las existencias regresan al inventario y el importe sale del efectivo esperado del
              corte.
            </p>

            <div class="flex flex-col gap-1.5">
              <label for="motivo-cancelacion" class="font-semibold">Motivo</label>
              <input
                id="motivo-cancelacion"
                formControlName="motivo"
                class="h-11 rounded-control border border-borde-fuerte px-3"
                autocomplete="off"
              />
            </div>

            @if (requierePin()) {
              <div class="flex flex-col gap-1.5 rounded-control bg-aviso-suave p-3">
                <label for="pin-cancelacion" class="font-semibold text-aviso"
                  >PIN de un administrador ({{ longitudPin }} dígitos)</label
                >
                <input
                  id="pin-cancelacion"
                  formControlName="pin"
                  type="password"
                  inputmode="numeric"
                  maxlength="{{ longitudPin }}"
                  autocomplete="off"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                />
              </div>
            }

            @if (error(); as mensaje) {
              <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
                {{ mensaje }}
              </p>
            }

            <div class="flex justify-end">
              <button
                type="submit"
                [disabled]="enviando()"
                class="h-12 rounded-control bg-marca px-5 font-bold text-white"
              >
                Cancelar venta
              </button>
            </div>
          </form>
        }
      } @else if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      } @else {
        <p class="m-0 text-texto-suave">Cargando venta…</p>
      }
    </section>
  `,
})
export class DetalleVenta {
  readonly id = input.required<number>();
  readonly cancelada = output<VentaResumen>();

  private readonly ventas = inject(VentasService);
  protected readonly session = inject(SessionService);

  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly formatoPesos = formatoPesos;
  protected readonly formatoCantidad = formatoCantidad;
  protected readonly detalle = signal<VentaDetalle | null>(null);
  protected readonly enviando = signal(false);
  protected readonly reimprimiendo = signal(false);
  protected readonly aviso = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  /** Un cajero necesita PIN de administrador para cancelar; el administrador no. */
  protected readonly requierePin = computed(() => this.session.usuario()?.rol === 'cajero');

  protected readonly form = new FormGroup({
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(LONGITUD_MIN_MOTIVO_CANCELACION)],
    }),
    pin: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      const id = this.id();
      void this.cargar(id);
    });
  }

  protected async cancelar(): Promise<void> {
    this.form.markAllAsTouched();
    const venta = this.detalle();
    if (!venta || this.form.controls.motivo.invalid) return;
    if (this.requierePin() && this.form.controls.pin.value.length !== LONGITUD_PIN) {
      this.error.set(`El PIN de administrador debe tener ${LONGITUD_PIN} dígitos.`);
      return;
    }

    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.ventas.cancelar({
      id: venta.id,
      motivo: this.form.controls.motivo.value.trim(),
      pinAdministrador: this.requierePin() ? this.form.controls.pin.value : null,
    });
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.form.reset({ motivo: '', pin: '' });
    this.cancelada.emit(resultado.data);
    await this.cargar(venta.id);
  }

  /** Reimpresión de ticket (EQU-04). Un cajero solo puede reimprimir sus ventas. */
  protected async reimprimir(id: number): Promise<void> {
    this.reimprimiendo.set(true);
    this.aviso.set(null);
    const resultado = await this.ventas.imprimir(id);
    this.reimprimiendo.set(false);
    if (!resultado.ok) this.error.set(resultado.error.mensaje);
    else
      this.aviso.set(
        resultado.data.estado === 'impresa'
          ? 'Ticket enviado a la impresora.'
          : (resultado.data.mensaje ?? 'No se imprimió.'),
      );
  }

  private async cargar(id: number): Promise<void> {
    this.error.set(null);
    const resultado = await this.ventas.obtener(id);
    if (resultado.ok) this.detalle.set(resultado.data);
    else {
      this.detalle.set(null);
      this.error.set(resultado.error.mensaje);
    }
  }
}
