# Requisitos del sistema POS – v1 revisada

Sistema de punto de venta de escritorio para una tienda de abarrotes con **una sola caja**. Operación sin internet. Este documento es la referencia de diseño tras la revisión.

## 1. Decisiones de la revisión

| Tema | Decisión |
| --- | --- |
| Devoluciones (VEN-07) | Backlog. En la v1 solo hay cancelación completa. |
| Cancelación | Solo se cancelan ventas del turno abierto. Las ventas de turnos anteriores no se cancelan. |
| Báscula | El cajero siempre tiene báscula y escribe el peso. La lectura automática (EQU-05) queda en backlog. |
| Unidades de venta | Solo gramos y litros. Venta por pieza o caja (PRO-05) queda en backlog. |
| Impuestos | No se manejan IVA ni impuestos en la v1. Los precios no se desglosan. El ticket muestra subtotal y total. |
| Precisión | Totales en centavos enteros. Costo unitario con decimales suficientes para no perder precisión. Existencias en gramos o mililitros enteros. |
| Folios | Consecutivos y sin huecos. Una venta cancelada conserva su folio con estado «cancelada». El folio se asigna en la misma transacción que guarda la venta. |
| Turno | Una sola caja y un solo turno abierto. Al cambiar de cajero se hace corte. |
| Tolerancia de corte | $50. Una diferencia de hasta $50 no requiere autorización. Una diferencia mayor requiere PIN de administrador. |
| Permisos del cajero | Ve solo el corte de su turno y su historial de ventas. |
| Autorización de administrador | Se hace con el PIN de un administrador. Se registra quién autorizó y cuándo. |
| Seguridad | PIN y contraseñas con hash con sal. Nunca en texto plano. |
| Respaldos | Con la API de backup de SQLite, no copiando el archivo mientras está abierto. |
| Fiado y clientes | Backlog. En la v1, COB-02 solo bloquea pagos menores al total. |
| Caducidad | Por producto. La fecha se captura al dar de alta el producto y al registrar entradas. La alerta usa la fecha más próxima a vencer entre las existencias con fecha. |
| Recomendables sin etapa | Backlog. |

## 2. Alcance de la v1

La v1 incluye **34 requisitos indispensables**. Los demás pasan a backlog.

| Concepto | Cantidad |
| --- | --- |
| Requisitos en la v1 | 34 |
| Requisitos en backlog | 32 |
| Total de requisitos funcionales del documento original | 66 |

> **Pendiente de confirmar:** INV-07 (caducidad) figura como recomendable en el documento original. Se deja en backlog hasta confirmar si entra en la v1.

## 3. Usuarios y permisos

| Acción | Administrador | Cajero |
| --- | --- | --- |
| Vender, cobrar y reimprimir tickets | Sí | Sí |
| Abrir turno y hacer su corte | Sí | Sí |
| Ver su propio corte e historial de ventas | Sí | Sí |
| Registrar entradas de efectivo | Sí | Sí |
| Registrar retiros de efectivo | Sí | Autorización |
| Cancelar ventas del turno abierto | Sí | Autorización |
| Aplicar descuentos (backlog) | Sí | Autorización |
| Cambiar precios y productos | Sí | No |
| Ajustar inventario | Sí | No |
| Ver reportes generales | Sí | No |
| Administrar usuarios, configuración y respaldos | Sí | No |

«Autorización» significa que un administrador confirma la acción con su PIN en ese momento.

## 4. Requisitos funcionales

**v1** = entra en la primera versión. **Backlog** = se revisa después de probar la v1 en la tienda.

### Ventas

| ID | Requisito | Estado |
| --- | --- | --- |
| `VEN-01` | Agregar productos con lector de código de barras. | v1 |
| `VEN-02` | Buscar productos por nombre o código. | v1 |
| `VEN-03` | Cambiar la cantidad o quitar un artículo antes de cobrar. | v1 |
| `VEN-04` | Vender a granel por peso o por importe. El cajero escribe el peso leído en la báscula. | v1 |
| `VEN-05` | Mostrar en todo momento los artículos, el subtotal y el total. | v1 |
| `VEN-06` | Cancelar una venta completa del turno abierto. Queda marcada como cancelada y nunca se borra. | v1 |
| `VEN-07` | Devoluciones parciales. | Backlog |
| `VEN-08` | Venta en espera y recuperación. | Backlog |
| `VEN-09` | Descuentos por artículo o por venta. | Backlog |

### Cobro

| ID | Requisito | Estado |
| --- | --- | --- |
| `COB-01` | Cobrar en efectivo y calcular el cambio. | v1 |
| `COB-02` | No cerrar una venta con un pago menor al total. | v1 |
| `COB-03` | Pagos con tarjeta, transferencia y vales. | Backlog |
| `COB-04` | Dividir el pago entre varios métodos. | Backlog |

### Productos

| ID | Requisito | Estado |
| --- | --- | --- |
| `PRO-01` | Dar de alta, editar y desactivar productos. Un producto con ventas se desactiva, no se borra. | v1 |
| `PRO-02` | Guardar código, nombre, departamento, costo, precio, unidad de venta (gramos o litros) y fecha de caducidad al dar de alta. | v1 |
| `PRO-03` | Manejar productos sin código de barras mediante un código interno. | v1 |
| `PRO-04` | Impedir códigos duplicados. | v1 |
| `PRO-05` | Venta por pieza o por caja. | Backlog |
| `PRO-06` | Precio de mayoreo. | Backlog |
| `PRO-07` | Promociones con vigencia. | Backlog |
| `PRO-08` | Importar y exportar productos. | Backlog |

### Inventario

| ID | Requisito | Estado |
| --- | --- | --- |
| `INV-01` | Descontar existencias al completar una venta. | v1 |
| `INV-02` | Registrar entradas y ajustes con su motivo. Las entradas capturan la fecha de caducidad cuando aplique. | v1 |
| `INV-03` | Consultar el historial de movimientos de cada producto. | v1 |
| `INV-04` | Existencia mínima y aviso de agotamiento. | Backlog |
| `INV-05` | Mermas por daño, caducidad o robo. | Backlog |
| `INV-06` | Conteo físico y comparación. | Backlog |
| `INV-07` | Aviso de caducidad. Usa la fecha más próxima a vencer. | Backlog (confirmar) |

### Caja y turnos

| ID | Requisito | Estado |
| --- | --- | --- |
| `CAJ-01` | Abrir un turno con fondo inicial. Sin turno abierto no se puede vender. Solo hay un turno abierto a la vez. | v1 |
| `CAJ-02` | Registrar entradas y retiros de efectivo con su motivo. | v1 |
| `CAJ-03` | Corte de turno: efectivo esperado contra efectivo contado. Al cambiar de cajero se hace corte. | v1 |
| `CAJ-04` | Mostrar faltante o sobrante. Hasta $50 se acepta sin autorización. Más de $50 requiere PIN de administrador. Se conserva en el historial. | v1 |
| `CAJ-05` | Consultar el corte del día con todos sus turnos (administrador). El cajero ve solo el corte de su turno. | v1 |

### Usuarios y seguridad

| ID | Requisito | Estado |
| --- | --- | --- |
| `USU-01` | Iniciar sesión con usuario y PIN. | v1 |
| `USU-02` | Roles Administrador y Cajero con permisos distintos. | v1 |
| `USU-03` | Autorización con el PIN de un administrador para acciones restringidas. Se registra quién autorizó. | v1 |
| `USU-04` | Bitácora de acciones sensibles. | Backlog |
| `USU-05` | Bloqueo de pantalla por inactividad. | Backlog |

### Clientes y fiado (backlog)

| ID | Requisito | Estado |
| --- | --- | --- |
| `CLI-01` | Registrar clientes con nombre y teléfono. | Backlog |
| `CLI-02` | Vender a crédito. | Backlog |
| `CLI-03` | Registrar abonos e imprimir comprobante. | Backlog |
| `CLI-04` | Límite de crédito por cliente. | Backlog |
| `CLI-05` | Estado de cuenta y clientes con adeudo. | Backlog |

### Proveedores y compras (backlog)

| ID | Requisito | Estado |
| --- | --- | --- |
| `COM-01` | Registrar proveedores. | Backlog |
| `COM-02` | Registrar compras que aumenten existencias y actualicen costo. | Backlog |
| `COM-03` | Cuentas por pagar a proveedores. | Backlog |

### Reportes

| ID | Requisito | Estado |
| --- | --- | --- |
| `REP-01` | Ventas por día, por periodo, por cajero y por producto. | v1 |
| `REP-02` | Ventas por método de pago. | v1 |
| `REP-03` | Ganancia estimada con el costo vigente en cada venta. | Backlog |
| `REP-04` | Productos más vendidos y sin movimiento. | Backlog |
| `REP-05` | Valor del inventario a costo y a precio. | Backlog |
| `REP-06` | Exportar reportes a PDF o Excel. | Backlog |

### Equipos conectados

| ID | Requisito | Estado |
| --- | --- | --- |
| `EQU-01` | Lector de código de barras USB que funciona como teclado. | v1 |
| `EQU-02` | Impresora térmica de 58 u 80 mm. | v1 |
| `EQU-03` | Apertura del cajón al cobrar en efectivo. | v1 |
| `EQU-04` | Reimprimir el ticket de una venta anterior. | v1 |
| `EQU-05` | Lectura del peso desde la báscula. | Backlog |
| `EQU-06` | Etiquetas con precio y código de barras. | Backlog |

### Configuración y respaldo

| ID | Requisito | Estado |
| --- | --- | --- |
| `CFG-01` | Nombre, dirección, teléfono y mensaje del ticket. | v1 |
| `CFG-02` | Configurar impresora y cajón. | v1 |
| `CFG-03` | Respaldos automáticos con la API de backup de SQLite, en una ubicación distinta del disco principal. | v1 |
| `CFG-04` | Restaurar desde un respaldo. Solo administrador, con confirmación y registro. | v1 |
| `CFG-05` | Avisar si el último respaldo falló o es demasiado antiguo. | v1 |

### Extras (backlog)

| ID | Requisito | Estado |
| --- | --- | --- |
| `EXT-01` | Facturas CFDI. Requiere internet. | Backlog |
| `EXT-02` | Recargas y pago de servicios. Requiere internet. | Backlog |
| `EXT-03` | Consulta de ventas desde el celular. Requiere internet. | Backlog |

> **Nota:** si se activa EXT-01 (CFDI), habrá que volver a incluir impuestos en productos y en el ticket.

## 5. Requisitos no funcionales

| ID | Aspecto | Requisito |
| --- | --- | --- |
| `RNF-01` | Rapidez | Un producto escaneado aparece en la venta en menos de 0.5 segundos, con 10,000 productos. |
| `RNF-02` | Uso sin mouse | Una venta completa se puede hacer solo con lector y teclado. |
| `RNF-03` | Sin internet | Ventas, inventario, caja y reportes funcionan sin conexión. |
| `RNF-04` | Integridad | Venta, pago, folio e inventario se guardan juntos o no se guarda nada. |
| `RNF-05` | Recuperación | Tras un corte de luz, las ventas cobradas se conservan. |
| `RNF-06` | Seguridad | PIN y contraseñas con hash con sal y algoritmo lento (argon2id, bcrypt o scrypt). Nunca en texto plano. |
| `RNF-07` | Legibilidad | El total y el cambio se leen a un metro de distancia. |
| `RNF-08` | Fallas de impresora | Si la impresora falla, la venta se conserva y el ticket se puede reimprimir. |

Las metas numéricas (0.5 s, 10,000 productos) deben confirmarse con el equipo de la tienda.

## 6. Reglas de negocio

- Las ventas no se eliminan. Se cancelan solo si pertenecen al turno abierto, con usuario, fecha y motivo.
- Cada venta conserva el precio y el costo del momento en que se hizo.
- Todo cambio de existencias genera un movimiento de inventario.
- El dinero se guarda en centavos enteros. Los costos unitarios conservan decimales suficientes para no perder precisión. Las existencias se guardan en gramos o mililitros enteros.
- Un producto con ventas no se borra, se desactiva.
- Folios consecutivos y sin huecos. Una venta cancelada conserva su folio. El folio se asigna en la misma transacción que guarda la venta.
- Solo hay un turno abierto a la vez. Al cambiar de cajero se hace corte.
- Efectivo esperado = fondo inicial + ventas en efectivo + entradas − retiros − devoluciones en efectivo. Una cancelación de una venta en efectivo del turno abierto cuenta como devolución en efectivo.
- Tolerancia de corte: $50. Una diferencia mayor requiere PIN de administrador.
- Los precios no incluyen desglose de impuestos en la v1.
- Caducidad por producto. Al registrar entradas con fecha de caducidad, la alerta usa la fecha más próxima a vencer.

## 7. Pantallas

| Pantalla | Contenido principal |
| --- | --- |
| Inicio de sesión | Selección de usuario y captura de PIN. |
| Apertura de turno | Fondo inicial y confirmación. |
| Venta | Campo de código, lista de artículos, total destacado, captura de peso para granel y accesos por teclado. |
| Cobro | Total, importe recibido y cambio. |
| Autorización de administrador | Diálogo modal para capturar PIN de administrador. Se usa en retiros, cancelaciones y diferencias de corte mayores a $50. |
| Productos | Lista con búsqueda y filtros, alta y edición con fecha de caducidad. |
| Inventario | Existencias, entradas, ajustes e historial. |
| Caja | Movimientos de efectivo y corte de turno. |
| Historial de ventas | Búsqueda por folio o fecha, detalle, cancelación del turno abierto y reimpresión. El cajero ve solo sus ventas. |
| Reportes | Periodo, resumen y detalle. Acceso de administrador. |
| Configuración | Datos de la tienda, usuarios, equipos, respaldos y restauración. |

### Atajos de teclado

| Tecla | Acción |
| --- | --- |
| F2 | Buscar producto |
| F4 | Cambiar cantidad |
| F12 | Cobrar |
| Supr | Quitar el artículo seleccionado |
| Esc | Cerrar la ventana actual |

> **Pendiente de revisar:** F6 (venta en espera) queda sin uso en la v1. Confirmar que las teclas funcionan en Mac, donde las teclas de función pueden requerir Fn.

## 8. Flujos principales

### Venta en efectivo

1. El cajero escanea o busca los productos. Para granel, captura el peso leído en la báscula.
2. El sistema agrega cada artículo y actualiza el total.
3. El cajero presiona Cobrar y captura el importe recibido.
4. El sistema calcula el cambio y guarda en una sola transacción la venta, el folio, el pago y el inventario.
5. Se abre el cajón y se imprime el ticket.

### Corte de turno

1. El cajero solicita el corte y cuenta el efectivo.
2. Captura el importe contado.
3. El sistema muestra el esperado y la diferencia.
4. Si la diferencia está dentro de ±$50, el cajero confirma. Si es mayor, se pide PIN de administrador.
5. Se cierra el turno y se imprime el comprobante. Si cambia el cajero, el siguiente turno lo abre el nuevo cajero.

### Cancelación de una venta

1. El usuario busca la venta por folio o fecha. Solo puede elegir ventas del turno abierto.
2. Captura el motivo. Si es cajero, se pide PIN de administrador.
3. El sistema marca la venta como cancelada y regresa las existencias al inventario.
4. Si fue en efectivo, el reembolso queda registrado en el turno abierto.

## 9. Arquitectura y datos

| Componente | Función |
| --- | --- |
| Angular | Pantallas e interacción con el usuario. |
| Electron | Ventana de escritorio, reglas de negocio, acceso a datos y equipos. Comunicación por IPC con contrato tipado y validación en el proceso principal. |
| SQLite | Base de datos local en un solo archivo. Respaldos con la API de backup. |

Angular no accede directamente a la base de datos. Solicita cada operación a Electron, que la valida y la guarda.

### Tablas principales (v1)

| Tabla | Información |
| --- | --- |
| `usuarios` | Nombre, rol, PIN con hash y sal, estado |
| `departamentos` | Nombre del departamento |
| `productos` | Código, nombre, costo (con decimales), precio, unidad (g o ml), existencia, fecha de caducidad, estado |
| `movimientos_inventario` | Producto, tipo, cantidad, motivo, usuario, fecha |
| `turnos` | Usuario, apertura, cierre, fondo, efectivo esperado, efectivo contado, diferencia |
| `movimientos_caja` | Turno, tipo, importe, motivo, usuario |
| `ventas` | Folio consecutivo, fecha, usuario, turno, total, estado (abierta, cancelada) |
| `venta_detalle` | Venta, producto, cantidad, precio, costo |
| `pagos` | Venta, método, importe |
| `autorizaciones` | Acción, administrador que autorizó, usuario que solicitó, fecha, referencia (venta, turno o movimiento) |
| `configuracion` | Datos de la tienda, impresora, cajón, respaldos |

Backlog: tablas de bitácora, clientes, abonos, proveedores, compras, promociones, presentaciones, devoluciones y ventas en espera.

## 10. Etapas de construcción

| Etapa | Entrega |
| --- | --- |
| 1 | Proyecto base, base de datos, usuarios e inicio de sesión con PIN (hash con sal) |
| 2 | Productos e inventario (gramos y litros, caducidad por producto, movimientos) |
| 3 | Turnos y corte de caja (fondo, movimientos de efectivo, corte, tolerancia de $50, cambio de cajero, autorización con PIN) |
| 4 | Venta y cobro (folios, efectivo, cancelación del turno abierto, descuento de inventario, granel con peso capturado) |
| 5 | Tickets, reimpresión y cajón de dinero |
| 6 | Reportes básicos (día, periodo, cajero, producto, método de pago) |
| 7 | Respaldos con API de SQLite, restauración e instalador |
| 8 | Prueba en la tienda y correcciones |
| Backlog | Fiado y clientes, proveedores y compras, avisos de existencias, mermas, conteo físico, promociones, mayoreo, presentaciones por pieza o caja, bloqueo de pantalla, bitácora, importar y exportar, etiquetas, lectura automática de báscula, pagos mixtos, ventas en espera, descuentos, devoluciones, CFDI, recargas y consulta desde celular |

## 11. Pendientes

- Confirmar si INV-07 (caducidad con aviso) entra en la v1.
- Confirmar si el cajero puede ver el corte del día completo (CAJ-05). Hoy se asigna solo al administrador.
- Confirmar el funcionamiento de las teclas de función en Mac.
