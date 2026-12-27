import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import {
  TOLERANCIA_CORTE_CENTAVOS,
  requiereAutorizacionCorte,
} from '../../../../shared/reglas/caja';
import type { CorteCerrado, CortePrevio } from '../../../../shared/types/pos-api';
import { CajaService } from '../../core/caja/caja.service';
import { SessionService } from '../../core/session/session.service';
import { formatoPesos, pesosACentavos, textoDiferencia } from '../../shared/formato';
import { CortesDelDia } from './cortes-del-dia';

/** Corte de turno (CAJ-03, CAJ-04): efectivo esperado contra contado, con tolerancia de $50. */
@Component({
  selector: 'app-corte-caja',
  imports: [ReactiveFormsModule, RouterLink, CortesDelDia],
  template: `
    <section class="flex flex-col gap-6">
      <header>
        <h1 class="text-[28px] font-bold">Corte de caja</h1>
        <p class="mt-1 text-texto-suave">
          Cuenta el efectivo de la caja y captura el importe contado.
        </p>
      </header>

      @if (cierre(); as resultado) {
        <div
          role="status"
          class="flex max-w-[640px] flex-col gap-3 rounded-tarjeta bg-exito-suave p-6"
        >
          <h2 class="m-0 text-xl font-bold text-exito">Turno cerrado</h2>
          <dl class="m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1">
            <dt>Esperado</dt>
            <dd class="m-0">{{ formatoPesos(resultado.esperadoCentavos) }}</dd>
            <dt>Contado</dt>
            <dd class="m-0">{{ formatoPesos(resultado.contadoCentavos) }}</dd>
            <dt>Diferencia</dt>
            <dd class="m-0 font-semibold">{{ textoDiferencia(resultado.diferenciaCentavos) }}</dd>
            @if (resultado.autorizadoPorNombre; as autorizo) {
              <dt>Autorizó</dt>
              <dd class="m-0">{{ autorizo }}</dd>
            }
          </dl>
          <p class="m-0">
            <a routerLink="/caja/apertura" class="font-semibold">Abrir un nuevo turno</a>
          </p>
        </div>
      } @else if (previo(); as corte) {
        <div class="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div
            class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            <h2 class="m-0 text-xl font-bold">Turno de {{ corte.turno.usuarioNombre }}</h2>
            <dl class="m-0 grid grid-cols-[1fr_max-content] gap-x-6 gap-y-2">
              <dt class="text-texto-suave">Fondo inicial</dt>
              <dd class="m-0 text-right">{{ formatoPesos(corte.turno.fondoCentavos) }}</dd>
              <dt class="text-texto-suave">Ventas en efectivo</dt>
              <dd class="m-0 text-right">{{ formatoPesos(corte.ventasCentavos) }}</dd>
              <dt class="text-texto-suave">Entradas</dt>
              <dd class="m-0 text-right">{{ formatoPesos(corte.entradasCentavos) }}</dd>
              <dt class="text-texto-suave">Retiros</dt>
              <dd class="m-0 text-right">−{{ formatoPesos(corte.retirosCentavos) }}</dd>
              <dt class="text-texto-suave">Devoluciones (ventas canceladas)</dt>
              <dd class="m-0 text-right">−{{ formatoPesos(corte.devolucionesCentavos) }}</dd>
              <dt class="border-t border-borde pt-2 font-bold">Efectivo esperado</dt>
              <dd class="m-0 border-t border-borde pt-2 text-right text-lg font-bold">
                {{ formatoPesos(corte.esperadoCentavos) }}
              </dd>
            </dl>
          </div>

          <form
            [formGroup]="form"
            (ngSubmit)="cerrar()"
            class="flex flex-col gap-4 rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
            novalidate
          >
            <div class="flex max-w-sm flex-col gap-1.5">
              <label for="corte-contado" class="font-semibold">Efectivo contado (pesos)</label>
              <input
                id="corte-contado"
                formControlName="contado"
                type="number"
                min="0"
                step="0.01"
                inputmode="decimal"
                class="h-12 rounded-control border border-borde-fuerte px-3 text-lg"
                aria-describedby="corte-contado-ayuda"
              />
              <span id="corte-contado-ayuda" aria-live="polite" class="text-sm text-texto-suave">{{
                textoDiferenciaActual()
              }}</span>
              @if (form.controls.contado.touched && form.controls.contado.invalid) {
                <span class="text-sm text-marca-oscura">Escribe el efectivo contado.</span>
              }
            </div>

            @if (pinRequerido()) {
              <div class="flex max-w-sm flex-col gap-1.5 rounded-control bg-aviso-suave p-3">
                <label for="corte-pin" class="font-semibold text-aviso"
                  >PIN de un administrador ({{ longitudPin }} dígitos)</label
                >
                <input
                  id="corte-pin"
                  formControlName="pin"
                  type="password"
                  inputmode="numeric"
                  maxlength="{{ longitudPin }}"
                  autocomplete="off"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                  aria-describedby="corte-pin-ayuda"
                />
                <span id="corte-pin-ayuda" class="text-sm text-aviso"
                  >La diferencia es mayor a {{ formatoPesos(tolerancia) }} y necesita
                  autorización.</span
                >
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
                class="h-14 rounded-control bg-marca px-6 text-lg font-bold text-white"
              >
                Cerrar turno
              </button>
            </div>
          </form>
        </div>
      } @else {
        <p class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
          No hay un turno abierto para hacer corte.
          <a routerLink="/caja/apertura" class="font-semibold">Abrir turno</a>
        </p>
      }

      <app-cortes-del-dia [actualizar]="cierre()?.turnoId ?? 0" />
    </section>
  `,
})
export class CorteCaja {
  private readonly caja = inject(CajaService);
  protected readonly session = inject(SessionService);

  protected readonly formatoPesos = formatoPesos;
  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly tolerancia = TOLERANCIA_CORTE_CENTAVOS;
  protected readonly previo = signal<CortePrevio | null>(null);
  protected readonly cierre = signal<CorteCerrado | null>(null);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    contado: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0)],
    }),
    pin: new FormControl('', { nonNullable: true }),
  });

  private readonly contadoCentavos = signal<number | null>(null);

  /** La diferencia se calcula en la interfaz para avisar antes de cerrar; Electron vuelve a validarla. */
  private readonly diferenciaCentavos = computed(() => {
    const contado = this.contadoCentavos();
    const esperado = this.previo()?.esperadoCentavos;
    return contado === null || esperado === undefined ? null : contado - esperado;
  });

  /** Solo un cajero necesita PIN: el administrador se autoriza a sí mismo. */
  protected readonly pinRequerido = computed(() => {
    const diferencia = this.diferenciaCentavos();
    return (
      diferencia !== null &&
      requiereAutorizacionCorte(diferencia) &&
      this.session.usuario()?.rol === 'cajero'
    );
  });

  constructor() {
    this.form.controls.contado.valueChanges.subscribe((valor) =>
      this.contadoCentavos.set(valor === null ? null : pesosACentavos(valor)),
    );
    void this.cargar();
  }

  protected textoDiferenciaActual(): string {
    const diferencia = this.diferenciaCentavos();
    return diferencia === null
      ? 'Captura el efectivo contado para ver la diferencia.'
      : textoDiferencia(diferencia);
  }

  protected readonly textoDiferencia = textoDiferencia;

  protected async cerrar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.controls.contado.invalid) return;
    if (this.pinRequerido() && this.form.controls.pin.value.length !== LONGITUD_PIN) {
      this.error.set(`El PIN de administrador debe tener ${LONGITUD_PIN} dígitos.`);
      return;
    }

    this.enviando.set(true);
    this.error.set(null);
    const resultado = await this.caja.cerrarCorte({
      contadoCentavos: pesosACentavos(this.form.controls.contado.value ?? 0),
      pinAdministrador: this.pinRequerido() ? this.form.controls.pin.value : null,
    });
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.cierre.set(resultado.data);
    this.previo.set(null);
    await this.session.refrescarTurno();
  }

  private async cargar(): Promise<void> {
    if (!this.session.turnoAbierto()) return;
    const resultado = await this.caja.corte();
    if (resultado.ok) this.previo.set(resultado.data);
    else this.error.set(resultado.error.mensaje);
  }
}
