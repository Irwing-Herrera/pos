import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { calcularCambio } from '../../../../shared/calc/totales';
import type { EstadoImpresion, VentaCreada } from '../../../../shared/types/pos-api';
import { CarritoService } from '../../core/ventas/carrito.service';
import { VentasService } from '../../core/ventas/ventas.service';
import { formatoPesos, pesosACentavos } from '../../shared/formato';

/** Cobro en efectivo (COB-01, COB-02): calcula el cambio y no cierra con un pago menor al total. */
@Component({
  selector: 'app-cobro-pagina',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="mx-auto flex max-w-[640px] flex-col gap-6">
      <header>
        <h1 class="text-[28px] font-bold">Cobro en efectivo</h1>
      </header>

      @if (venta(); as cobrada) {
        <div role="status" class="flex flex-col gap-4 rounded-tarjeta bg-exito-suave p-6">
          <h2 class="m-0 text-xl font-bold text-exito">Venta registrada</h2>
          <p class="m-0 text-lg">
            Folio <strong>{{ cobrada.folio }}</strong>
          </p>
          <dl class="m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
            <dt>Total</dt>
            <dd class="m-0">{{ formatoPesos(cobrada.totalCentavos) }}</dd>
            <dt>Recibido</dt>
            <dd class="m-0">{{ formatoPesos(cobrada.recibidoCentavos) }}</dd>
            <dt class="text-lg font-bold">Cambio</dt>
            <dd class="m-0 text-lg font-bold">{{ formatoPesos(cobrada.cambioCentavos) }}</dd>
          </dl>
          @if (impresion(); as estado) {
            <p
              role="status"
              class="m-0 rounded-control p-3"
              [class.bg-marca-suave]="estado.estado === 'fallida'"
            >
              @if (estado.estado === 'impresa') {
                Ticket impreso.
              } @else if (estado.estado === 'sin_impresora') {
                Sin impresora configurada.
              } @else {
                {{ estado.mensaje }}
              }
            </p>
            @if (estado.estado === 'fallida') {
              <button
                type="button"
                (click)="reimprimir(cobrada.id)"
                [disabled]="reimprimiendo()"
                class="h-12 w-fit rounded-control border border-borde-fuerte px-5 font-semibold"
              >
                Reimprimir ticket
              </button>
            }
          }
          <a
            routerLink="/ventas/venta"
            class="inline-flex h-14 w-fit items-center rounded-control bg-marca px-6 text-lg font-bold text-white no-underline"
            >Nueva venta</a
          >
        </div>
      } @else if (carrito.vacio()) {
        <p class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
          No hay productos en la venta.
          <a routerLink="/ventas/venta" class="font-semibold">Volver a vender</a>
        </p>
      } @else {
        <div
          class="flex flex-col gap-2 rounded-tarjeta bg-superficie p-6 text-center shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <p class="m-0 text-texto-suave">Total a cobrar</p>
          <p class="m-0 text-[64px] font-extrabold leading-none" aria-live="polite">
            {{ formatoPesos(carrito.total()) }}
          </p>
        </div>

        <form
          (submit)="$event.preventDefault(); cobrar()"
          class="flex flex-col gap-5 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          novalidate
        >
          <div class="flex flex-col gap-1.5">
            <label for="importe-recibido" class="text-lg font-semibold"
              >Importe recibido (pesos)</label
            >
            <div class="flex flex-wrap gap-3">
              <input
                id="importe-recibido"
                [formControl]="recibido"
                type="number"
                min="0"
                step="0.01"
                inputmode="decimal"
                class="h-16 min-w-64 flex-1 rounded-control border border-borde-fuerte px-4 text-3xl"
                aria-describedby="cambio-texto"
              />
              <button
                type="button"
                (click)="pagoExacto()"
                class="h-16 rounded-control border border-borde-fuerte px-5 font-semibold"
              >
                Pago exacto
              </button>
            </div>
          </div>

          <p id="cambio-texto" class="m-0 text-2xl font-bold" aria-live="polite">
            {{ textoCambio() }}
          </p>

          @if (error(); as mensaje) {
            <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
              {{ mensaje }}
            </p>
          }

          <div class="flex flex-wrap justify-between gap-3">
            <a
              routerLink="/ventas/venta"
              class="inline-flex h-14 items-center rounded-control border border-borde-fuerte px-6 font-semibold text-texto no-underline"
              >Volver a vender</a
            >
            <button
              type="submit"
              [disabled]="enviando() || !pagoSuficiente()"
              class="h-16 rounded-control bg-marca px-10 text-xl font-bold text-white"
            >
              Cobrar
            </button>
          </div>
        </form>
      }
    </section>
  `,
})
export class CobroPagina {
  protected readonly carrito = inject(CarritoService);
  private readonly ventas = inject(VentasService);

  protected readonly formatoPesos = formatoPesos;
  protected readonly recibido = new FormControl<number | null>(null, {
    validators: [Validators.required, Validators.min(0)],
  });
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly venta = signal<VentaCreada | null>(null);
  protected readonly impresion = signal<EstadoImpresion | null>(null);
  protected readonly reimprimiendo = signal(false);

  private readonly recibidoCentavos = signal(0);

  protected readonly pagoSuficiente = computed(
    () => this.recibidoCentavos() >= this.carrito.total(),
  );

  protected readonly textoCambio = computed(() => {
    const total = this.carrito.total();
    const recibido = this.recibidoCentavos();
    if (recibido < total) return `Faltan ${formatoPesos(total - recibido)}`;
    return `Cambio: ${formatoPesos(calcularCambio(total, recibido))}`;
  });

  constructor() {
    this.recibido.valueChanges.subscribe((valor) =>
      this.recibidoCentavos.set(pesosACentavos(valor ?? 0)),
    );
  }

  protected pagoExacto(): void {
    this.recibido.setValue(this.carrito.total() / 100);
  }

  protected async cobrar(): Promise<void> {
    this.recibido.markAsTouched();
    if (this.recibido.invalid || !this.pagoSuficiente()) {
      this.error.set('El importe recibido es menor al total.');
      return;
    }

    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.ventas.crear(this.carrito.paraCobro(this.recibidoCentavos()));
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.carrito.vaciar();
    this.venta.set(resultado.data);
    this.impresion.set(resultado.data.impresion);
  }

  /** Reimprime el ticket si la primera impresión falló (RNF-08). */
  protected async reimprimir(id: number): Promise<void> {
    this.reimprimiendo.set(true);
    const resultado = await this.ventas.imprimir(id);
    this.reimprimiendo.set(false);
    this.impresion.set(
      resultado.ok ? resultado.data : { estado: 'fallida', mensaje: resultado.error.mensaje },
    );
  }
}
