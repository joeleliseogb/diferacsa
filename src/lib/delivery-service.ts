
'use client';

import type { OrderWithCustomer } from './customer-service';
import { getOrder, updateOrder } from './customer-service';
import { sellStock } from './product-service';
import type { Order, OrderProduct } from './data';
import { loadStore, saveStore } from './local-store';

export interface DeliveryOrder extends OrderWithCustomer {
}

export interface DeliveryRoute {
    id: string; // RUTA-001
    driver: string;
    date: string;
    status: 'Programada' | 'En Ruta' | 'Completada' | 'Cancelada';
    stops: number;
    totalValue: number;
    totalItems: number;
    dispatchBranchId?: string;
    warehouseId?: string;
    orders: Order[];
}

const initialData: DeliveryRoute[] = [
    { 
        id: "RUTA-001", 
        driver: "Pedro Morales", 
        date: "2024-07-26", 
        status: "En Ruta", 
        stops: 1, 
        totalValue: 800, 
        totalItems: 5,
        warehouseId: 'wh-matriz-1',
        dispatchBranchId: 'branch-matriz',
        orders: [
            { 
                id: 'PED-002', 
                customerId: '3',
                customerName: 'Carlos Mendoza',
                date: '2024-07-26', 
                status: 'En Ruta', 
                total: 'Q800.00', 
                invoiceId: 'FACA-1252', 
                deliveryAddress: { id: 4, street: "Condado Naranjo, Mixco", city: "Guatemala", isPrimary: true },
                products: [ { sku: 'SKU001', name: 'Martillo de Carpintero Profesional', qty: 5, price: 110.00, qtyDelivered: 0 } ]
            }
        ] 
    },
    { 
        id: "RUTA-002", 
        driver: "Sofia Castillo", 
        date: "2024-07-25", 
        status: "Completada", 
        stops: 1, 
        totalValue: 300, 
        totalItems: 5,
        warehouseId: 'wh-sucursal-2',
        dispatchBranchId: 'branch-sucursal-2',
        orders: [
            { 
                id: 'PED-003', 
                customerId: '2',
                customerName: 'Maria García',
                date: '2024-07-26', 
                status: 'Entregado', 
                total: 'Q300.00', 
                invoiceId: 'FACA-1253', 
                deliveryAddress: { id: 3, street: "12 Calle 4-56, Zona 1", city: "Guatemala", isPrimary: true },
                products: [ { sku: 'SKU002', name: 'Destornillador Phillips #2', qty: 5, price: 45.00, qtyDelivered: 5 } ]
            }
        ]
    },
    {
        id: "RUTA-003",
        driver: "Melvin",
        date: "2024-07-27",
        status: "Programada",
        stops: 1,
        totalValue: 3125,
        totalItems: 50,
        warehouseId: 'wh-matriz-2',
        dispatchBranchId: 'branch-matriz',
        orders: [
            {
                id: 'PED-004',
                customerId: '2',
                customerName: 'Maria García (Sujchay)',
                branchId: 'branch-sucursal-2',
                date: '2024-07-27',
                status: 'Listo para Entrega',
                total: 'Q3,125.00',
                invoiceId: 'FACA-1255',
                deliveryAddress: { id: 8, street: "Calle Principal Lote 4, Sector 2", city: "Sujchay", isPrimary: true },
                products: [ { sku: 'CEM-01', name: 'Bolsa de Cemento UGC', qty: 50, price: 62.50, qtyDelivered: 0 } ]
            }
        ]
    }
];

// --- IN-MEMORY DATA STORE ---
const ROUTES_KEY = 'deliveryRoutes';
let memoryRoutes: DeliveryRoute[] = loadStore<DeliveryRoute[]>(ROUTES_KEY, initialData);

// Asegurar que las rutas con despacho cruzado y bodegas estén presentes
if (!memoryRoutes.some(r => r.id === 'RUTA-003') || !memoryRoutes.some(r => r.warehouseId)) {
    memoryRoutes = JSON.parse(JSON.stringify(initialData));
    saveStore(ROUTES_KEY, memoryRoutes);
}

const persistRoutes = () => saveStore(ROUTES_KEY, memoryRoutes);

export async function getDeliveryRoutes(): Promise<DeliveryRoute[]> {
    return JSON.parse(JSON.stringify(memoryRoutes)).sort((a: DeliveryRoute, b: DeliveryRoute) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getDeliveryRoute(id: string): Promise<DeliveryRoute | undefined> {
    const route = memoryRoutes.find(r => r.id === id);
    return route ? JSON.parse(JSON.stringify(route)) : undefined;
}

export async function saveDeliveryRoute(route: DeliveryRoute): Promise<void> {
    for (const deliveryOrder of route.orders) {
        const sourceOrderData = await getOrder(deliveryOrder.id);
        if (sourceOrderData) {
            const { order: sourceOrder, customer } = sourceOrderData;
            
            const isFullyDispatched = sourceOrder.products.every(p => {
                const deliveredQty = deliveryOrder.products.find(dp => dp.sku === p.sku)?.qty || 0;
                return p.qty <= (p.qtyDelivered || 0) + deliveredQty;
            });
            
            sourceOrder.status = isFullyDispatched ? 'En Ruta' : 'Parcialmente Entregado';
            await updateOrder(customer.id, sourceOrder);
        }
    }

    const index = memoryRoutes.findIndex(r => r.id === route.id);
    if (index !== -1) {
        memoryRoutes[index] = JSON.parse(JSON.stringify(route));
    } else {
        memoryRoutes.push(JSON.parse(JSON.stringify(route)));
    }
    persistRoutes();

    // Encolar evento en sincronización diferida
    if (typeof window !== 'undefined') {
        fetch('/api/sync/queue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                entityType: 'Delivery',
                action: 'UPSERT',
                entityId: route.id,
                payload: route,
                originBranch: route.dispatchBranchId === 'branch-sucursal-2' ? 'SUCURSAL-2' : 'MATRIZ',
            }),
        }).catch(() => {});
    }
}

export async function updateDeliveryRoute(updatedRoute: DeliveryRoute): Promise<void> {
    const originalRoute = await getDeliveryRoute(updatedRoute.id);
    
    if (updatedRoute.status === 'Completada' && originalRoute?.status !== 'Completada') {
        // Determinar bodega física de despacho
        const targetWarehouseId = 
            updatedRoute.warehouseId === 'wh-sucursal-2' || updatedRoute.warehouseId === '3' ? 3 :
            updatedRoute.warehouseId === 'wh-matriz-2' || updatedRoute.warehouseId === '2' ? 2 : 1;

        for (const deliveryOrder of updatedRoute.orders) {
            const sourceOrderData = await getOrder(deliveryOrder.id);
            if (sourceOrderData) {
                 const { order: sourceOrder, customer } = sourceOrderData;
                 
                 const productsForHistory: OrderProduct[] = [];

                 deliveryOrder.products.forEach(deliveryProduct => {
                     const sourceProduct = sourceOrder.products.find(p => p.sku === deliveryProduct.sku);
                     if (sourceProduct) {
                         sourceProduct.qtyDelivered = (sourceProduct.qtyDelivered || 0) + deliveryProduct.qty;
                         productsForHistory.push({ ...deliveryProduct, qty: deliveryProduct.qty, qtyDelivered: 0, price: deliveryProduct.price });
                     }
                 });

                 // Descontar inventario de la bodega de despacho seleccionada (soporta Despacho Cruzado)
                 await sellStock(productsForHistory, deliveryOrder.id, targetWarehouseId); 

                 const isFullyDelivered = sourceOrder.products.every(p => p.qty <= p.qtyDelivered);
                 sourceOrder.status = isFullyDelivered ? 'Entregado' : 'Parcialmente Entregado';
                 
                 await updateOrder(customer.id, sourceOrder);
            }
        }
    }
    
    await saveDeliveryRoute(updatedRoute);
}
