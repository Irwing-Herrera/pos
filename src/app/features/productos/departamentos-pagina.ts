import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type { Departamento } from '../../../../shared/types/pos-api';
import { ProductosService } from '../../core/productos/productos.service';

@Component({
  selector: 'app-departamentos-pagina',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="flex max-w-[720px] flex-col gap-5">
      <header class="flex flex-wrap items-center justify-between gap-3">
        <h1 class="text-[28px] font-bold">Departamentos</h1>
        <a
          routerLink=".."
          class="inline-flex h-11 items-center rounded-control border border-borde-fuerte bg-superficie px-4 font-semibold text-texto no-underline"
          >Volver a productos</a
        >
      </header>

      <form
        (submit)="$event.preventDefault(); crear()"
        class="flex flex-wrap items-start gap-3"
        novalidate
      >
        <div class="flex min-w-64 flex-1 flex-col gap-1.5">
          <label for="nuevo-departamento" class="font-semibold">Nombre del departamento</label>
          <input
            id="nuevo-departamento"
            [formControl]="nombre"
            class="h-11 rounded-control border border-borde-fuerte bg-superficie px-3"
            aria-describedby="nuevo-departamento-error"
            autocomplete="off"
          />
          @if (nombre.invalid && nombre.touched) {
            <span id="nuevo-departamento-error" class="text-sm text-marca-oscura"
              >Escribe el nombre del departamento.</span
            >
          }
        </div>
        <button
          type="submit"
          class="mt-[26px] h-11 rounded-control bg-marca px-5 font-bold text-white"
        >
          Agregar
        </button>
      </form>

      @if (error(); as mensaje) {
        <p role="alert" class="m-0 rounded-control bg-marca-suave p-3 text-marca-oscura">
          {{ mensaje }}
        </p>
      }

      <ul class="m-0 flex list-none flex-col gap-2 p-0" aria-label="Departamentos registrados">
        @for (departamento of departamentos(); track departamento.id) {
          <li
            class="rounded-control bg-superficie px-4 py-3 font-semibold shadow-[0_1px_3px_rgba(31,32,36,0.07)]"
          >
            {{ departamento.nombre }}
          </li>
        } @empty {
          <li class="text-texto-suave">Todavía no hay departamentos.</li>
        }
      </ul>
    </section>
  `,
})
export class DepartamentosPagina {
  private readonly productos = inject(ProductosService);

  protected readonly nombre = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(60)],
  });
  protected readonly departamentos = signal<readonly Departamento[]>([]);
  protected readonly error = signal<string | null>(null);

  constructor() {
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    const resultado = await this.productos.listarDepartamentos();
    if (resultado.ok) this.departamentos.set(resultado.data);
    else this.error.set(resultado.error.mensaje);
  }

  protected async crear(): Promise<void> {
    this.nombre.markAsTouched();
    if (this.nombre.invalid) return;

    const resultado = await this.productos.crearDepartamento(this.nombre.value.trim());
    if (!resultado.ok) {
      this.error.set(resultado.error.mensaje);
      return;
    }
    this.error.set(null);
    this.nombre.reset('');
    await this.cargar();
  }
}
