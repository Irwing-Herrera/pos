import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CANTIDAD_AL_ESCANEAR, CANTIDAD_MAXIMA } from '../../../../shared/reglas/venta';
import type { Producto } from '../../../../shared/types/pos-api';
import { CarritoService, type LineaCarrito } from '../../core/ventas/carrito.service';
import { ProductosService } from '../../core/productos/productos.service';
import { formatoCantidad, formatoPesos, pesosACentavos } from '../../shared/formato';

/**
 * Pantalla de venta: lector de código de barras, búsqueda, venta a granel y carrito (VEN-01 a VEN-05).
 * Atajos: F2 buscar, F4 cambiar cantidad, F12 cobrar, Supr quitar, Esc cerrar búsqueda.
 */
@Component({
  selector: 'app-venta-pagina',
  imports: [ReactiveFormsModule, RouterLink],
  host: {
    '(document:keydown)': 'alTeclear($event)',
  },
  template: `
    <section class="grid h-full min-h-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div class="flex min-h-0 flex-col gap-4">
        <div class="flex flex-col gap-1.5">
          <label for="codigo-barras" class="font-semibold"
            >Código de barras
            <span class="font-normal text-texto-suave"
              >(lector o teclado, Enter para agregar)</span
            ></label
          >
          <input
            id="codigo-barras"
            #codigoInput
            [formControl]="codigo"
            (keydown.enter)="$event.preventDefault(); escanear()"
            class="h-12 rounded-control border border-borde-fuerte bg-superficie px-3 font-mono text-lg"
            autocomplete="off"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="buscar-venta" class="font-semibold"
            >Buscar por nombre o código
            <span class="font-normal text-texto-suave">(F2)</span></label
          >
          <input
            id="buscar-venta"
            #buscarInput
            type="search"
            [formControl]="busqueda"
            class="h-12 rounded-control border border-borde-fuerte bg-superficie px-3 text-lg"
            autocomplete="off"
          />
        </div>

        @if (resultados().length > 0) {
          <ul
            class="m-0 flex max-h-72 list-none flex-col gap-1 overflow-y-auto rounded-tarjeta bg-superficie p-2 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            aria-label="Resultados de búsqueda"
          >
            @for (producto of resultados(); track producto.id) {
              <li>
                <button
                  type="button"
                  (click)="elegir(producto)"
                  class="flex w-full items-center justify-between gap-3 rounded-control px-3 py-2 text-left hover:bg-fondo"
                  [attr.aria-pressed]="elegido()?.id === producto.id"
                >
                  <span
                    ><strong>{{ producto.nombre }}</strong>
                    <span class="font-mono text-sm text-texto-suave">{{
                      producto.codigo
                    }}</span></span
                  >
                  <span class="whitespace-nowrap"
                    >{{ formatoPesos(producto.precioCentavos) }} /
                    {{ etiquetaBase(producto.unidad) }}</span
                  >
                </button>
              </li>
            }
          </ul>
        }

        @if (elegido(); as producto) {
          <form
            (submit)="$event.preventDefault(); agregarElegido()"
            class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            novalidate
          >
            <div>
              <h2 class="m-0 text-xl font-bold">{{ producto.nombre }}</h2>
              <p class="mt-1 text-texto-suave">
                {{ formatoPesos(producto.precioCentavos) }} por
                {{ etiquetaBase(producto.unidad) }} · Existencia
                {{ formatoCantidad(producto.existencia, producto.unidad) }}
              </p>
            </div>

            <fieldset class="flex flex-wrap gap-5 border-0 p-0">
              <legend class="mb-2 font-semibold">Vender por</legend>
              <label class="flex h-11 items-center gap-2">
                <input
                  type="radio"
                  name="modo"
                  value="peso"
                  [checked]="modo() === 'peso'"
                  (change)="modo.set('peso')"
                  class="size-5"
                />
                <span>Cantidad ({{ producto.unidad }})</span>
              </label>
              <label class="flex h-11 items-center gap-2">
                <input
                  type="radio"
                  name="modo"
                  value="importe"
                  [checked]="modo() === 'importe'"
                  (change)="modo.set('importe')"
                  class="size-5"
                />
                <span>Importe (pesos)</span>
              </label>
            </fieldset>

            <div class="flex flex-col gap-1.5">
              <label for="valor-venta" class="font-semibold">
                @if (modo() === 'peso') {
                  Cantidad en {{ producto.unidad }} (lo que marca la báscula)
                } @else {
                  Importe en pesos
                }
              </label>
              <input
                id="valor-venta"
                [formControl]="valor"
                type="number"
                min="0"
                step="{{ modo() === 'peso' ? 1 : 0.01 }}"
                inputmode="decimal"
                class="h-12 rounded-control border border-borde-fuerte px-3 text-lg"
                aria-describedby="valor-venta-error"
              />
              @if (errorValor(); as texto) {
                <span id="valor-venta-error" class="text-sm text-marca-oscura">{{ texto }}</span>
              }
            </div>

            <div class="flex justify-end">
              <button type="submit" class="h-12 rounded-control bg-marca px-6 font-bold text-white">
                Agregar a la venta
              </button>
            </div>
          </form>
        }

        @if (error(); as mensaje) {
          <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
            {{ mensaje }}
          </p>
        }
      </div>

      <div class="flex min-h-0 flex-col gap-4">
        <div
          class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <div class="overflow-y-auto">
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Venta actual
              </caption>
              <thead class="sticky top-0 bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Producto</th>
                  <th scope="col" class="p-3 text-right font-semibold">Cantidad</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                  <th scope="col" class="p-3"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (linea of carrito.lineas(); track linea.id) {
                  <tr
                    class="border-t border-borde"
                    [class.bg-marca-suave]="seleccionada()?.id === linea.id"
                    (click)="seleccionar(linea)"
                  >
                    <td class="p-3 font-semibold">{{ linea.nombre }}</td>
                    <td class="p-3 text-right">
                      <label class="sr-only" [attr.for]="'cantidad-' + linea.id"
                        >Cantidad de {{ linea.nombre }}</label
                      >
                      <input
                        [id]="'cantidad-' + linea.id"
                        type="number"
                        min="1"
                        step="1"
                        [value]="linea.cantidad"
                        (change)="cambiarCantidad(linea, $event)"
                        class="h-10 w-28 rounded-control border border-borde-fuerte px-2 text-right"
                      />
                      <span class="ml-1 text-sm text-texto-suave">{{ linea.unidad }}</span>
                    </td>
                    <td class="p-3 text-right">{{ formatoPesos(linea.importeCentavos) }}</td>
                    <td class="p-3 text-right">
                      <button
                        type="button"
                        (click)="quitar(linea, $event)"
                        class="h-10 rounded-control border border-borde-fuerte px-3 font-semibold"
                      >
                        Quitar<span class="sr-only"> {{ linea.nombre }}</span>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="p-8 text-center text-texto-suave">
                      Escanea un código o busca un producto para empezar.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div
          class="flex flex-wrap items-center justify-between gap-4 rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
        >
          <div>
            <p class="m-0 text-texto-suave">Total</p>
            <p class="m-0 text-[40px] font-extrabold leading-none" aria-live="polite">
              {{ formatoPesos(carrito.total()) }}
            </p>
          </div>
          <a
            routerLink="/ventas/cobro"
            [class.pointer-events-none]="carrito.vacio()"
            [attr.aria-disabled]="carrito.vacio()"
            [attr.tabindex]="carrito.vacio() ? -1 : null"
            class="inline-flex h-16 items-center rounded-control bg-marca px-8 text-xl font-bold text-white no-underline aria-disabled:opacity-45"
            >Cobrar <span class="ml-2 text-base font-normal">F12</span></a
          >
        </div>
      </div>
    </section>
  `,
})
export class VentaPagina {
  protected readonly carrito = inject(CarritoService);
  private readonly productos = inject(ProductosService);
  private readonly router = inject(Router);

  private readonly codigoInput = viewChild<ElementRef<HTMLInputElement>>('codigoInput');
  private readonly buscarInput = viewChild<ElementRef<HTMLInputElement>>('buscarInput');

  protected readonly codigo = new FormControl('', { nonNullable: true });
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly valor = new FormControl<number | null>(null);
  protected readonly modo = signal<'peso' | 'importe'>('peso');
  protected readonly resultados = signal<readonly Producto[]>([]);
  protected readonly elegido = signal<Producto | null>(null);
  protected readonly seleccionada = signal<LineaCarrito | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly formatoPesos = formatoPesos;
  protected readonly formatoCantidad = formatoCantidad;

  /** Mensaje de error del campo de cantidad o importe, según el modo y los límites de la línea. */
  protected readonly errorValor = computed(() => {
    const valor = this.valor.value;
    if (valor === null) return null;
    if (this.modo() === 'peso') {
      if (!Number.isInteger(valor) || valor <= 0)
        return 'La cantidad debe ser un número entero mayor que cero.';
      if (valor > CANTIDAD_MAXIMA) return 'La cantidad es demasiado grande.';
    } else if (valor <= 0) {
      return 'El importe debe ser mayor que cero.';
    }
    return null;
  });

  constructor() {
    this.busqueda.valueChanges.subscribe(() => void this.buscar());
    queueMicrotask(() => this.codigoInput()?.nativeElement.focus());
  }

  protected etiquetaBase(unidad: 'g' | 'ml'): string {
    return unidad === 'g' ? 'kg' : 'litro';
  }

  protected async escanear(): Promise<void> {
    const codigo = this.codigo.value.trim();
    this.codigo.setValue('');
    if (!codigo) return;

    const resultado = await this.productos.listar({ texto: codigo });
    if (!resultado.ok) return this.error.set(resultado.error.mensaje);

    const producto = resultado.data.find((p) => p.codigo === codigo);
    if (!producto) return this.error.set(`No hay un producto activo con el código ${codigo}.`);

    this.error.set(null);
    this.carrito.agregarPorPeso(producto, CANTIDAD_AL_ESCANEAR);
  }

  protected async buscar(): Promise<void> {
    const texto = this.busqueda.value.trim();
    if (!texto) return this.resultados.set([]);

    const resultado = await this.productos.listar({ texto });
    if (resultado.ok) this.resultados.set(resultado.data.slice(0, 20));
    else this.error.set(resultado.error.mensaje);
  }

  protected elegir(producto: Producto): void {
    this.elegido.set(producto);
    this.modo.set('peso');
    this.valor.setValue(CANTIDAD_AL_ESCANEAR);
    this.error.set(null);
  }

  protected agregarElegido(): void {
    const producto = this.elegido();
    const valor = this.valor.value;
    if (!producto || valor === null || this.errorValor()) {
      this.valor.markAsTouched();
      return;
    }

    if (this.modo() === 'peso') {
      this.carrito.agregarPorPeso(producto, valor);
    } else {
      this.carrito.agregarPorImporte(producto, pesosACentavos(valor));
    }
    this.elegido.set(null);
    this.valor.setValue(null);
    this.busqueda.setValue('');
    this.resultados.set([]);
    this.codigoInput()?.nativeElement.focus();
  }

  protected seleccionar(linea: LineaCarrito): void {
    this.seleccionada.set(linea);
  }

  protected cambiarCantidad(linea: LineaCarrito, evento: Event): void {
    const cantidad = Number((evento.target as HTMLInputElement).value);
    if (!Number.isInteger(cantidad) || cantidad <= 0 || cantidad > CANTIDAD_MAXIMA) {
      this.error.set('La cantidad debe ser un número entero mayor que cero.');
      (evento.target as HTMLInputElement).value = String(linea.cantidad);
      return;
    }
    this.error.set(null);
    this.carrito.cambiarCantidad(linea.id, cantidad);
  }

  protected quitar(linea: LineaCarrito, evento: Event): void {
    evento.stopPropagation();
    this.carrito.quitar(linea.id);
    if (this.seleccionada()?.id === linea.id) this.seleccionada.set(null);
  }

  /** Atajos del requisito (F2, F4, F12, Supr, Esc). Se ignoran mientras se escribe en un campo de texto. */
  protected alTeclear(evento: KeyboardEvent): void {
    const enCampo = evento.target instanceof HTMLInputElement && evento.target.type !== 'radio';
    switch (evento.key) {
      case 'F2':
        evento.preventDefault();
        this.buscarInput()?.nativeElement.focus();
        break;
      case 'F4': {
        const linea = this.seleccionada() ?? this.carrito.lineas().at(-1) ?? null;
        if (!linea) break;
        evento.preventDefault();
        this.seleccionar(linea);
        document.getElementById(`cantidad-${linea.id}`)?.focus();
        break;
      }
      case 'F12':
        evento.preventDefault();
        if (!this.carrito.vacio()) void this.router.navigateByUrl('/ventas/cobro');
        break;
      case 'Delete':
        if (enCampo) break;
        if (this.seleccionada()) this.quitar(this.seleccionada()!, evento);
        break;
      case 'Escape':
        this.busqueda.setValue('');
        this.resultados.set([]);
        this.elegido.set(null);
        this.codigoInput()?.nativeElement.focus();
        break;
    }
  }
}
