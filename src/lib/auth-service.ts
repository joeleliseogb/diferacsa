'use client';

import type { UserRole } from './user-service';

export const allPermissions = [
    // 1. Dashboard y General
    'ver-dashboard',
    'usar-asistente-ia',
    'ver-reportes',

    // 2. Punto de Venta (TPV)
    'acceder-tpv',
    'crear-apartados-encargos',
    'cambiar-tarifa-individual-tpv',
    'autorizar-venta-sin-stock',
    'ajustar-stock-tpv',
    'solicitar-traslado-tpv',
    'cobro-directo-tpv',

    // 3. Caja Centralizada y Cobranza
    'acceder-caja',
    'cobrar-facturas-pendientes',
    'abonar-cuenta-cliente',
    'certificar-facturas',
    'cierre-caja',

    // 4. Clientes y Créditos
    'ver-clientes',
    'crear-clientes',
    'editar-clientes',
    'autorizar-credito',
    'evaluar-buro-credito',

    // 5. Ventas, Pedidos y Presupuestos
    'ver-pedidos',
    'crear-pedidos',
    'editar-pedidos',
    'ver-presupuestos',
    'crear-presupuestos',
    'editar-presupuestos',

    // 6. Entregas, Rutas y Despachos
    'ver-entregas',
    'crear-entregas',
    'editar-entregas',
    'emitir-manifiesto-despacho',

    // 7. Inventario, Bodegas y Traslados
    'ver-inventario',
    'crear-productos',
    'editar-productos',
    'realizar-traslados',

    // 8. Compras y Proveedores
    'ver-compras',
    'crear-compras',
    'editar-compras',
    'ver-proveedores',
    'crear-proveedores',
    'editar-proveedores',

    // 9. Facturación y FEL
    'acceder-facturacion',
    'anular-facturas',

    // 10. Taller y Reparaciones
    'acceder-taller',
    'crear-reparaciones',
    'editar-reparaciones',

    // 11. Administración, Terminales y Ajustes
    'acceder-configuracion',
    'gestionar-usuarios',
    'configurar-terminal-local',
    'ejecutar-mantenimiento',
] as const;

export type Permission = typeof allPermissions[number];

export interface PermissionMeta {
    id: Permission;
    label: string;
    description: string;
    module: string;
}

export const permissionDefinitions: Record<Permission, { label: string; description: string; module: string }> = {
    // Dashboard y Analítica
    'ver-dashboard': {
        module: 'Dashboard y Analítica',
        label: 'Ver Dashboard Principal',
        description: 'Acceso a métricas globales de venta, resúmenes financieros y gráficos operativos.',
    },
    'usar-asistente-ia': {
        module: 'Dashboard y Analítica',
        label: 'Usar Asistente IA',
        description: 'Consultas inteligentes, análisis predictivo y reportes mediante IA.',
    },
    'ver-reportes': {
        module: 'Dashboard y Analítica',
        label: 'Ver Reportes y Estadísticas',
        description: 'Acceso a balances, reportes de ventas, compras y análisis de rentabilidad.',
    },

    // Punto de Venta (TPV)
    'acceder-tpv': {
        module: 'Punto de Venta (TPV)',
        label: 'Acceso al Punto de Venta',
        description: 'Operar terminal de mostrador, búsqueda de productos y creación de carritos de venta.',
    },
    'crear-apartados-encargos': {
        module: 'Punto de Venta (TPV)',
        label: 'Crear Apartados y Encargos',
        description: 'Reservar mercadería con anticipos y plazos de entrega pactados con el cliente.',
    },
    'cambiar-tarifa-individual-tpv': {
        module: 'Punto de Venta (TPV)',
        label: 'Cambiar Tarifa por Producto en Línea',
        description: 'Permitir seleccionar tarifa (Normal, Mayorista, Especial) a una línea de producto individual en mostrador.',
    },
    'autorizar-venta-sin-stock': {
        module: 'Punto de Venta (TPV)',
        label: 'Autorizar Venta sin Stock (Supervisor)',
        description: 'Conceder venta con saldo negativo cuando el producto está agotado en todas las bodegas.',
    },
    'ajustar-stock-tpv': {
        module: 'Punto de Venta (TPV)',
        label: 'Ajustar Inventario Físico desde Mostrador',
        description: 'Actualizar las existencias en bodega desde el TPV al confirmar presencia física.',
    },
    'solicitar-traslado-tpv': {
        module: 'Punto de Venta (TPV)',
        label: 'Coordinar Traslados Inmediatos entre Tiendas',
        description: 'Coordinar y registrar traslados de mercadería desde otras sucursales hacia el mostrador actual.',
    },
    'cobro-directo-tpv': {
        module: 'Punto de Venta (TPV)',
        label: 'Cobro Directo en Mostrador',
        description: 'Permitir cobrar y cerrar la venta en mostrador sin forzar envío a caja centralizada.',
    },

    // Caja Centralizada y Cobranza
    'acceder-caja': {
        module: 'Caja Centralizada y Cobranza',
        label: 'Acceso al Módulo de Caja',
        description: 'Visualizar la pantalla del cajero, saldos de turno y flujo de efectivo.',
    },
    'cobrar-facturas-pendientes': {
        module: 'Caja Centralizada y Cobranza',
        label: 'Cobrar Facturas Pendientes y Emitir Recibos',
        description: 'Recibir pagos de ventas enviadas desde mostradores y generar recibos de caja oficiales.',
    },
    'abonar-cuenta-cliente': {
        module: 'Caja Centralizada y Cobranza',
        label: 'Abonar a Cuentas de Crédito de Clientes',
        description: 'Cobrar y amortizar facturas de crédito con saldo pendiente vencidas o por vencerse.',
    },
    'certificar-facturas': {
        module: 'Caja Centralizada y Cobranza',
        label: 'Certificar Facturas FEL (Ventas Emitidas)',
        description: 'Acceso a la pestaña de certificación fiscal de facturas de venta ante la SAT.',
    },
    'cierre-caja': {
        module: 'Caja Centralizada y Cobranza',
        label: 'Cierre de Caja y Arqueos',
        description: 'Efectuar cortes de caja, arqueos y registrar el cierre del turno.',
    },

    // Clientes y Créditos
    'ver-clientes': {
        module: 'Clientes y Créditos',
        label: 'Ver Directorio de Clientes',
        description: 'Consultar información general, teléfonos, NIT y límites de crédito.',
    },
    'crear-clientes': {
        module: 'Clientes y Créditos',
        label: 'Crear Nuevos Clientes',
        description: 'Registrar nuevos clientes en el sistema desde ventas o catálogo.',
    },
    'editar-clientes': {
        module: 'Clientes y Créditos',
        label: 'Editar Información de Clientes',
        description: 'Modificar direcciones, teléfonos, NIT y datos fiscales.',
    },
    'autorizar-credito': {
        module: 'Clientes y Créditos',
        label: 'Autorizar Línea de Crédito y Fiado',
        description: 'Aprobar montos de crédito, ampliaciones de límite y condiciones de pago a clientes calificados.',
    },
    'evaluar-buro-credito': {
        module: 'Clientes y Créditos',
        label: 'Evaluar Scoring y Buró de Crédito',
        description: 'Analizar historial de pagos, antecedentes de mora, solvencia y registrar dictamen de buró externo.',
    },

    // Ventas, Pedidos y Presupuestos
    'ver-pedidos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Ver Pedidos de Venta',
        description: 'Consultar órdenes de pedido y despachos pendientes de preparación.',
    },
    'crear-pedidos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Crear Nuevos Pedidos',
        description: 'Generar pedidos de venta para despacho diferido.',
    },
    'editar-pedidos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Editar y Gestionar Pedidos',
        description: 'Modificar líneas, cambiar estados de pedido y cancelar órdenes.',
    },
    'ver-presupuestos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Ver Cotizaciones y Presupuestos',
        description: 'Consultar ofertas económicas emitidas a clientes.',
    },
    'crear-presupuestos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Crear Presupuestos',
        description: 'Emitir cotizaciones con validez de precios.',
    },
    'editar-presupuestos': {
        module: 'Ventas, Pedidos y Presupuestos',
        label: 'Editar y Convertir Presupuestos',
        description: 'Modificar presupuestos o convertirlos automáticamente en ventas firmes.',
    },

    // Entregas, Rutas y Despachos
    'ver-entregas': {
        module: 'Entregas, Rutas y Despachos',
        label: 'Ver Despachos y Entregas',
        description: 'Consultar la lista de entregas programadas, estados y guías de reparto.',
    },
    'crear-entregas': {
        module: 'Entregas, Rutas y Despachos',
        label: 'Programar Nuevas Entregas',
        description: 'Asignar entregas a domicilio, definir rutería y direcciones de destino.',
    },
    'editar-entregas': {
        module: 'Entregas, Rutas y Despachos',
        label: 'Gestionar Estados de Entrega',
        description: 'Marcar entregas como en ruta, entregadas, reprogramadas o con incidencias.',
    },
    'emitir-manifiesto-despacho': {
        module: 'Entregas, Rutas y Despachos',
        label: 'Emitir Manifiestos de Carga y Despacho Cruzado',
        description: 'Generar manifiestos de ruta en PDF y autorizar despachos cruzados entre bodegas.',
    },

    // Inventario, Bodegas y Traslados
    'ver-inventario': {
        module: 'Inventario, Bodegas y Traslados',
        label: 'Ver Inventario y Existencias',
        description: 'Consultar el catálogo maestro de artículos, existencias por bodega y kardex.',
    },
    'crear-productos': {
        module: 'Inventario, Bodegas y Traslados',
        label: 'Crear Nuevos Artículos',
        description: 'Dar de alta nuevos productos, códigos de barra y familias.',
    },
    'editar-productos': {
        module: 'Inventario, Bodegas y Traslados',
        label: 'Editar Fichas de Producto y Costos',
        description: 'Modificar costos de compra, precios de venta, descripciones y proveedores.',
    },
    'realizar-traslados': {
        module: 'Inventario, Bodegas y Traslados',
        label: 'Crear y Autorizar Traslados entre Bodegas',
        description: 'Gestionar vales de traslado de mercadería entre sucursales y bodegas físicas.',
    },

    // Compras y Proveedores
    'ver-compras': {
        module: 'Compras y Proveedores',
        label: 'Ver Órdenes de Compra y Recepciones',
        description: 'Consultar compras efectuadas y mercadería pendiente de recibir en bodega.',
    },
    'crear-compras': {
        module: 'Compras y Proveedores',
        label: 'Crear Órdenes de Compra',
        description: 'Generar pedidos de reabastecimiento a proveedores comerciales.',
    },
    'editar-compras': {
        module: 'Compras y Proveedores',
        label: 'Gestionar y Recibir Compras',
        description: 'Dar ingreso a mercadería comprada e incrementar el inventario real.',
    },
    'ver-proveedores': {
        module: 'Compras y Proveedores',
        label: 'Ver Directorio de Proveedores',
        description: 'Consultar fabricantes, distribuidores, contactos y plazos de entrega.',
    },
    'crear-proveedores': {
        module: 'Compras y Proveedores',
        label: 'Crear Proveedores',
        description: 'Registrar nuevas empresas proveedoras en el sistema.',
    },
    'editar-proveedores': {
        module: 'Compras y Proveedores',
        label: 'Editar Información de Proveedores',
        description: 'Actualizar condiciones comerciales, plazos de crédito y catálogos.',
    },

    // Facturación y FEL
    'acceder-facturacion': {
        module: 'Facturación y FEL',
        label: 'Acceso al Módulo de Facturación',
        description: 'Ver historial de facturas emitidas, series activas y documentos fiscales.',
    },
    'anular-facturas': {
        module: 'Facturación y FEL',
        label: 'Anular Facturas Fiscales',
        description: 'Procedimiento fiscal de anulación de documentos emitidos ante SAT.',
    },

    // Taller y Reparaciones
    'acceder-taller': {
        module: 'Taller y Servicios',
        label: 'Acceso a Taller de Reparación',
        description: 'Consultar órdenes de servicio, diagnósticos y garantías de clientes.',
    },
    'crear-reparaciones': {
        module: 'Taller y Servicios',
        label: 'Ingresar Nuevas Reparaciones',
        description: 'Recepcionar equipos o herramientas de clientes para reparación.',
    },
    'editar-reparaciones': {
        module: 'Taller y Servicios',
        label: 'Gestionar y Liquidar Reparaciones',
        description: 'Registrar diagnósticos, repuestos consumidos y entrega de equipos reparados.',
    },

    // Administración, Seguridad y Ajustes
    'acceder-configuracion': {
        module: 'Administración y Configuración',
        label: 'Acceso a Configuración General del Sistema',
        description: 'Ver y modificar parámetros globales de la empresa, sucursales y bodegas.',
    },
    'gestionar-usuarios': {
        module: 'Administración y Configuración',
        label: 'Gestión de Usuarios y Matriz de Permisos',
        description: 'Crear usuarios, asignar roles y configurar permisos de acceso al sistema.',
    },
    'configurar-terminal-local': {
        module: 'Administración y Configuración',
        label: 'Acceso a Ajustes de la Terminal Asignada',
        description: 'Configurar parámetros específicos del puesto de trabajo, terminal asignada e impresoras.',
    },
    'ejecutar-mantenimiento': {
        module: 'Administración y Configuración',
        label: 'Mantenimiento del Sistema y Respaldos',
        description: 'Copia de seguridad, vaciado de caché y operaciones técnicas de base de datos.',
    },
};

export const permissionModulesOrder = [
    'Punto de Venta (TPV)',
    'Caja Centralizada y Cobranza',
    'Inventario, Bodegas y Traslados',
    'Entregas, Rutas y Despachos',
    'Facturación y FEL',
    'Clientes y Créditos',
    'Ventas, Pedidos y Presupuestos',
    'Compras y Proveedores',
    'Taller y Servicios',
    'Dashboard y Analítica',
    'Administración y Configuración',
] as const;

export async function hasPermission(role: UserRole, permission: Permission): Promise<boolean> {
    const { getSettings } = await import('./settings-service');
    const settings = await getSettings();
    const permissionsForRole = settings.permissionsByRole[role] || [];
    return permissionsForRole.includes(permission);
}

export async function getPermissionsForRole(role: UserRole): Promise<Permission[]> {
    const { getSettings } = await import('./settings-service');
    const settings = await getSettings();
    return settings.permissionsByRole[role] || [];
}
