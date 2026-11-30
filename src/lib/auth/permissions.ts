/**
 * Catálogo maestro de Roles y Privilegios (RBAC Empresarial) — Isomórfico (Servidor + Cliente).
 * Cubre el 100% de módulos, rutas reales y escenarios críticos de Diferacsa ERP & TPV.
 */

export const ALL_ROLES = [
  'Admin',
  'Gerente General',
  'Gerente de Ventas',
  'Gerente de Compras',
  'Gerente de Almacen',
  'Jefe de Bodega',
  'Vendedor',
  'Bodeguero',
  'Digitador de Compras',
  'Cajero',
  'Contable',
  'Rutero',
] as const;

export type UserRole = (typeof ALL_ROLES)[number];

export const allPermissions = [
  // 1. Dashboard, Analítica y Alcance Multisede
  'ver-dashboard',
  'usar-asistente-ia',
  'ver-reportes',
  'ver-flujo-operacion',
  'ver-todas-sucursales',

  // 2. Punto de Venta (TPV)
  'acceder-tpv',
  'crear-apartados-encargos',
  'aplicar-descuento-tpv',
  'modificar-precio-tpv',
  'cambiar-tarifa-individual-tpv',
  'retomar-venta-ajena',
  'autorizar-venta-sin-stock',
  'ajustar-stock-tpv',
  'solicitar-traslado-tpv',
  'cobro-directo-tpv',

  // 3. Caja Centralizada y Cobranza
  'acceder-caja',
  'abrir-turno-caja',
  'cobrar-facturas-pendientes',
  'abonar-cuenta-cliente',
  'registrar-egreso-caja',
  'cierre-caja',
  'ver-arqueo-otras-cajas',

  // 4. Facturación Electrónica FEL (SAT)
  'acceder-facturacion',
  'certificar-facturas',
  'emitir-nota-credito-fel',
  'anular-facturas',
  'reintentar-contingencia-fel',
  'ver-conciliacion-sat',
  'configurar-pac-fel',

  // 5. Ventas, Pedidos, Presupuestos y Devoluciones
  'ver-ventas',
  'ver-pedidos',
  'crear-pedidos',
  'editar-pedidos',
  'ver-presupuestos',
  'crear-presupuestos',
  'editar-presupuestos',
  'procesar-devoluciones',

  // 6. Clientes y Créditos
  'ver-clientes',
  'crear-clientes',
  'editar-clientes',
  'eliminar-clientes',
  'autorizar-credito',
  'evaluar-buro-credito',

  // 7. Entregas, Rutas y Despachos
  'ver-entregas',
  'crear-entregas',
  'editar-entregas',
  'emitir-manifiesto-despacho',

  // 8. Inventario, Bodegas, Costos y Traslados
  'ver-inventario',
  'ver-costos-compra',
  'ver-margenes',
  'crear-productos',
  'editar-productos',
  'eliminar-productos',
  'solicitar-traslado',
  'despachar-traslado',
  'recibir-traslado',
  'realizar-traslados',

  // 9. Compras y Proveedores
  'ver-compras',
  'crear-compras',
  'editar-compras',
  'anular-compras',
  'ver-proveedores',
  'crear-proveedores',
  'editar-proveedores',
  'eliminar-proveedores',

  // 10. Taller y Reparaciones
  'acceder-taller',
  'crear-reparaciones',
  'editar-reparaciones',

  // 11. Recursos Humanos y Nómina (Módulo Independiente)
  'ver-mis-comisiones',
  'ver-rrhh-nomina',
  'gestionar-salarios-comisiones',
  'liquidar-planilla',

  // 12. Seguridad y Auditoría Forense
  'ver-auditoria',
  'gestionar-usuarios',
  'revocar-sesiones',

  // 13. Administración, Terminales y Respaldos
  'acceder-configuracion',
  'gestionar-empresas-sucursales',
  'configurar-terminal-local',
  'ejecutar-mantenimiento',
  'exportar-backup-bd',
  'restaurar-backup-bd',
] as const;

export type Permission = (typeof allPermissions)[number];

export interface PermissionMeta {
  id: Permission;
  label: string;
  description: string;
  module: string;
  critical?: boolean;
}

export const permissionModulesOrder = [
  'Punto de Venta (TPV)',
  'Caja Centralizada y Cobranza',
  'Facturación Electrónica FEL (SAT)',
  'Ventas, Pedidos, Presupuestos y Devoluciones',
  'Clientes y Créditos',
  'Inventario, Bodegas, Costos y Traslados',
  'Entregas, Rutas y Despachos',
  'Compras y Proveedores',
  'Taller y Servicios',
  'Dashboard, Analítica y Alcance Multisede',
  'Recursos Humanos y Nómina',
  'Seguridad y Auditoría Forense',
  'Administración, Terminales y Respaldos',
] as const;

export const permissionDefinitions: Record<
  Permission,
  {
    label: string;
    description: string;
    module: (typeof permissionModulesOrder)[number];
    critical?: boolean;
  }
> = {
  // Dashboard, Analítica y Alcance Multisede
  'ver-dashboard': {
    module: 'Dashboard, Analítica y Alcance Multisede',
    label: 'Ver Dashboard Principal',
    description: 'Acceso a métricas operativas, KPIs y resúmenes de la sucursal.',
  },
  'usar-asistente-ia': {
    module: 'Dashboard, Analítica y Alcance Multisede',
    label: 'Usar Asistente IA',
    description: 'Consultas inteligentes, resúmenes y análisis asistido por IA.',
  },
  'ver-reportes': {
    module: 'Dashboard, Analítica y Alcance Multisede',
    label: 'Ver Reportes y Estadísticas',
    description: 'Acceso a reportes de ventas, compras, cuentas por cobrar y rotación.',
  },
  'ver-flujo-operacion': {
    module: 'Dashboard, Analítica y Alcance Multisede',
    label: 'Ver Mapa de Flujo Operativo (/workflow)',
    description: 'Consultar el diagrama vivo de procesos y operaciones del ERP.',
  },
  'ver-todas-sucursales': {
    module: 'Dashboard, Analítica y Alcance Multisede',
    label: 'Acceso Multisede (Todas las Sucursales)',
    description: 'Permite cambiar de sucursal y consolidar datos de toda la organización.',
    critical: true,
  },

  // Punto de Venta (TPV)
  'acceder-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Acceso al Punto de Venta',
    description: 'Operar mostrador, buscar artículos y armar carritos de venta.',
  },
  'crear-apartados-encargos': {
    module: 'Punto de Venta (TPV)',
    label: 'Crear Apartados y Encargos',
    description: 'Reservar mercadería con anticipos y fechas pactadas con el cliente.',
  },
  'aplicar-descuento-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Aplicar Descuentos en Mostrador',
    description: 'Otorgar descuentos dentro del tope permitido para el cliente o campaña.',
  },
  'modificar-precio-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Modificar Precio Manual en Línea',
    description: 'Sobrescribir el precio unitario de catálogo durante la venta.',
    critical: true,
  },
  'cambiar-tarifa-individual-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Cambiar Tarifa por Producto en Línea',
    description: 'Seleccionar tarifa Normal, Mayorista o Especial en líneas individuales.',
  },
  'retomar-venta-ajena': {
    module: 'Punto de Venta (TPV)',
    label: 'Retomar Ventas Aparcadas de Otro Vendedor',
    description: 'Desbloquear y continuar ventas iniciadas por otro asesor en mostrador.',
    critical: true,
  },
  'autorizar-venta-sin-stock': {
    module: 'Punto de Venta (TPV)',
    label: 'Autorizar Venta sin Stock (Supervisor)',
    description:
      'Aprobar con PIN de supervisor una venta cuando el stock en bodega es insuficiente.',
    critical: true,
  },
  'ajustar-stock-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Ajustar Inventario Físico desde Mostrador',
    description: 'Corregir existencias físicas puntuales al verificar inventario en piso.',
    critical: true,
  },
  'solicitar-traslado-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Solicitar Traslado Inmediato desde TPV',
    description: 'Pedir traslado rápido de mercadería desde otra bodega o sucursal.',
  },
  'cobro-directo-tpv': {
    module: 'Punto de Venta (TPV)',
    label: 'Cobro Directo en Mostrador',
    description: 'Cerrar y cobrar la venta directamente en mostrador sin enviarla a caja central.',
  },

  // Caja Centralizada y Cobranza
  'acceder-caja': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Acceso al Módulo de Caja',
    description: 'Visualizar la cola de cobro, turnos de caja y movimientos de efectivo.',
  },
  'abrir-turno-caja': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Abrir Turno / Fondo Inicial de Caja',
    description: 'Iniciar jornada operativa de caja registrando efectivo de apertura.',
  },
  'cobrar-facturas-pendientes': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Cobrar Facturas Pendientes y Emitir Recibos',
    description: 'Recibir pagos de ventas enviadas desde TPV y emitir comprobantes.',
  },
  'abonar-cuenta-cliente': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Registrar Abonos a Créditos de Clientes',
    description: 'Amortizar saldos y facturas al crédito vigentes o vencidas.',
  },
  'registrar-egreso-caja': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Registrar Egresos / Retiros de Efectivo',
    description: 'Registrar pagos de caja chica, devoluciones en efectivo o retiros a bóveda.',
    critical: true,
  },
  'cierre-caja': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Efectuar Arqueo y Cierre de Caja',
    description: 'Contar efectivo/vouchers y cerrar el turno del cajero.',
  },
  'ver-arqueo-otras-cajas': {
    module: 'Caja Centralizada y Cobranza',
    label: 'Auditar Arqueos de Otras Cajas y Turnos',
    description: 'Revisar cierres históricos y diferencias de efectivo de cualquier cajero.',
    critical: true,
  },

  // Facturación Electrónica FEL (SAT)
  'acceder-facturacion': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Ver Historial de Facturación y DTEs',
    description: 'Consultar facturas emitidas, series SAT, PDF/XML y estado fiscal.',
  },
  'certificar-facturas': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Certificar DTEs ante SAT (FACT / FCAM)',
    description: 'Transmitir y certificar facturas electrónicas con Digifact.',
  },
  'emitir-nota-credito-fel': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Emitir Notas de Crédito FEL (NCRE)',
    description: 'Generar notas de crédito fiscales vinculadas a facturas certificadas.',
    critical: true,
  },
  'anular-facturas': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Anular DTEs Certificados ante SAT',
    description: 'Ejecutar anulación formal de documentos fiscales ante Digifact/SAT.',
    critical: true,
  },
  'reintentar-contingencia-fel': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Procesar Cola de Contingencia SAT',
    description: 'Reintentar certificación de DTEs emitidos con NumeroAcceso offline.',
    critical: true,
  },
  'ver-conciliacion-sat': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Ver Conciliación Diaria de Acuses SAT',
    description: 'Auditar acuses ACEPTADO_SAT / RECHAZADO_SAT y resúmenes diarios.',
  },
  'configurar-pac-fel': {
    module: 'Facturación Electrónica FEL (SAT)',
    label: 'Configurar Certificador PAC y Establecimientos SAT',
    description: 'Administrar establecimientos SAT, series y parámetros del certificador.',
    critical: true,
  },

  // Ventas, Pedidos, Presupuestos y Devoluciones
  'ver-ventas': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Ver Historial General de Ventas (/sales)',
    description: 'Consultar listado y detalle de operaciones de venta realizadas.',
  },
  'ver-pedidos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Ver Pedidos de Venta',
    description: 'Consultar órdenes de pedido y despachos pendientes.',
  },
  'crear-pedidos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Crear Nuevos Pedidos',
    description: 'Generar pedidos firmes para preparación y entrega diferida.',
  },
  'editar-pedidos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Editar y Cancelar Pedidos',
    description: 'Modificar cantidades, cambiar estados o cancelar pedidos.',
  },
  'ver-presupuestos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Ver Cotizaciones y Presupuestos',
    description: 'Consultar cotizaciones emitidas a clientes.',
  },
  'crear-presupuestos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Crear Presupuestos',
    description: 'Emitir cotizaciones con vigencia de precios.',
  },
  'editar-presupuestos': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Editar y Convertir Presupuestos',
    description: 'Modificar cotizaciones y convertirlas en ventas o pedidos.',
  },
  'procesar-devoluciones': {
    module: 'Ventas, Pedidos, Presupuestos y Devoluciones',
    label: 'Procesar Devoluciones y Cambios de Mercadería',
    description: 'Reingresar mercadería devuelta al inventario y autorizar reintegros.',
    critical: true,
  },

  // Clientes y Créditos
  'ver-clientes': {
    module: 'Clientes y Créditos',
    label: 'Ver Directorio de Clientes',
    description: 'Consultar datos de contacto, NIT/CUI y estado de cuenta.',
  },
  'crear-clientes': {
    module: 'Clientes y Créditos',
    label: 'Crear Nuevos Clientes',
    description: 'Registrar nuevos clientes desde TPV o directorio.',
  },
  'editar-clientes': {
    module: 'Clientes y Créditos',
    label: 'Editar Datos de Clientes',
    description: 'Actualizar razón social, NIT, direcciones y teléfonos.',
  },
  'eliminar-clientes': {
    module: 'Clientes y Créditos',
    label: 'Eliminar / Desactivar Clientes',
    description: 'Dar de baja registros de clientes sin historial fiscal activo.',
    critical: true,
  },
  'autorizar-credito': {
    module: 'Clientes y Créditos',
    label: 'Autorizar Límites de Crédito y Plazos',
    description: 'Habilitar cuentas al crédito, topes de deuda y condiciones comerciales.',
    critical: true,
  },
  'evaluar-buro-credito': {
    module: 'Clientes y Créditos',
    label: 'Evaluar Scoring y Buró de Crédito',
    description: 'Analizar solvencia, mora y registrar dictámenes crediticios.',
  },

  // Entregas, Rutas y Despachos
  'ver-entregas': {
    module: 'Entregas, Rutas y Despachos',
    label: 'Ver Despachos y Entregas',
    description: 'Consultar guías de reparto, rutas y estado de entrega.',
  },
  'crear-entregas': {
    module: 'Entregas, Rutas y Despachos',
    label: 'Programar Nuevas Entregas',
    description: 'Asignar envíos a domicilio, choferes y direcciones.',
  },
  'editar-entregas': {
    module: 'Entregas, Rutas y Despachos',
    label: 'Actualizar Estados de Entrega',
    description: 'Marcar pedidos como en ruta, entregados o con incidencia.',
  },
  'emitir-manifiesto-despacho': {
    module: 'Entregas, Rutas y Despachos',
    label: 'Emitir Manifiestos de Carga y Despacho Cruzado',
    description: 'Imprimir manifiestos de ruta y autorizar despachos entre bodegas.',
  },

  // Inventario, Bodegas, Costos y Traslados
  'ver-inventario': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Ver Catálogo y Existencias por Bodega',
    description: 'Consultar artículos, ubicaciones, existencias y kardex.',
  },
  'ver-costos-compra': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Ver Costos de Adquisición y Proveedores',
    description: 'Visualizar costo promedio ponderado, último costo y precios de compra.',
    critical: true,
  },
  'ver-margenes': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Ver Márgenes y Utilidad Bruta',
    description: 'Consultar porcentaje de ganancia y rentabilidad por producto o venta.',
    critical: true,
  },
  'crear-productos': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Crear Nuevos Productos',
    description: 'Dar de alta SKUs, códigos de barras, categorías y tarifas.',
  },
  'editar-productos': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Editar Productos, Precios y Costos',
    description: 'Modificar fichas técnicas, tarifas de venta y parámetros de reposición.',
    critical: true,
  },
  'eliminar-productos': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Eliminar / Archivar Productos',
    description: 'Dar de baja artículos del catálogo maestro.',
    critical: true,
  },
  'solicitar-traslado': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Solicitar Traslados entre Bodegas/Sucursales',
    description: 'Crear requisiciones de traslado de inventario hacia su sede.',
  },
  'despachar-traslado': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Despachar Traslados (Salida de Bodega)',
    description: 'Autorizar salida física y poner mercadería en tránsito.',
    critical: true,
  },
  'recibir-traslado': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Recibir Traslados (Ingreso en Destino)',
    description: 'Confirmar recepción física e incrementar stock en bodega destino.',
  },
  'realizar-traslados': {
    module: 'Inventario, Bodegas, Costos y Traslados',
    label: 'Gestión Integral de Traslados (/inventory/transfers)',
    description: 'Acceso completo al módulo de traslados entre bodegas y sucursales.',
  },

  // Compras y Proveedores
  'ver-compras': {
    module: 'Compras y Proveedores',
    label: 'Ver Órdenes de Compra y Recepciones',
    description: 'Consultar compras registradas y recepciones pendientes.',
  },
  'crear-compras': {
    module: 'Compras y Proveedores',
    label: 'Crear Órdenes de Compra',
    description: 'Emitir órdenes de abastecimiento a proveedores.',
  },
  'editar-compras': {
    module: 'Compras y Proveedores',
    label: 'Recibir y Editar Compras',
    description: 'Dar ingreso físico a compras y recalcular costo promedio.',
  },
  'anular-compras': {
    module: 'Compras y Proveedores',
    label: 'Anular Compras Registradas',
    description: 'Revertir recepciones de compra y su impacto en inventario y CxP.',
    critical: true,
  },
  'ver-proveedores': {
    module: 'Compras y Proveedores',
    label: 'Ver Directorio de Proveedores',
    description: 'Consultar proveedores, contactos y plazos de reposición.',
  },
  'crear-proveedores': {
    module: 'Compras y Proveedores',
    label: 'Crear Proveedores',
    description: 'Registrar nuevos proveedores en el sistema.',
  },
  'editar-proveedores': {
    module: 'Compras y Proveedores',
    label: 'Editar Proveedores',
    description: 'Modificar condiciones de crédito y datos fiscales de proveedores.',
  },
  'eliminar-proveedores': {
    module: 'Compras y Proveedores',
    label: 'Eliminar Proveedores',
    description: 'Dar de baja proveedores sin cuentas pendientes.',
    critical: true,
  },

  // Taller y Servicios
  'acceder-taller': {
    module: 'Taller y Servicios',
    label: 'Acceso a Taller y Reparaciones',
    description: 'Consultar órdenes de taller, garantías y diagnósticos.',
  },
  'crear-reparaciones': {
    module: 'Taller y Servicios',
    label: 'Registrar Ingresos de Taller',
    description: 'Recepcionar herramientas y equipos de clientes para reparación.',
  },
  'editar-reparaciones': {
    module: 'Taller y Servicios',
    label: 'Gestionar y Liquidar Reparaciones',
    description: 'Actualizar diagnóstico, repuestos utilizados y entrega.',
  },

  // Recursos Humanos y Nómina
  'ver-mis-comisiones': {
    module: 'Recursos Humanos y Nómina',
    label: 'Ver Mis Propias Comisiones',
    description: 'Permite al colaborador consultar únicamente sus ventas y comisiones devengadas.',
  },
  'ver-rrhh-nomina': {
    module: 'Recursos Humanos y Nómina',
    label: 'Ver Expedientes y Planilla de RRHH',
    description: 'Acceso al módulo independiente de Recursos Humanos y nómina.',
    critical: true,
  },
  'gestionar-salarios-comisiones': {
    module: 'Recursos Humanos y Nómina',
    label: 'Configurar Salarios, Bonos y Esquemas de Comisión',
    description: 'Definir sueldo base, bono D.78-89, porcentajes y reglas de reparto.',
    critical: true,
  },
  'liquidar-planilla': {
    module: 'Recursos Humanos y Nómina',
    label: 'Calcular y Emitir Planilla / Boletas de Pago',
    description: 'Liquidar quincenas/meses, IGSS, provisiones legales y boletas.',
    critical: true,
  },

  // Seguridad y Auditoría Forense
  'ver-auditoria': {
    module: 'Seguridad y Auditoría Forense',
    label: 'Acceso a Bitácora Forense (/settings/audit)',
    description: 'Inspeccionar el registro inmutable de acciones, diffs y alertas de seguridad.',
    critical: true,
  },
  'gestionar-usuarios': {
    module: 'Seguridad y Auditoría Forense',
    label: 'Gestionar Usuarios, Roles y Privilegios',
    description: 'Crear/desactivar cuentas, asignar sucursal, rol y matriz RBAC.',
    critical: true,
  },
  'revocar-sesiones': {
    module: 'Seguridad y Auditoría Forense',
    label: 'Revocar Sesiones Activas de Usuarios',
    description: 'Invalidar inmediatamente las sesiones abiertas de cualquier colaborador.',
    critical: true,
  },

  // Administración, Terminales y Respaldos
  'acceder-configuracion': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Acceso a Configuración General (/settings)',
    description: 'Ver y ajustar parámetros comerciales, impuestos y políticas del sistema.',
    critical: true,
  },
  'gestionar-empresas-sucursales': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Administrar Empresas, Sucursales y Bodegas',
    description: 'Dar de alta empresas legales, establecimientos SAT y bodegas físicas.',
    critical: true,
  },
  'configurar-terminal-local': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Configurar Terminal e Impresoras (/settings/terminal)',
    description: 'Vincular puesto de trabajo, caja asignada e impresoras térmicas.',
  },
  'ejecutar-mantenimiento': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Acceso a Mantenimiento Técnico (/settings/maintenance)',
    description: 'Ejecutar herramientas de diagnóstico, caché y salud del sistema.',
    critical: true,
  },
  'exportar-backup-bd': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Exportar Backup Completo SQLite (.db.gz)',
    description: 'Generar y descargar respaldo íntegro en caliente de toda la organización.',
    critical: true,
  },
  'restaurar-backup-bd': {
    module: 'Administración, Terminales y Respaldos',
    label: 'Restaurar Base de Datos Completa (Solo Admin)',
    description: 'Reemplazar la base de datos operativa desde un respaldo verificado.',
    critical: true,
  },
};

// Matriz predeterminada de privilegios por rol (estándar ERP empresarial con principio de mínimo privilegio)
export const defaultPermissionsByRole: Record<UserRole, Permission[]> = {
  Admin: [...allPermissions],
  'Gerente General': allPermissions.filter((p) => p !== 'restaurar-backup-bd'),
  'Gerente de Ventas': [
    'ver-dashboard',
    'ver-reportes',
    'usar-asistente-ia',
    'ver-flujo-operacion',
    'ver-todas-sucursales',
    'acceder-tpv',
    'crear-apartados-encargos',
    'aplicar-descuento-tpv',
    'modificar-precio-tpv',
    'cambiar-tarifa-individual-tpv',
    'retomar-venta-ajena',
    'autorizar-venta-sin-stock',
    'ajustar-stock-tpv',
    'solicitar-traslado-tpv',
    'cobro-directo-tpv',
    'acceder-caja',
    'cobrar-facturas-pendientes',
    'abonar-cuenta-cliente',
    'ver-arqueo-otras-cajas',
    'acceder-facturacion',
    'certificar-facturas',
    'emitir-nota-credito-fel',
    'ver-ventas',
    'ver-pedidos',
    'crear-pedidos',
    'editar-pedidos',
    'ver-presupuestos',
    'crear-presupuestos',
    'editar-presupuestos',
    'procesar-devoluciones',
    'ver-clientes',
    'crear-clientes',
    'editar-clientes',
    'autorizar-credito',
    'evaluar-buro-credito',
    'ver-entregas',
    'crear-entregas',
    'editar-entregas',
    'emitir-manifiesto-despacho',
    'ver-inventario',
    'ver-margenes',
    'solicitar-traslado',
    'ver-mis-comisiones',
    'configurar-terminal-local',
  ],
  'Gerente de Compras': [
    'ver-dashboard',
    'ver-reportes',
    'ver-todas-sucursales',
    'ver-inventario',
    'ver-costos-compra',
    'ver-margenes',
    'crear-productos',
    'editar-productos',
    'ver-compras',
    'crear-compras',
    'editar-compras',
    'anular-compras',
    'ver-proveedores',
    'crear-proveedores',
    'editar-proveedores',
    'eliminar-proveedores',
    'solicitar-traslado',
    'realizar-traslados',
  ],
  'Gerente de Almacen': [
    'ver-dashboard',
    'ver-reportes',
    'ver-todas-sucursales',
    'ver-inventario',
    'ver-costos-compra',
    'crear-productos',
    'editar-productos',
    'ajustar-stock-tpv',
    'solicitar-traslado',
    'despachar-traslado',
    'recibir-traslado',
    'realizar-traslados',
    'ver-entregas',
    'crear-entregas',
    'editar-entregas',
    'emitir-manifiesto-despacho',
    'ver-compras',
    'editar-compras',
    'acceder-taller',
    'crear-reparaciones',
    'editar-reparaciones',
  ],
  'Jefe de Bodega': [
    'ver-inventario',
    'editar-productos',
    'ajustar-stock-tpv',
    'solicitar-traslado',
    'despachar-traslado',
    'recibir-traslado',
    'realizar-traslados',
    'ver-entregas',
    'crear-entregas',
    'editar-entregas',
    'emitir-manifiesto-despacho',
    'ver-compras',
    'editar-compras',
    'acceder-taller',
    'crear-reparaciones',
    'editar-reparaciones',
  ],
  Vendedor: [
    'acceder-tpv',
    'crear-apartados-encargos',
    'aplicar-descuento-tpv',
    'solicitar-traslado-tpv',
    'solicitar-traslado',
    'ver-ventas',
    'ver-clientes',
    'crear-clientes',
    'editar-clientes',
    'ver-pedidos',
    'crear-pedidos',
    'ver-presupuestos',
    'crear-presupuestos',
    'editar-presupuestos',
    'ver-entregas',
    'acceder-taller',
    'crear-reparaciones',
    'ver-mis-comisiones',
  ],
  Cajero: [
    'acceder-caja',
    'abrir-turno-caja',
    'cobrar-facturas-pendientes',
    'abonar-cuenta-cliente',
    'registrar-egreso-caja',
    'cierre-caja',
    'acceder-facturacion',
    'certificar-facturas',
    'ver-ventas',
    'ver-clientes',
    'crear-clientes',
    'ver-mis-comisiones',
    'configurar-terminal-local',
  ],
  Contable: [
    'ver-dashboard',
    'ver-reportes',
    'ver-todas-sucursales',
    'acceder-caja',
    'ver-arqueo-otras-cajas',
    'acceder-facturacion',
    'certificar-facturas',
    'emitir-nota-credito-fel',
    'anular-facturas',
    'reintentar-contingencia-fel',
    'ver-conciliacion-sat',
    'ver-ventas',
    'ver-clientes',
    'evaluar-buro-credito',
    'ver-inventario',
    'ver-costos-compra',
    'ver-margenes',
    'ver-compras',
    'ver-proveedores',
    'ver-rrhh-nomina',
    'liquidar-planilla',
  ],
  Bodeguero: [
    'ver-inventario',
    'solicitar-traslado',
    'despachar-traslado',
    'recibir-traslado',
    'realizar-traslados',
    'ver-entregas',
    'editar-entregas',
  ],
  'Digitador de Compras': [
    'ver-inventario',
    'ver-costos-compra',
    'crear-productos',
    'ver-compras',
    'crear-compras',
    'editar-compras',
    'ver-proveedores',
    'crear-proveedores',
    'editar-proveedores',
  ],
  Rutero: ['ver-entregas', 'editar-entregas', 'emitir-manifiesto-despacho'],
};

export function isValidRole(value: string): value is UserRole {
  return (ALL_ROLES as readonly string[]).includes(value);
}

export function isValidPermission(value: string): value is Permission {
  return (allPermissions as readonly string[]).includes(value);
}
