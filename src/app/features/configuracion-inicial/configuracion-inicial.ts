import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { LONGITUD_PIN } from '../../../../shared/reglas/credenciales';
import { InstalacionService } from '../../core/instalacion/instalacion.service';
import { SessionService } from '../../core/session/session.service';
import { campoTexto, pinesCoinciden, validarPin, validarUsuario, ErrorCampo } from './validadores';

@Component({
  selector: 'app-configuracion-inicial',
  imports: [ReactiveFormsModule],
  template: `
    <main class="mx-auto flex min-h-dvh max-w-[720px] flex-col gap-6 p-8">
      <header>
        <h1 class="text-[28px] font-bold">Prepara tu punto de venta</h1>
        <p class="mt-1 text-texto-suave">Solo se hace una vez. Todo se guarda en esta computadora y puedes cambiarlo después en Configuración.</p>
      </header>

      <form [formGroup]="form" (ngSubmit)="guardar()" class="flex flex-col gap-6" novalidate>
        <section formGroupName="tienda" aria-labelledby="titulo-tienda" class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
          <h2 id="titulo-tienda" class="mb-4 text-xl font-bold">1. Datos de la tienda</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            @for (campo of camposTienda; track campo.nombre) {
              <div class="flex flex-col gap-1.5">
                <label [for]="'tienda-' + campo.nombre" class="font-semibold">{{ campo.etiqueta }}</label>
                <input
                  [id]="'tienda-' + campo.nombre"
                  [formControlName]="campo.nombre"
                  [attr.aria-describedby]="'tienda-' + campo.nombre + '-error'"
                  class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
                  autocomplete="off"
                />
                @if (mensaje(form.controls.tienda.controls[campo.nombre]); as texto) {
                  <span [id]="'tienda-' + campo.nombre + '-error'" class="text-sm text-marca-oscura">{{ texto }}</span>
                }
              </div>
            }
          </div>
        </section>

        <section formGroupName="administrador" aria-labelledby="titulo-admin" class="rounded-tarjeta bg-superficie p-6 shadow-[0_1px_3px_rgba(31,32,36,0.07)]">
          <h2 id="titulo-admin" class="mb-4 text-xl font-bold">2. Primer administrador</h2>
          <p class="mb-4 text-texto-suave">Tendrá acceso a todo.</p>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5 sm:col-span-2">
              <label for="admin-nombre" class="font-semibold">Nombre completo</label>
              <input id="admin-nombre" formControlName="nombre" class="h-11 rounded-control border border-borde-fuerte px-3" aria-describedby="admin-nombre-error" autocomplete="off" />
              @if (mensaje(form.controls.administrador.controls.nombre); as texto) {
                <span id="admin-nombre-error" class="text-sm text-marca-oscura">{{ texto }}</span>
              }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="admin-usuario" class="font-semibold">Usuario</label>
              <input id="admin-usuario" formControlName="usuario" class="h-11 rounded-control border border-borde-fuerte px-3" aria-describedby="admin-usuario-error" autocomplete="off" />
              @if (mensaje(form.controls.administrador.controls.usuario); as texto) {
                <span id="admin-usuario-error" class="text-sm text-marca-oscura">{{ texto }}</span>
              }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="admin-pin" class="font-semibold">PIN de {{ longitudPin }} dígitos</label>
              <input id="admin-pin" formControlName="pin" inputmode="numeric" maxlength="{{ longitudPin }}" type="password" class="h-11 rounded-control border border-borde-fuerte px-3" aria-describedby="admin-pin-error" autocomplete="new-password" />
              @if (mensaje(form.controls.administrador.controls.pin); as texto) {
                <span id="admin-pin-error" class="text-sm text-marca-oscura">{{ texto }}</span>
              }
            </div>
            <div class="flex flex-col gap-1.5">
              <label for="admin-repetir" class="font-semibold">Repite el PIN</label>
              <input id="admin-repetir" formControlName="repetirPin" inputmode="numeric" maxlength="{{ longitudPin }}" type="password" class="h-11 rounded-control border border-borde-fuerte px-3" aria-describedby="admin-repetir-error" autocomplete="new-password" />
              @if (form.controls.administrador.hasError('pinesDistintos') && form.controls.administrador.controls.repetirPin.touched) {
                <span id="admin-repetir-error" class="text-sm text-marca-oscura">Los PIN no coinciden.</span>
              }
            </div>
          </div>
        </section>

        @if (error(); as mensaje) {
          <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">{{ mensaje }}</p>
        }

        <button
          type="submit"
          [disabled]="enviando()"
          class="h-14 self-end rounded-control bg-marca px-6 text-lg font-bold text-white"
        >Guardar y empezar</button>
      </form>
    </main>
  `,
})
export class ConfiguracionInicial {
  private readonly instalacion = inject(InstalacionService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);

  protected readonly longitudPin = LONGITUD_PIN;
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly camposTienda = [
    { nombre: 'nombre', etiqueta: 'Nombre de la tienda' },
    { nombre: 'telefono', etiqueta: 'Teléfono' },
    { nombre: 'direccion', etiqueta: 'Dirección' },
    { nombre: 'mensajeTicket', etiqueta: 'Mensaje al final del ticket' },
  ] as const;

  protected readonly form = new FormGroup({
    tienda: new FormGroup({
      nombre: new FormControl('', { nonNullable: true, validators: [campoTexto('el nombre de la tienda', 120)] }),
      telefono: new FormControl('', { nonNullable: true, validators: [campoTexto('el teléfono', 40)] }),
      direccion: new FormControl('', { nonNullable: true, validators: [campoTexto('la dirección', 200)] }),
      mensajeTicket: new FormControl('', { nonNullable: true, validators: [campoTexto('el mensaje del ticket', 120)] }),
    }),
    administrador: new FormGroup(
      {
        nombre: new FormControl('', { nonNullable: true, validators: [campoTexto('tu nombre completo', 120)] }),
        usuario: new FormControl('', { nonNullable: true, validators: [validarUsuario] }),
        pin: new FormControl('', { nonNullable: true, validators: [validarPin] }),
        repetirPin: new FormControl('', { nonNullable: true }),
      },
      { validators: pinesCoinciden },
    ),
  });

  /** Mensaje del primer error del campo, solo cuando el usuario ya interactuó con él. */
  protected mensaje(control: AbstractControl): string | null {
    const errores = control.errors as ErrorCampo | null;
    return control.touched && errores ? errores.mensaje : null;
  }

  protected async guardar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const { tienda, administrador } = this.form.getRawValue();
    this.enviando.set(true);
    this.error.set(null);

    const resultado = await this.instalacion.crear({
      tienda,
      administrador: {
        nombre: administrador.nombre,
        usuario: administrador.usuario,
        credencial: administrador.pin,
      },
    });
    this.enviando.set(false);

    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.session.establecer(resultado.data);
    await this.router.navigateByUrl('/reportes');
  }
}
