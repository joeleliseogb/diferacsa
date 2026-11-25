---
title: "MANUAL INTEGRAL DE USUARIO Y OPERACIONES MULTITIENDA"
subtitle: "Sistema de Gestión Comercial y Logística SG-Tienda / Diferacsa"
author: "Ferretería González (Casa Matriz Tacaná) & Sucursal 2 (Sujchay)"
date: "Versión 2.0 | Noviembre 2026"
geometry: "margin=2.2cm"
papersize: "letter"
toc: true
numbersections: true
colorlinks: true
linkcolor: "blue"
urlcolor: "blue"
---

\newpage

# Introducción y Arquitectura Multitienda

## Propósito del Manual
El presente manual tiene como objetivo capacitar y guiar a todo el personal operativo, comercial, administrativo y directivo de **Diferacsa - Ferretería González** en el uso eficiente, seguro y coordinado del sistema de gestión comercial **SG-Tienda**. 

Con la integración de la **Sucursal 2 (Sujchay)** junto a **Casa Matriz (Tacaná)**, la empresa opera bajo un modelo de red multitienda donde la información se comparte de forma fluida y transparente, pero manteniendo el control y la trazabilidad estricta de cada transacción.

---

## Estructura de Sucursales y Bodegas Físicas

El sistema está configurado para reflejar con exactitud la infraestructura física de la empresa:

| Código | Sucursal | Dirección | Bodegas Asociadas | Tipo de Operación |
| :--- | :--- | :--- | :--- | :--- |
| **`MATRIZ`** | **Casa Matriz** | Tacaná, San Marcos | `wh-matriz-1` (Principal / Sala de Ventas)<br>`wh-matriz-2` (Material Pesado) | Venta al público, mayorista, centro de distribución y compras principales. |
| **`SUJCHAY`** | **Sucursal 2** | Sujchay, Tacaná | `wh-sucursal-2` (Bodega Sujchay) | Venta local, atención comunitaria y despacho directo. |

---

## Modelo de Datos Maestros Compartidos

Para evitar el caos operativo y la duplicidad de información que ocurría en sistemas anteriores, SG-Tienda opera bajo la regla de **Datos Maestros Centralizados**:

1. **Catálogo Unificado de Productos (9,743 artículos)**:
   * Los productos son únicos en toda la organización. No existen productos duplicados entre sucursales.
   * Si un producto existe en Casa Matriz, es el mismo artículo en Sujchay.
   * **Tarifas de Precios Oficiales**: Las tarifas autorizadas se definen a nivel maestro (`Normal`, `Mayorista`, `Especial`). Los productos compartidos mantienen las tarifas maestras de Casa Matriz.
2. **Cartera Unificada de Clientes (28,984 clientes)**:
   * Cada cliente tiene un único código y cuenta en el sistema.
   * Un cliente registrado en Casa Matriz puede comprar o solicitar crédito en Sujchay sin necesidad de crearlo de nuevo.
3. **Proveedores Centralizados**:
   * Las cuentas por pagar y los acuerdos comerciales con proveedores son compartidos entre todas las tiendas.

---

## Trazabilidad de Origen y Análisis de Mercado

Aunque los datos maestros son compartidos, el sistema registra la procedencia de cada registro mediante el campo **`originBranchId`**:
* **Clientes Inéditos**: Permite saber en qué sucursal fue dado de alta un cliente por primera vez (28,773 nacidos en Matriz vs 211 nacidos en Sujchay). Esto permite a la Gerencia calcular el **Índice de Penetración Comercial** y el crecimiento de mercado de cada sucursal.
* **Transacciones**: Cada venta, factura, entrega o cobro queda sellado con su sucursal de emisión (`branchId`), lo que garantiza transparencia contable total.

\newpage

# Matriz de Usuarios, Roles y Permisos

## Tabla Maestra de Permisos por Rol

El sistema aplica un control de acceso basado en roles (RBAC). Cada usuario tiene acceso exclusivamente a las pantallas y acciones que su función requiere:

| Módulo / Funcionalidad | Admin | Gerente General | Gerente Ventas | Vendedor | Cajero | Contable | Bodeguero / Jefe Bodega | Digitador Compras | Rutero |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Dashboard & Métricas** | Sí | Sí | Sí | No | No | Sí | No | No | No |
| **Punto de Venta (TPV)** | Sí | Sí | Sí | **Sí** | No | No | No | No | No |
| **Ver Clientes** | Sí | Sí | Sí | **Sí** | Sí | Sí | No | No | No |
| **Crear / Editar Clientes** | Sí | Sí | Sí | **Sí** | No | Sí | No | No | No |
| **Pedidos y Cotizaciones** | Sí | Sí | Sí | **Sí** | No | No | No | No | No |
| **Apartados y Encargos** | Sí | Sí | Sí | **Sí** | No | No | No | No | No |
| **Caja (Cobros y Arqueos)** | Sí | Sí | Sí | No | **Sí** | **Sí** | No | No | No |
| **Facturación y SAT** | Sí | Sí | No | No | No | **Sí** | No | No | No |
| **Anular Facturas** | Sí | Sí | No | No | No | **Sí** | No | No | No |
| **Inventario (Existencias)** | Sí | Sí | No | Consulta | No | No | **Sí** | No | No |
| **Traslados entre Bodegas** | Sí | Sí | No | No | No | No | **Sí** | No | No |
| **Entregas a Domicilio** | Sí | Sí | Sí | No | No | No | **Sí** | No | **Sí** |
| **Compras y Proveedores** | Sí | Sí | No | No | No | **Sí** | No | **Sí** | No |
| **Reportes y Estadísticas** | Sí | Sí | Sí | No | No | **Sí** | No | No | No |
| **Usuarios y Mantenimiento** | **Sí** | No | No | No | No | No | No | No | No |

---

## Directorio de Usuarios y Asignación de Sucursales

Los colaboradores están vinculados formalmente a su sucursal de operación. Los usuarios de Sujchay operan de manera exclusiva en su tienda para evitar errores de inventario:

### Casa Matriz (Tacaná)
* **Administración y Gerencia**: Joel Eliseo (`joel`), Melvin René González (`melvin`), Rosany González (`rosy`), Seyler González (`seyler`), Kayly Mariana Velásquez (`kayly`).
* **Contabilidad y Finanzas**: Argelia Lorety González (`argelia`), Yengly González (`yengly`).
* **Ventas y Mostrador Matriz**: Adan Alexander (`adan`), Angel Vinicio (`angel`), Cristel Gómez (`cristel`), Estuardo Aldair (`estuardo`), Evelyn González (`evelyn`), Jania Lizeth (`jania`), José Emilio (`jose`), Karina Ingrid (`kary`), Claudia Stefanie (`stefanie`), Sheny Verónica (`veronica`).

### Sucursal 2 (Sujchay)
* **Vendedores / Cajeros Exclusivos**: Ronald (`ronald`), Leiver (`leiver`), Yomari (`yomari`).
* *Regla*: Sus terminales y documentos operan bajo la serie y bodega física de Sujchay (`branch-sucursal-2` / `wh-sucursal-2`).

---

## Procedimiento de Inicio de Sesión y Seguridad
1. Ingrese a la dirección del sistema en su navegador web.
2. Ingrese su **Nombre de Usuario** y su **Contraseña** o **PIN de acceso rápido** (4 dígitos).
3. El sistema cargará automáticamente el entorno de trabajo según su sucursal asignada.
4. **Política de Seguridad**:
   * Nunca comparta su PIN personal. Cada venta, anulación y cobro queda registrado con el nombre del usuario activo.
   * Al terminar su turno o alejarse del mostrador, presione el botón de **Cerrar Sesión**.

\newpage

# Módulo de Punto de Venta (TPV) - Guía para Vendedores

El TPV está optimizado para atención rápida en mostrador, compatible con teclado, lector de código de barras y pantallas táctiles.

```
+-----------------------------------------------------------------------------+
|                          PUNTO DE VENTA (TPV)                               |
| +-----------------------------------------+ +-----------------------------+ |
| |  Buscar: [ Martillo / SKU / Barras    ] | | CLIENTE: Juan Pérez (CLI-1) | |
| |  Categoría: [ Todas / Herramientas    ] | | Tarifa: [ Mayorista       ] | |
| +-----------------------------------------+ +-----------------------------+ |
| | [Art. 1] Martillo Stanley 16oz   Q55.00 | | Carrito:                    | |
| | [Art. 2] Cemento Tolteca 42.5kg  Q78.00 | | 2x Martillo Stanley Q110.00 | |
| | [Art. 3] Tubo PVC 1/2" Amanco    Q18.50 | | 5x Tubo PVC 1/2"     Q92.50 | |
| |                                         | | --------------------------- | |
| |                                         | | TOTAL:              Q202.50 | |
| |                                         | | [ Cobrar F10 ]  [ Guardar ] | |
| +-----------------------------------------+ +-----------------------------+ |
+-----------------------------------------------------------------------------+
```

## Flujo Paso a Paso de una Venta en Mostrador

### Paso 1: Identificación del Cliente
1. Por defecto, el sistema asigna **Consumidor Final (CF)**.
2. Si el cliente requiere factura con NIT, cuenta con crédito o precio mayorista:
   * Haga clic en el selector de cliente o presione `F2`.
   * Escriba el nombre, NIT o código del cliente.
   * Si es un cliente nuevo que nunca ha comprado:
     * Haga clic en **`+ Nuevo Cliente`**.
     * Ingrese Nombre, NIT (o CF), Teléfono y Dirección.
     * Al crearlo en Sujchay, el sistema automáticamente le asignará `originBranchId = 'branch-sucursal-2'`.

### Paso 2: Selección y Búsqueda de Productos
* **Lector de Código de Barras**: Escanee el producto directamente. El sistema lo añade al carrito de inmediato.
* **Búsqueda por Teclado**: Escriba parte del nombre, referencia o código (ejemplo: *"Pintura verde"*, *"Tubo 1/2"* o *"Disco Stanley"*).
* **Filtro por Categorías**: Use las pestañas superiores para ver únicamente productos de *Herramientas, Pintura, Plomería, Electricidad, Tornillería*, etc.

### Paso 3: Aplicación de Tarifas de Precios
El sistema cuenta con 3 niveles de precios oficiales:
1. **Normal**: Precio al consumidor individual y compras menores.
2. **Mayorista**: Precio con descuento para maestros de obra, herreros, carpinteros y compras por volumen.
3. **Especial**: Precio preferencial para proyectos constructivos de gran escala.
* *Nota*: Si el cliente tiene asignada la tarifa `Mayorista` en su ficha, el TPV cambiará automáticamente los precios de todos los artículos al agregarlos.

### Paso 4: Consulta del Historial del Cliente
Si un cliente recurrente pregunta: *"¿Qué pintura o qué tubo me llevé la semana pasada?"*:
1. Seleccione al cliente en el TPV.
2. Haga clic en el botón **Historial del Cliente**.
3. Se abrirá la ventana con todas sus compras anteriores.
4. **Transparencia Multitienda**: Cada factura tiene una insignia de color que indica dónde fue comprada:
   * **Azul**: *Casa Matriz (Tacaná)*
   * **Ámbar**: *Sucursal 2 (Sujchay)*
5. **Carga Rápida**: Si el cliente desea llevar exactamente lo mismo, presione el botón **`Cargar en Carrito`** de la factura previa y los productos se añadirán automáticamente a la venta actual.

### Paso 5: Cobro y Cierre de Venta
1. Presione el botón **Cobrar** (o tecla `F10`).
2. Seleccione el método de pago:
   * **Efectivo**: Ingrese el monto entregado por el cliente; el sistema calculará el cambio.
   * **Transferencia / Depósito**: Ingrese el número de referencia bancaria.
   * **Tarjeta de Crédito/Débito**: Ingrese el número de autorización del POS bancario.
   * **Al Crédito**: Disponible únicamente si el cliente tiene habilitado el crédito y saldo disponible dentro de su límite autorizado.
3. Presione **Confirmar Venta**. Se emitirá el comprobante y el inventario se descontará inmediatamente de la bodega de la sucursal activa.

\newpage

# Módulo de Caja y Cartera Multitienda

Una de las principales ventajas del sistema es la **Cobranza Unificada y Transparente**. Un cliente puede comprar a crédito en una sucursal y realizar sus abonos o cancelar su saldo en cualquiera de las demás tiendas.

## Procedimiento de Cobro de Facturas al Crédito (Abonos Cruzados)

```
[ Cliente compra al credito en Matriz ] 
                 |
                 v
[ Cliente acude a pagar a Sucursal 2 (Sujchay) ]
                 |
                 v
[ Cajero de Sujchay busca la cuenta del cliente ]
                 |
                 v
[ Registra abono de Q500.00 en Sujchay ]
                 |
                 +---> Se genera recibo en Sujchay (dinero ingresa a caja Sujchay).
                 +---> Saldo de la factura de Matriz se reduce de inmediato.
```

### Pasos para registrar un abono en cualquier sucursal:
1. Diríjase al menú lateral **`Clientes`** y seleccione al cliente, o abra el módulo **`Cajero`**.
2. En la ficha del cliente, vaya a la pestaña **Historial de Compras**.
3. Localice la factura con saldo pendiente (verá la etiqueta `Pendiente de Pago` o `Pago Parcial`).
4. Verá claramente si la venta fue emitida en Matriz o en Sujchay.
5. Presione el botón **`Abonar a Cuenta`** o **`Registrar Pago`**.
6. Ingrese los datos de la transacción:
   * **Monto del Abono**: Puede ser parcial (ej. Q200.00) o total.
   * **Método de Pago**: Efectivo, Transferencia, Tarjeta o Cheque.
   * **Número de Comprobante / Recibo**.
7. Presione **Guardar Abono**.
8. **Resultado**:
   * El dinero ingresa a la caja de la sucursal donde se realizó el cobro.
   * La deuda del cliente se rebaja en tiempo real en toda la empresa.
   * El movimiento queda registrado con la sucursal receptora (`branchId`).

---

## Movimientos de Caja Chica
En el módulo **Cajero**, los usuarios autorizados pueden registrar entradas y salidas operativas:
* **Entrada de Efectivo**: Fondo inicial de caja o reposición de cambio.
* **Salida de Efectivo**: Pagos menores autorizados (almuerzos, fletes locales, compra de agua pura, insumos de limpieza). Debe ingresarse obligatoriamente el motivo y número de comprobante.

---

## Arqueo de Caja y Cierre de Turno
Al finalizar el turno o jornada laboral:
1. Ingrese a **`Cajero -> Cierre de Caja`**.
2. El sistema presentará el resumen desglosado:
   * Total Ventas en Efectivo
   * Total Cobros / Abonos de Crédito
   * Total Pagos con Tarjeta y Transferencias
   * Menos: Salidas de Efectivo autorizadas
   * **Efectivo Esperado en Caja**
3. Realice el conteo físico del dinero e ingrese las cantidades por denominación (billetes de Q200, Q100, Q50, Q20, Q10, Q5 y monedas).
4. El sistema calculará automáticamente si la caja está cuadrada o si existe sobrante/faltante.
5. Imprima el comprobante de **Cierre Z** y entréguelo junto con el dinero a la Administración.

\newpage

# Módulo de Entregas y Despachos Cruzados (Logística)

Cuando un cliente realiza un pedido de gran volumen o solicita entrega a domicilio, el sistema permite gestionar rutas y despachar la mercadería desde la bodega más conveniente.

## Regla de Despacho Cruzado por Faltante de Stock
Si un cliente compra en una sucursal (por ejemplo, en Sujchay) pero esa sucursal **no tiene suficiente inventario** de ciertos artículos (por ejemplo, 100 bolsas de cemento o varillas de hierro):
1. **No se pierde la venta**: La venta se factura en la sucursal donde el cliente se encuentra.
2. **Se programa la entrega**: En el módulo de Entregas, se crea la ruta de despacho.
3. **Selección de Origen Físico**: El encargado de logística selecciona como bodega de salida la sucursal más cercana que sí tenga stock (en este caso, `wh-matriz-1` o `wh-matriz-2`).
4. **Trazabilidad Absoluta**: El sistema registra en `dispatchBranchId` y `warehouseId` de dónde salió físicamente el material, descontando el inventario de la bodega real que lo entregó.

---

## Procedimiento para Crear una Ruta de Entrega
1. Vaya al menú lateral **`Entregas`** y haga clic en **`Nueva Ruta de Entrega`**.
2. **Seleccionar Pedidos**:
   * En la columna izquierda verá los pedidos pendientes de entrega.
   * Despliegue cada pedido e indique las cantidades a cargar en el camión. Puede hacer despachos parciales si el camión no tiene capacidad completa.
   * Presione **`Añadir a Ruta`**.
3. **Configurar Datos de la Ruta**:
   * **Fecha de la Ruta**: Seleccione la fecha programada.
   * **Conductor Asignado**: Seleccione el chofer (ej. Melvin, Pedro Morales, Sofía Castillo o chofer externo).
   * **Bodega / Sucursal de Despacho (Origen Físico)**:
     * *Casa Matriz (Bodega Principal Tacaná)*
     * *Casa Matriz (Bodega Material Pesado)*
     * *Sucursal 2 (Bodega Sujchay)*
4. Presione **Guardar Ruta**.
5. Imprima el **Manifiesto de Carga** para que el bodeguero prepare el camión y el chofer obtenga las firmas de recibido de los clientes.

---

## Confirmación de Entrega en Destino
Una vez que el chofer regresa con las notas de entrega firmadas por los clientes:
1. Ingrese a **`Entregas`** y localice la ruta.
2. Cambie el estado de la ruta a **`Completada`**.
3. El sistema marcará los pedidos como `Entregado` y confirmará la salida definitiva de inventario de la bodega seleccionada.

\newpage

# Módulo de Inventario y Traslados entre Bodegas

## Consulta de Existencias por Bodega
En el módulo **`Inventario`**, el personal autorizado puede verificar en tiempo real:
* **Existencia Total Consolidada**: La suma del producto en toda la empresa.
* **Existencia en Bodega Principal Matriz (`wh-matriz-1`)**.
* **Existencia en Bodega Material Pesado Matriz (`wh-matriz-2`)**.
* **Existencia en Bodega Sujchay (`wh-sucursal-2`)**.
* **Stock Mínimo y Punto de Reorden**: Alerta visual cuando un producto baja de su nivel de seguridad.

---

## Procedimiento de Traslado entre Sucursales

Para abastecer a Sujchay desde Casa Matriz (o viceversa):

```
[ Bodega Origen (Matriz) ] ---- Envio en Transito ----> [ Bodega Destino (Sujchay) ]
  Stock se descuenta temporalmente                       Bodeguero cuenta y confirma:
  (Estado: EN_TRANSITO)                                  Stock ingresa oficialmente.
```

1. Vaya a **`Inventario -> Traslados entre Bodegas`**.
2. Presione **`Nuevo Traslado`**.
3. Seleccione:
   * **Sucursal / Bodega Origen**: ej. `wh-matriz-1` (Bodega Principal Tacaná).
   * **Sucursal / Bodega Destino**: ej. `wh-sucursal-2` (Bodega Sujchay).
4. Agregue los productos y las cantidades que se van a transferir en el vehículo.
5. Presione **`Emitir Traslado`**.
   * El estado del traslado pasará a **`EN_TRANSITO`**.
   * Las existencias se descuentan de la bodega de origen para que nadie las venda por error.
6. **Recepción en Destino (Sujchay)**:
   * Cuando el camión llega a Sujchay, el encargado de bodega abre el traslado en el sistema.
   * Revisa físicamente que las unidades coincidan con la guía.
   * Presiona **`Confirmar Recepción`**.
   * En ese instante, el stock se suma oficialmente al inventario de Bodega Sujchay.

\newpage

# Módulo de Compras y Proveedores

## Registro de Compras de Mercadería
1. Ingrese al módulo **`Compras -> Nueva Compra`**.
2. Seleccione el **Proveedor** (ej. Cementos Progreso, Truper, Amanco, Sika).
3. Seleccione la **Sucursal / Bodega de Recepción** donde se descarga el camión.
4. Ingrese los productos adquiridos, las cantidades y el **Costo Unitario de Compra**.
5. Seleccione la condición de pago: **Contado** o **Crédito Proveedor**.
6. Presione **Guardar Compra**. El inventario y los costos promedio se actualizarán automáticamente.

---

## Pagos Multitienda a Proveedores
De la misma forma que con los clientes, la empresa mantiene una cuenta por pagar centralizada:
* Cualquier sucursal autorizada puede registrar pagos parciales o totales de facturas de compras.
* El egreso queda registrado en la caja o cuenta bancaria correspondiente, liquidando el saldo con el proveedor.

\newpage

# Módulo de Facturación, SAT y Devoluciones

## Emisión y Firma Electrónica (SAT)
1. En el módulo **`Facturación`**, el personal contable puede visualizar todos los DTE emitidos.
2. Cada factura muestra su número, cliente, fecha, total e **insignia de sucursal de origen** (`Matriz` o `Sujchay`).
3. Para documentos al crédito pendientes de certificación, presione **`Firmar y Enviar (SAT)`** para emitir el Documento Tributario Electrónico con su respectivo UUID / Número de Autorización FEL.

---

## Procedimiento de Cambios y Devoluciones (Notas de Crédito)
Si un cliente devuelve mercadería por defecto de fábrica, error de medida o sobrante de obra:
1. En **`Facturación`**, localice la factura original del cliente.
2. Presione el botón **`Cambio / Devolución`**.
3. El asistente interactivo mostrará los productos vendidos en esa factura:
   * **Devolución**: Ingrese cuántas unidades devuelve el cliente.
   * **Cambio**: Si el cliente desea llevarse otro producto a cambio, agréguelo en la sección de nuevo producto.
4. El sistema calculará la diferencia:
   * Si hay saldo a favor del cliente, se puede generar una **Nota de Crédito** o reintegrar el efectivo.
   * Si el nuevo producto es más caro, el cliente abona la diferencia en caja.
5. Al confirmar, el sistema reingresa automáticamente los productos devueltos a la bodega correspondiente.

\newpage

# Módulo de Reportes y Análisis Gerencial

El módulo de Reportes permite a los Administradores y a la Gerencia General tomar decisiones basadas en datos reales:

```
+-----------------------------------------------------------------------------+
|                     PANEL DE RENDIMIENTO MULTITIENDA                        |
|                                                                             |
|  [ Ventas Casa Matriz: Q852,196.00 ]     [ Ventas Sujchay: Q309,635.00 ]    |
|  Participación: 73.3%                    Participación: 26.7%               |
|                                                                             |
|  PENETRACIÓN DE MERCADO POR SUCURSAL (Clientes Nuevos Registrados):         |
|  - Matriz (Tacaná Urbano y Aldeas Norte):   28,773 clientes (99.3%)         |
|  - Sujchay (Sector Sur y Comercial Local):     211 clientes (0.7%)          |
|                                                                             |
|  TOP CATEGORÍAS CON MAYOR DEMANDA:                                          |
|  1. Herramientas (1,218 ref)  2. Automotriz (950 ref)  3. Pintura (757 ref) |
+-----------------------------------------------------------------------------+
```

## Principales Informes Disponibles
1. **Ventas por Sucursal**: Compara el volumen vendido y margen de utilidad entre Casa Matriz y Sujchay en rangos de fechas (diario, semanal, mensual o anual).
2. **Índice de Penetración por Origen (`originBranchId`)**: Permite medir el impacto de captación de clientes de la nueva sucursal Sujchay en su zona de influencia.
3. **Rotación y Demanda de Artículos**: Identifica qué productos tienen alta velocidad de venta en Sujchay para planificar los traslados desde Matriz antes de que se agoten.
4. **Antigüedad de Saldos de Clientes**: Reporte de cuentas por cobrar vencidas y por vencer para el equipo de cobranzas.

\newpage

# Preguntas Frecuentes y Guía de Solución de Problemas

### 1. ¿Qué debo hacer si un cliente quiere comprar en Sujchay pero no hay existencia en bodega?
* **Solución**: No rechace la venta. Facture el producto en el TPV y notifique que se despachará desde Casa Matriz. Cree la entrega en el módulo de **Entregas**, seleccionando `wh-matriz-1` como bodega de despacho físico.

### 2. ¿Puede un cliente de Tacaná llegar a pagar su abono a Sujchay?
* **Solución**: Sí, completamente. Busque al cliente en la ficha de clientes o en caja. El sistema le mostrará las facturas pendientes de Casa Matriz y le permitirá recibir el pago en Sujchay con total normalidad.

### 3. ¿Qué hago si el lector de código de barras no reconoce un producto?
* **Solución**: Puede buscarlo escribiendo las primeras letras de su descripción o su código corto (ejemplo: `STA7737` o `CEMENTO`). Si el código de barras está dañado o no está grabado, informe al Administrador para que lo actualice en la ficha del producto.

### 4. ¿Cómo se maneja un producto que no tiene precio de mayorista?
* **Solución**: Si el producto no tiene una tarifa mayorista especial configurada, el sistema por seguridad aplicará la tarifa Normal. Para solicitar un precio especial, el vendedor debe consultar con la Gerencia de Ventas.

### 5. ¿Qué sucede si se interrumpe la conexión a internet o se va la luz?
* **Solución**: La base de datos opera con protección contra pérdidas y modo de confirmación física en disco. Al reiniciar el equipo, todas las transacciones guardadas estarán intactas. Se recomienda contar con un UPS (batería de respaldo) en cada estación de cobro para apagar los equipos correctamente.

---

\begin{center}
\vspace{2cm}
\textbf{Diferacsa - Ferretería González}\\
\textsf{Compromiso, Calidad y Servicio en Materiales de Construcción}\\
\textit{Tacaná y Sujchay, San Marcos, Guatemala}\\
\vspace{0.5cm}
\small{Documento Oficial de Operaciones | Todos los derechos reservados © 2026}
\end{center}
