/** Nombres de canales IPC. Única fuente de verdad para main y preload. */
export const IPC = {
  ventasCrear: 'ventas:crear',
  instalacionEstado: 'instalacion:estado',
  instalacionCrear: 'instalacion:crear',
  sesionUsuariosActivos: 'sesion:usuarios-activos',
  sesionIniciar: 'sesion:iniciar',
  sesionActual: 'sesion:actual',
  sesionCerrar: 'sesion:cerrar',
  tiendaObtener: 'tienda:obtener',
  tiendaGuardar: 'tienda:guardar',
} as const;
