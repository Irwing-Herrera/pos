import { Component, input } from '@angular/core';
import type { Route } from '@angular/router';

/** Página provisional de una pantalla aún no implementada. */
@Component({
  selector: 'app-pagina-placeholder',
  template: `
    <h1>{{ titulo() }}</h1>
    <p class="p-4 bg-blue-600 text-white">Pendiente de implementación.</p>
  `,
})
export class PaginaPlaceholder {
  readonly titulo = input.required<string>();
}

/** Crea una ruta hoja con el título como dato (se enlaza a `titulo` por withComponentInputBinding). */
export function paginaPlaceholder(path: string, titulo: string): Route {
  return { path, component: PaginaPlaceholder, data: { titulo } };
}
