import { Component, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LONGITUD_MAX_MOTIVO } from '../../../../shared/reglas/producto';
import type { Producto, RegistrarMovimientoInput } from '../../../../shared/types/pos-api';
import { InventarioService } from '../../core/inventario/inventario.service';

/**
 * Registra una entrada (suma) o un ajuste (suma o resta) con su motivo (INV-02).
 * Emite el producto con su nueva existencia cuando el movimiento se guarda.
 */
@Component({
  selector: 'app-movimiento-form',
  imports: [ReactiveFormsModule],
  template: `
    <form
      [formGroup]="form"
      (ngSubmit)="guardar()"
      class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
      novalidate
    >
      <h2 class="m-0 text-lg font-bold">Registrar movimiento</h2>

      <fieldset class="flex flex-wrap gap-4 border-0 p-0">
        <legend class="mb-2 font-semibold">Tipo</legend>
        <label class="flex h-11 items-center gap-2">
          <input type="radio" formControlName="tipo" value="entrada" class="size-5" />
          <span>Entrada (compra o recepción)</span>
        </label>
        <label class="flex h-11 items-center gap-2">
          <input type="radio" formControlName="tipo" value="ajuste" class="size-5" />
          <span>Ajuste (corrección)</span>
        </label>
      </fieldset>

      <div class="grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1.5">
          <label for="movimiento-cantidad" class="font-semibold"
            >Cantidad en {{ producto().unidad }}</label
          >
          <input
            id="movimiento-cantidad"
            formControlName="cantidad"
            type="number"
            step="1"
            inputmode="numeric"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            aria-describedby="movimiento-cantidad-ayuda movimiento-cantidad-error"
          />
          <span id="movimiento-cantidad-ayuda" class="text-sm text-texto-suave">
            @if (form.controls.tipo.value === 'ajuste') {
              Usa un número negativo para restar.
            } @else {
              Debe ser mayor que cero.
            }
          </span>
          @if (mensajeCantidad(); as texto) {
            <span id="movimiento-cantidad-error" class="text-sm text-marca-oscura">{{
              texto
            }}</span>
          }
        </div>

        @if (form.controls.tipo.value === 'entrada') {
          <div class="flex flex-col gap-1.5">
            <label for="movimiento-caduca" class="font-semibold"
              >Fecha de caducidad (opcional)</label
            >
            <input
              id="movimiento-caduca"
              formControlName="caducaEn"
              type="date"
              class="h-11 rounded-control border border-borde-fuerte px-3"
            />
          </div>
        }

        <div class="flex flex-col gap-1.5 sm:col-span-2">
          <label for="movimiento-motivo" class="font-semibold">Motivo</label>
          <input
            id="movimiento-motivo"
            formControlName="motivo"
            class="h-11 rounded-control border border-borde-fuerte px-3"
            aria-describedby="movimiento-motivo-error"
            autocomplete="off"
            placeholder="Por ejemplo: compra a proveedor, conteo físico, caducó"
          />
          @if (form.controls.motivo.touched && form.controls.motivo.invalid) {
            <span id="movimiento-motivo-error" class="text-sm text-marca-oscura"
              >Escribe el motivo del movimiento.</span
            >
          }
        </div>
      </div>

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
          Guardar movimiento
        </button>
      </div>
    </form>
  `,
})
export class MovimientoForm {
  readonly producto = input.required<Producto>();
  readonly registrado = output<Producto>();

  private readonly inventario = inject(InventarioService);

  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    tipo: new FormControl<'entrada' | 'ajuste'>('entrada', { nonNullable: true }),
    cantidad: new FormControl<number | null>(null, { validators: [Validators.required] }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LONGITUD_MAX_MOTIVO)],
    }),
    caducaEn: new FormControl('', { nonNullable: true }),
  });

  protected mensajeCantidad(): string | null {
    const control = this.form.controls.cantidad;
    if (!control.touched) return null;
    if (control.errors?.['required']) return 'Escribe la cantidad.';
    const cantidad = control.value ?? 0;
    if (!Number.isInteger(cantidad)) return 'La cantidad debe ser un número entero.';
    if (this.form.controls.tipo.value === 'entrada' && cantidad <= 0)
      return 'La entrada debe ser mayor que cero.';
    if (cantidad === 0) return 'El ajuste no puede ser cero.';
    return null;
  }

  protected async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.mensajeCantidad()) return;

    const valor = this.form.getRawValue();
    const entrada: RegistrarMovimientoInput = {
      productoId: this.producto().id,
      tipo: valor.tipo,
      cantidad: valor.cantidad ?? 0,
      motivo: valor.motivo.trim(),
      caducaEn: valor.tipo === 'entrada' && valor.caducaEn ? valor.caducaEn : null,
    };

    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.inventario.registrar(entrada);
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.form.reset({ tipo: valor.tipo, cantidad: null, motivo: '', caducaEn: '' });
    this.registrado.emit(resultado.data);
  }
}
