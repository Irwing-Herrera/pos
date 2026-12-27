import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type {
  MovimientoInventario,
  Producto,
  TipoMovimiento,
} from '../../../../shared/types/pos-api';
import { InventarioService } from '../../core/inventario/inventario.service';
import { ProductosService } from '../../core/productos/productos.service';
import { formatoCantidad, formatoFecha } from '../../shared/formato';
import { MovimientoForm } from './movimiento-form';

const ETIQUETA_TIPO: Readonly<Record<TipoMovimiento, string>> = {
  alta: 'Alta',
  entrada: 'Entrada',
  ajuste: 'Ajuste',
  venta: 'Venta',
  cancelacion: 'Cancelación',
};

/** Existencias por producto, registro de movimientos e historial del producto elegido. */
@Component({
  selector: 'app-inventario-pagina',
  imports: [ReactiveFormsModule, MovimientoForm],
  template: `
    <section class="flex flex-col gap-5">
      <header>
        <h1 class="text-[28px] font-bold">Inventario</h1>
        <p class="mt-1 text-texto-suave">
          Elige un producto para registrar entradas o ajustes y ver su historial.
        </p>
      </header>

      <div class="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div class="flex min-w-0 flex-col gap-4">
          <div class="flex flex-col gap-1.5">
            <label for="buscar-inventario" class="font-semibold">Buscar producto</label>
            <input
              id="buscar-inventario"
              type="search"
              [formControl]="busqueda"
              class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
              autocomplete="off"
            />
          </div>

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
                Existencias de productos activos
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Producto</th>
                  <th scope="col" class="p-3 text-right font-semibold">Existencia</th>
                  <th scope="col" class="p-3 font-semibold">Caduca</th>
                  <th scope="col" class="p-3"><span class="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody>
                @for (producto of productos(); track producto.id) {
                  <tr
                    class="border-t border-borde"
                    [class.bg-marca-suave]="seleccionado()?.id === producto.id"
                  >
                    <td class="p-3 font-semibold">
                      {{ producto.nombre }}
                      <div class="font-mono text-sm font-normal text-texto-suave">
                        {{ producto.codigo }}
                      </div>
                    </td>
                    <td class="p-3 text-right">
                      {{ formatoCantidad(producto.existencia, producto.unidad) }}
                    </td>
                    <td class="p-3">{{ formatoFecha(producto.caducaEn) }}</td>
                    <td class="p-3 text-right">
                      <button
                        type="button"
                        (click)="seleccionar(producto)"
                        [attr.aria-pressed]="seleccionado()?.id === producto.id"
                        class="h-10 rounded-control border border-borde-fuerte px-3 font-semibold"
                      >
                        Movimientos<span class="sr-only"> de {{ producto.nombre }}</span>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="p-6 text-center text-texto-suave">
                      No hay productos que coincidan.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="flex min-w-0 flex-col gap-5">
          @if (seleccionado(); as producto) {
            <div>
              <h2 class="m-0 text-xl font-bold">{{ producto.nombre }}</h2>
              <p class="mt-1 text-texto-suave">
                Existencia actual:
                <strong class="text-texto">{{
                  formatoCantidad(producto.existencia, producto.unidad)
                }}</strong>
              </p>
            </div>

            <app-movimiento-form [producto]="producto" (registrado)="alRegistrar($event)" />

            <div
              class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            >
              <table class="w-full border-collapse text-left">
                <caption class="p-3 text-left font-bold">
                  Historial de movimientos
                </caption>
                <thead class="bg-fondo text-sm text-texto-suave">
                  <tr>
                    <th scope="col" class="p-3 font-semibold">Fecha</th>
                    <th scope="col" class="p-3 font-semibold">Tipo</th>
                    <th scope="col" class="p-3 text-right font-semibold">Cantidad</th>
                    <th scope="col" class="p-3 text-right font-semibold">Existencia</th>
                    <th scope="col" class="p-3 font-semibold">Motivo</th>
                    <th scope="col" class="p-3 font-semibold">Usuario</th>
                  </tr>
                </thead>
                <tbody>
                  @for (movimiento of historial(); track movimiento.id) {
                    <tr class="border-t border-borde">
                      <td class="p-3 text-sm">{{ movimiento.creadoEn }}</td>
                      <td class="p-3">{{ etiquetaTipo(movimiento.tipo) }}</td>
                      <td class="p-3 text-right">
                        {{ signo(movimiento)
                        }}{{ formatoCantidad(movimiento.cantidad, producto.unidad) }}
                      </td>
                      <td class="p-3 text-right">
                        {{ formatoCantidad(movimiento.existenciaResultante, producto.unidad) }}
                      </td>
                      <td class="p-3">{{ movimiento.motivo }}</td>
                      <td class="p-3 text-texto-suave">{{ movimiento.usuarioNombre }}</td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="p-6 text-center text-texto-suave">
                        Este producto todavía no tiene movimientos.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p
              class="rounded-tarjeta bg-superficie p-6 text-texto-suave shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            >
              Selecciona un producto de la lista para ver su historial y registrar movimientos.
            </p>
          }
        </div>
      </div>
    </section>
  `,
})
export class InventarioPagina {
  private readonly productosService = inject(ProductosService);
  private readonly inventario = inject(InventarioService);

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly seleccionado = signal<Producto | null>(null);
  protected readonly historial = signal<readonly MovimientoInventario[]>([]);
  protected readonly error = signal<string | null>(null);

  protected readonly formatoCantidad = formatoCantidad;
  protected readonly formatoFecha = formatoFecha;

  constructor() {
    this.busqueda.valueChanges.subscribe(() => void this.cargarProductos());
    void this.cargarProductos();
  }

  protected etiquetaTipo(tipo: TipoMovimiento): string {
    return ETIQUETA_TIPO[tipo];
  }

  /** Un signo explícito deja claro si el movimiento suma o resta. */
  protected signo(movimiento: MovimientoInventario): string {
    return movimiento.cantidad > 0 ? '+' : '';
  }

  protected async seleccionar(producto: Producto): Promise<void> {
    this.seleccionado.set(producto);
    await this.cargarHistorial(producto.id);
  }

  protected async alRegistrar(actualizado: Producto): Promise<void> {
    this.seleccionado.set(actualizado);
    await Promise.all([this.cargarHistorial(actualizado.id), this.cargarProductos()]);
  }

  private async cargarProductos(): Promise<void> {
    const resultado = await this.productosService.listar({ texto: this.busqueda.value.trim() });
    if (resultado.ok) {
      this.error.set(null);
      this.productos.set(resultado.data);
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }

  private async cargarHistorial(productoId: number): Promise<void> {
    const resultado = await this.inventario.movimientos(productoId);
    if (resultado.ok) this.historial.set(resultado.data);
    else this.error.set(resultado.error.mensaje);
  }
}
