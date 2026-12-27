import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LONGITUD_MAX_CODIGO,
  LONGITUD_MAX_NOMBRE,
  UNIDADES_MEDIDA,
} from '../../../../shared/reglas/producto';
import type {
  Departamento,
  Producto,
  ProductoDatos,
  UnidadMedida,
} from '../../../../shared/types/pos-api';
import { ProductosService } from '../../core/productos/productos.service';
import { ETIQUETA_UNIDAD } from '../../shared/formato';

type CampoProducto =
  | 'codigo'
  | 'nombre'
  | 'departamentoId'
  | 'unidad'
  | 'costo'
  | 'precio'
  | 'caducaEn'
  | 'existenciaInicial';

/** Alta y edición de un producto. Sin `id` es alta; con `id` (ruta /productos/:id) es edición. */
@Component({
  selector: 'app-producto-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="flex max-w-[760px] flex-col gap-6">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-[28px] font-bold">{{ titulo() }}</h1>
        <a
          routerLink="/productos"
          class="inline-flex h-11 items-center rounded-control border border-borde-fuerte bg-superficie px-4 font-semibold text-texto no-underline"
          >Volver a productos</a
        >
      </header>

      @if (cargando()) {
        <p class="text-texto-suave">Cargando producto…</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="guardar()" class="flex flex-col gap-6" novalidate>
          <section
            aria-labelledby="titulo-datos"
            class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <h2 id="titulo-datos" class="mb-4 text-xl font-bold">Datos del producto</h2>
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="flex flex-col gap-1.5">
                <label for="producto-codigo" class="font-semibold">Código de barras</label>
                <input
                  id="producto-codigo"
                  formControlName="codigo"
                  class="h-11 rounded-control border border-borde-fuerte px-3 font-mono"
                  aria-describedby="producto-codigo-ayuda producto-codigo-error"
                  autocomplete="off"
                />
                <span id="producto-codigo-ayuda" class="text-sm text-texto-suave"
                  >Vacío para asignar un código interno.</span
                >
                @if (mensaje('codigo'); as texto) {
                  <span id="producto-codigo-error" class="text-sm text-marca-oscura">{{
                    texto
                  }}</span>
                }
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="producto-nombre" class="font-semibold">Nombre</label>
                <input
                  id="producto-nombre"
                  formControlName="nombre"
                  class="h-11 rounded-control border border-borde-fuerte px-3"
                  aria-describedby="producto-nombre-error"
                  autocomplete="off"
                />
                @if (mensaje('nombre'); as texto) {
                  <span id="producto-nombre-error" class="text-sm text-marca-oscura">{{
                    texto
                  }}</span>
                }
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="producto-departamento" class="font-semibold">Departamento</label>
                <select
                  id="producto-departamento"
                  formControlName="departamentoId"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                >
                  <option value="">Sin departamento</option>
                  @for (departamento of departamentos(); track departamento.id) {
                    <option [value]="departamento.id">{{ departamento.nombre }}</option>
                  }
                </select>
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="producto-unidad" class="font-semibold">Unidad de venta</label>
                <select
                  id="producto-unidad"
                  formControlName="unidad"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                  aria-describedby="producto-unidad-ayuda"
                >
                  @for (unidad of unidades; track unidad) {
                    <option [value]="unidad">{{ etiquetaUnidad[unidad] }}</option>
                  }
                </select>
                <span id="producto-unidad-ayuda" class="text-sm text-texto-suave">
                  @if (unidadBloqueada()) {
                    No se puede cambiar mientras haya existencias.
                  } @else {
                    La venta a granel usa gramos o mililitros.
                  }
                </span>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="titulo-precios"
            class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <h2 id="titulo-precios" class="mb-4 text-xl font-bold">Precio y caducidad</h2>
            <div class="grid gap-4 sm:grid-cols-3">
              <div class="flex flex-col gap-1.5">
                <label for="producto-costo" class="font-semibold"
                  >Costo por kilo o litro (pesos)</label
                >
                <input
                  id="producto-costo"
                  formControlName="costo"
                  type="number"
                  min="0"
                  step="0.000001"
                  inputmode="decimal"
                  class="h-11 rounded-control border border-borde-fuerte px-3"
                  aria-describedby="producto-costo-error"
                />
                @if (mensaje('costo'); as texto) {
                  <span id="producto-costo-error" class="text-sm text-marca-oscura">{{
                    texto
                  }}</span>
                }
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="producto-precio" class="font-semibold"
                  >Precio por kilo o litro (pesos)</label
                >
                <input
                  id="producto-precio"
                  formControlName="precio"
                  type="number"
                  min="0"
                  step="0.01"
                  inputmode="decimal"
                  class="h-11 rounded-control border border-borde-fuerte px-3"
                  aria-describedby="producto-precio-error"
                />
                @if (mensaje('precio'); as texto) {
                  <span id="producto-precio-error" class="text-sm text-marca-oscura">{{
                    texto
                  }}</span>
                }
              </div>

              <div class="flex flex-col gap-1.5">
                <label for="producto-caduca" class="font-semibold">Fecha de caducidad</label>
                <input
                  id="producto-caduca"
                  formControlName="caducaEn"
                  type="date"
                  class="h-11 rounded-control border border-borde-fuerte px-3"
                />
              </div>
            </div>
          </section>

          @if (!editando()) {
            <section
              aria-labelledby="titulo-existencia"
              class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            >
              <h2 id="titulo-existencia" class="mb-4 text-xl font-bold">Existencia inicial</h2>
              <div class="flex max-w-sm flex-col gap-1.5">
                <label for="producto-existencia" class="font-semibold"
                  >Cantidad en {{ unidadActual() }}</label
                >
                <input
                  id="producto-existencia"
                  formControlName="existenciaInicial"
                  type="number"
                  min="0"
                  step="1"
                  inputmode="numeric"
                  class="h-11 rounded-control border border-borde-fuerte px-3"
                  aria-describedby="producto-existencia-error"
                />
                @if (mensaje('existenciaInicial'); as texto) {
                  <span id="producto-existencia-error" class="text-sm text-marca-oscura">{{
                    texto
                  }}</span>
                }
              </div>
            </section>
          }

          @if (error(); as mensaje) {
            <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
              {{ mensaje }}
            </p>
          }

          <div class="flex justify-end gap-3">
            <a
              routerLink="/productos"
              class="inline-flex h-14 items-center rounded-control border border-borde-fuerte px-6 text-lg font-semibold text-texto no-underline"
              >Cancelar</a
            >
            <button
              type="submit"
              [disabled]="enviando()"
              class="h-14 rounded-control bg-marca px-6 text-lg font-bold text-white"
            >
              {{ editando() ? 'Guardar cambios' : 'Dar de alta' }}
            </button>
          </div>
        </form>
      }
    </section>
  `,
})
export class ProductoFormulario implements OnInit {
  /** Parámetro de ruta. Ausente en el alta. */
  readonly id = input<string>();

  private readonly productos = inject(ProductosService);
  private readonly router = inject(Router);

  protected readonly unidades = UNIDADES_MEDIDA;
  protected readonly etiquetaUnidad = ETIQUETA_UNIDAD;
  protected readonly editando = computed(() => this.id() !== undefined);
  protected readonly titulo = computed(() =>
    this.editando() ? 'Editar producto' : 'Nuevo producto',
  );
  protected readonly cargando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly departamentos = signal<readonly Departamento[]>([]);
  protected readonly unidadBloqueada = signal(false);
  protected readonly unidadActual = signal<UnidadMedida>('g');

  private productoId: number | null = null;

  protected readonly form = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(LONGITUD_MAX_CODIGO)],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LONGITUD_MAX_NOMBRE)],
    }),
    departamentoId: new FormControl('', { nonNullable: true }),
    unidad: new FormControl<UnidadMedida>('g', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    costo: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)],
    }),
    precio: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)],
    }),
    caducaEn: new FormControl('', { nonNullable: true }),
    existenciaInicial: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
  });

  async ngOnInit(): Promise<void> {
    this.form.controls.unidad.valueChanges.subscribe((valor) => this.unidadActual.set(valor));
    const dep = await this.productos.listarDepartamentos();
    if (dep.ok) this.departamentos.set(dep.data);

    if (this.editando()) await this.cargarProducto();
  }

  /** Mensaje del primer error del campo, solo después de que el usuario interactúa con él. */
  protected mensaje(campo: CampoProducto): string | null {
    const control = this.form.controls[campo];
    if (!control.touched || !control.errors) return null;
    if (control.errors['required']) return 'Este dato es obligatorio.';
    if (control.errors['maxlength']) return 'Es demasiado largo.';
    if (control.errors['min']) return 'No puede ser negativo.';
    return null;
  }

  protected async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const valor = this.form.getRawValue();
    const datos: ProductoDatos = {
      codigo: valor.codigo.trim() || null,
      nombre: valor.nombre.trim(),
      departamentoId: valor.departamentoId ? Number(valor.departamentoId) : null,
      costo: valor.costo ?? 0,
      precioCentavos: Math.round((valor.precio ?? 0) * 100),
      unidad: valor.unidad,
      caducaEn: valor.caducaEn || null,
    };

    this.enviando.set(true);
    this.error.set(null);
    const resultado =
      this.productoId === null
        ? await this.productos.crear({ ...datos, existenciaInicial: valor.existenciaInicial ?? 0 })
        : await this.productos.actualizar(this.productoId, datos);
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    await this.router.navigateByUrl('/productos');
  }

  private async cargarProducto(): Promise<void> {
    const id = Number(this.id());
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('El producto no es válido.');
      return;
    }

    this.cargando.set(true);
    const resultado = await this.productos.obtener(id);
    this.cargando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.productoId = id;
    this.rellenar(resultado.data);
  }

  private rellenar(producto: Producto): void {
    this.unidadBloqueada.set(producto.existencia > 0);
    if (producto.existencia > 0) this.form.controls.unidad.disable();

    this.form.patchValue({
      codigo: producto.codigoInterno ? '' : producto.codigo,
      nombre: producto.nombre,
      departamentoId: producto.departamentoId === null ? '' : String(producto.departamentoId),
      unidad: producto.unidad,
      costo: Number((producto.costoMicros / 1_000_000).toFixed(6)),
      precio: producto.precioCentavos / 100,
      caducaEn: producto.caducaEn ?? '',
    });
    this.unidadActual.set(producto.unidad);
  }
}
