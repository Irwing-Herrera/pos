import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LONGITUD_MAX_MOTIVO } from '../../../../shared/reglas/producto';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import type { MovimientoCaja } from '../../../../shared/types/pos-api';
import { CajaService } from '../../core/caja/caja.service';
import { SessionService } from '../../core/session/session.service';
import { formatoPesos, pesosACentavos } from '../../shared/formato';

/** Entradas y retiros de efectivo del turno abierto (CAJ-02). El retiro de un cajero pide PIN de administrador (USU-03). */
@Component({
  selector: 'app-movimientos-caja',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="flex flex-col gap-6">
      <header>
        <h1 class="text-[28px] font-bold">Movimientos de caja</h1>
        <p class="mt-1 text-texto-suave">Entradas y retiros de efectivo del turno abierto.</p>
      </header>

      @if (!session.turnoAbierto()) {
        <p class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
          No hay un turno abierto.
          <a routerLink="/caja/apertura" class="font-semibold">Abrir turno</a>
        </p>
      } @else {
        <div class="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <form
            [formGroup]="form"
            (ngSubmit)="guardar()"
            class="flex h-fit flex-col gap-4 rounded-tarjeta bg-superficie p-5 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            novalidate
          >
            <fieldset class="flex flex-wrap gap-4 border-0 p-0">
              <legend class="mb-2 font-semibold">Tipo</legend>
              <label class="flex h-11 items-center gap-2">
                <input type="radio" formControlName="tipo" value="entrada" class="size-5" />
                <span>Entrada de efectivo</span>
              </label>
              <label class="flex h-11 items-center gap-2">
                <input type="radio" formControlName="tipo" value="retiro" class="size-5" />
                <span>Retiro de efectivo</span>
              </label>
            </fieldset>

            <div class="flex flex-col gap-1.5">
              <label for="movimiento-importe" class="font-semibold">Importe (pesos)</label>
              <input
                id="movimiento-importe"
                formControlName="importe"
                type="number"
                min="0"
                step="0.01"
                inputmode="decimal"
                class="h-12 rounded-control border border-borde-fuerte px-3 text-lg"
                aria-describedby="movimiento-importe-error"
              />
              @if (form.controls.importe.touched && form.controls.importe.invalid) {
                <span id="movimiento-importe-error" class="text-sm text-marca-oscura"
                  >Escribe un importe mayor que cero.</span
                >
              }
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="movimiento-motivo" class="font-semibold">Motivo</label>
              <input
                id="movimiento-motivo"
                formControlName="motivo"
                class="h-11 rounded-control border border-borde-fuerte px-3"
                aria-describedby="movimiento-motivo-error"
                autocomplete="off"
              />
              @if (form.controls.motivo.touched && form.controls.motivo.invalid) {
                <span id="movimiento-motivo-error" class="text-sm text-marca-oscura"
                  >Escribe el motivo.</span
                >
              }
            </div>

            @if (pinRequerido()) {
              <div class="flex flex-col gap-1.5 rounded-control bg-aviso-suave p-3">
                <label for="movimiento-pin" class="font-semibold text-aviso"
                  >PIN de un administrador ({{ longitudPin }} dígitos)</label
                >
                <input
                  id="movimiento-pin"
                  formControlName="pin"
                  type="password"
                  inputmode="numeric"
                  maxlength="{{ longitudPin }}"
                  autocomplete="off"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                  aria-describedby="movimiento-pin-ayuda"
                />
                <span id="movimiento-pin-ayuda" class="text-sm text-aviso"
                  >Un retiro de cajero necesita autorización de un administrador.</span
                >
              </div>
            }

            @if (error(); as mensaje) {
              <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
                {{ mensaje }}
              </p>
            }

            <button
              type="submit"
              [disabled]="enviando()"
              class="h-12 rounded-control bg-marca px-5 font-bold text-white"
            >
              Registrar movimiento
            </button>
          </form>

          <div
            class="overflow-x-auto rounded-tarjeta bg-superficie shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <table class="w-full border-collapse text-left">
              <caption class="p-3 text-left font-bold">
                Movimientos de este turno
              </caption>
              <thead class="bg-fondo text-sm text-texto-suave">
                <tr>
                  <th scope="col" class="p-3 font-semibold">Hora</th>
                  <th scope="col" class="p-3 font-semibold">Tipo</th>
                  <th scope="col" class="p-3 text-right font-semibold">Importe</th>
                  <th scope="col" class="p-3 font-semibold">Motivo</th>
                  <th scope="col" class="p-3 font-semibold">Registró</th>
                  <th scope="col" class="p-3 font-semibold">Autorizó</th>
                </tr>
              </thead>
              <tbody>
                @for (movimiento of movimientos(); track movimiento.id) {
                  <tr class="border-t border-borde">
                    <td class="p-3 text-sm">{{ movimiento.creadoEn }}</td>
                    <td class="p-3">{{ movimiento.tipo === 'entrada' ? 'Entrada' : 'Retiro' }}</td>
                    <td class="p-3 text-right">{{ formatoPesos(movimiento.importeCentavos) }}</td>
                    <td class="p-3">{{ movimiento.motivo }}</td>
                    <td class="p-3 text-texto-suave">{{ movimiento.usuarioNombre }}</td>
                    <td class="p-3 text-texto-suave">
                      {{ movimiento.autorizadoPorNombre ?? '—' }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="p-6 text-center text-texto-suave">
                      Todavía no hay movimientos en este turno.
                    </td>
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
export class MovimientosCaja {
  protected readonly session = inject(SessionService);
  private readonly caja = inject(CajaService);

  protected readonly formatoPesos = formatoPesos;
  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly movimientos = signal<readonly MovimientoCaja[]>([]);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    tipo: new FormControl<'entrada' | 'retiro'>('entrada', { nonNullable: true }),
    importe: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(LONGITUD_MAX_MOTIVO)],
    }),
    pin: new FormControl('', { nonNullable: true }),
  });

  /** Un cajero que retira necesita PIN de administrador. Un administrador no. */
  protected readonly pinRequerido = computed(
    () => this.form.controls.tipo.value === 'retiro' && this.session.usuario()?.rol === 'cajero',
  );

  constructor() {
    void this.cargar();
  }

  protected async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (
      this.form.invalid ||
      (this.pinRequerido() && this.form.controls.pin.value.length !== LONGITUD_PIN)
    ) {
      if (this.pinRequerido() && this.form.controls.pin.value.length !== LONGITUD_PIN) {
        this.error.set(`El PIN de administrador debe tener ${LONGITUD_PIN} dígitos.`);
      }
      return;
    }

    const valor = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.caja.registrarMovimiento({
      tipo: valor.tipo,
      importeCentavos: pesosACentavos(valor.importe ?? 0),
      motivo: valor.motivo.trim(),
      pinAdministrador: this.pinRequerido() ? valor.pin : null,
    });
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.form.reset({ tipo: valor.tipo, importe: null, motivo: '', pin: '' });
    await this.cargar();
  }

  private async cargar(): Promise<void> {
    if (!this.session.turnoAbierto()) return;
    const resultado = await this.caja.movimientos();
    if (resultado.ok) this.movimientos.set(resultado.data);
    else this.error.set(resultado.error.mensaje);
  }
}
