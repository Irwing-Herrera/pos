import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Producto } from '../../../../shared/types/pos-api';
import { ProductosService } from '../../core/productos/productos.service';
import { formatoCantidad, formatoFecha, formatoPesos } from '../../shared/formato';

@Component({
  selector: 'app-productos-lista',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="flex flex-col gap-5">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-[28px] font-bold">Productos</h1>
        <div class="flex gap-3">
          <a
            routerLink="departamentos"
            class="inline-flex h-11 items-center rounded-control border border-borde-fuerte bg-superficie px-4 font-semibold text-texto no-underline"
            >Departamentos</a
          >
          <a
            routerLink="nuevo"
            class="inline-flex h-11 items-center rounded-control bg-marca px-4 font-bold text-white no-underline"
            >Nuevo producto</a
          >
        </div>
      </header>

      <div class="flex flex-wrap items-end gap-4">
        <div class="flex min-w-72 flex-1 flex-col gap-1.5">
          <label for="buscar-producto" class="font-semibold">Buscar por nombre o código</label>
          <input
            id="buscar-producto"
            type="search"
            [formControl]="busqueda"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
            autocomplete="off"
          />
        </div>
        <label class="flex h-11 items-center gap-2">
          <input type="checkbox" [formControl]="incluirInactivos" class="size-5" />
          <span>Mostrar desactivados</span>
        </label>
      </div>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }

      <p class="text-texto-suave" aria-live="polite">
        {{ resumen() }}
      </p>

      <div
        class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
      >
        <table class="w-full border-collapse text-left">
          <caption class="sr-only">
            Productos registrados
          </caption>
          <thead class="bg-fondo text-sm text-texto-suave">
            <tr>
              <th scope="col" class="p-3 font-semibold">Código</th>
              <th scope="col" class="p-3 font-semibold">Nombre</th>
              <th scope="col" class="p-3 font-semibold">Departamento</th>
              <th scope="col" class="p-3 text-right font-semibold">Precio</th>
              <th scope="col" class="p-3 text-right font-semibold">Existencia</th>
              <th scope="col" class="p-3 font-semibold">Caduca</th>
              <th scope="col" class="p-3 font-semibold">Estado</th>
              <th scope="col" class="p-3"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            @for (producto of productos(); track producto.id) {
              <tr class="border-t border-borde" [class.opacity-60]="!producto.activo">
                <td class="p-3 font-mono text-sm">{{ producto.codigo }}</td>
                <td class="p-3 font-semibold">{{ producto.nombre }}</td>
                <td class="p-3 text-texto-suave">{{ producto.departamentoNombre ?? '—' }}</td>
                <td class="p-3 text-right">{{ formatoPesos(producto.precioCentavos) }}</td>
                <td class="p-3 text-right">
                  {{ formatoCantidad(producto.existencia, producto.unidad) }}
                </td>
                <td class="p-3">{{ formatoFecha(producto.caducaEn) }}</td>
                <td class="p-3">
                  @if (producto.activo) {
                    <span
                      class="rounded-md bg-exito-suave px-2 py-0.5 text-sm font-semibold text-exito"
                      >Activo</span
                    >
                  } @else {
                    <span
                      class="rounded-md bg-fondo px-2 py-0.5 text-sm font-semibold text-texto-suave"
                      >Desactivado</span
                    >
                  }
                </td>
                <td class="p-3">
                  <div class="flex justify-end gap-2">
                    <a
                      [routerLink]="[producto.id]"
                      class="inline-flex h-10 items-center rounded-control border border-borde-fuerte px-3 font-semibold text-texto no-underline"
                    >
                      Editar<span class="sr-only"> {{ producto.nombre }}</span>
                    </a>
                    <button
                      type="button"
                      (click)="cambiarActivo(producto)"
                      class="h-10 rounded-control border border-borde-fuerte px-3 font-semibold"
                    >
                      {{ producto.activo ? 'Desactivar' : 'Activar'
                      }}<span class="sr-only"> {{ producto.nombre }}</span>
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" class="p-6 text-center text-texto-suave">
                  No hay productos que coincidan.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class ProductosLista {
  private readonly productosService = inject(ProductosService);

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly incluirInactivos = new FormControl(false, { nonNullable: true });
  protected readonly productos = signal<readonly Producto[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly resumen = computed(() => {
    const total = this.productos().length;
    return total === 1 ? '1 producto' : `${total} productos`;
  });

  protected readonly formatoPesos = formatoPesos;
  protected readonly formatoCantidad = formatoCantidad;
  protected readonly formatoFecha = formatoFecha;

  constructor() {
    this.busqueda.valueChanges.subscribe(() => void this.cargar());
    this.incluirInactivos.valueChanges.subscribe(() => void this.cargar());
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    const resultado = await this.productosService.listar({
      texto: this.busqueda.value.trim(),
      incluirInactivos: this.incluirInactivos.value,
    });
    if (resultado.ok) {
      this.error.set(null);
      this.productos.set(resultado.data);
    } else {
      this.error.set(resultado.error.mensaje);
    }
  }

  protected async cambiarActivo(producto: Producto): Promise<void> {
    const resultado = await this.productosService.cambiarActivo(producto.id, !producto.activo);
    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    await this.cargar();
  }
}
