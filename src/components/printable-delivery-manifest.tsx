'use client';

import React from 'react';
import type { DeliveryRoute } from '@/lib/delivery-service';
import type { CompanyInfo } from '@/lib/settings-service';

interface PrintableDeliveryManifestProps {
  route: DeliveryRoute;
  companyInfo?: CompanyInfo | null;
}

export const PrintableDeliveryManifest = React.forwardRef<HTMLDivElement, PrintableDeliveryManifestProps>(
  ({ route, companyInfo }, ref) => {
    const isCrossDispatch = route.dispatchBranchId === 'branch-matriz' && 
      route.orders.some(o => (o as any).branchId === 'branch-sucursal-2');

    const originName = 
      route.warehouseId === 'wh-sucursal-2' || route.warehouseId === '3' ? 'Bodega Sujchay (Sucursal 2)' :
      route.warehouseId === 'wh-matriz-2' || route.warehouseId === '2' ? 'Bodega Material Pesado (Casa Matriz Tacaná)' :
      'Bodega Principal / Sala de Ventas (Casa Matriz Tacaná)';

    return (
      <div
        ref={ref}
        className="p-8 max-w-[210mm] mx-auto bg-white text-black font-sans text-xs leading-normal"
        style={{ width: '210mm', minHeight: '297mm' }}
      >
        {/* Encabezado de Empresa */}
        <div className="flex justify-between items-start border-b-2 border-black pb-4 mb-4">
          <div>
            <h1 className="text-xl font-black tracking-tight uppercase">
              {companyInfo?.name || 'FERRETERÍA GONZÁLEZ / DIFERACSA'}
            </h1>
            <p className="text-[11px] text-gray-700">{companyInfo?.address || 'Tacaná, San Marcos, Guatemala'}</p>
            <p className="text-[11px] text-gray-700">NIT: {companyInfo?.nit || 'CF'} • PBX: {companyInfo?.phone || '7760-0000'}</p>
          </div>
          <div className="text-right">
            <div className="inline-block border-2 border-black px-3 py-1 text-center">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-gray-600">Manifiesto de Carga</span>
              <span className="block text-base font-black font-mono">{route.id}</span>
            </div>
            <p className="text-[10px] text-gray-600 mt-1">Fecha: {route.date}</p>
          </div>
        </div>

        {/* Resumen de Logística */}
        <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 border border-gray-300 rounded-lg mb-4">
          <div>
            <p className="text-[10px] uppercase font-bold text-gray-500">Conductor / Chofer Asignado</p>
            <p className="font-bold text-sm text-gray-900">{route.driver || 'No asignado'}</p>
            <p className="text-[10px] text-gray-600 mt-1">Total de Paradas: <span className="font-bold">{route.stops} clientes</span></p>
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-gray-500">Bodega de Salida Física</p>
            <p className="font-bold text-xs text-gray-900">{originName}</p>
            {isCrossDispatch && (
              <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300 rounded">
                ✦ DESPACHO CRUZADO (Abastece pedidos de otra sucursal)
              </span>
            )}
          </div>
        </div>

        {/* Detalle de Pedidos y Entregas por Parada */}
        <div className="space-y-6">
          <h2 className="text-sm font-black uppercase tracking-wider border-b border-gray-300 pb-1">
            Itinerario de Paradas y Carga ({route.orders.length} pedidos)
          </h2>

          {route.orders.map((order, idx) => (
            <div key={order.id || idx} className="border border-gray-300 rounded-lg p-3.5 space-y-2.5 break-inside-avoid">
              <div className="flex justify-between items-start border-b border-gray-200 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-black text-white text-[10px] font-black flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <h3 className="font-bold text-sm">{(order as any).customerName || `Cliente #${(order as any).customerId}`}</h3>
                    <span className="font-mono text-[10px] text-gray-500">Pedido: {order.id}</span>
                  </div>
                  <p className="text-[11px] text-gray-700 mt-1 ml-7">
                    Dirección: <span className="font-semibold">{order.deliveryAddress?.street || 'Dirección de mostrador'}, {order.deliveryAddress?.city || 'Tacaná'}</span>
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold">{order.total}</span>
                </div>
              </div>

              {/* Artículos cargados para esta parada */}
              <table className="w-full text-left text-[11px] border-collapse">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-600">
                    <th className="py-1 font-semibold w-24">Código SKU</th>
                    <th className="py-1 font-semibold">Descripción del Producto</th>
                    <th className="py-1 font-semibold text-right w-24">Cantidad Cargada</th>
                  </tr>
                </thead>
                <tbody>
                  {order.products.map((p, pIdx) => (
                    <tr key={pIdx} className="border-b border-gray-100">
                      <td className="py-1 font-mono">{p.sku}</td>
                      <td className="py-1">{p.name}</td>
                      <td className="py-1 text-right font-bold font-mono">{p.qty} unidades</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Recuadro de Firma de Recepción del Cliente */}
              <div className="mt-3 pt-2 border-t border-dashed border-gray-300 flex justify-between items-end text-[10px]">
                <div className="space-y-1">
                  <p className="text-gray-500 italic">"Recibí a entera satisfacción los productos descritos."</p>
                  <p>Nombre legible: _________________________________________</p>
                </div>
                <div className="text-center w-48 border-t border-black pt-1">
                  <p className="font-bold">Firma o Huella del Cliente</p>
                  <p className="text-[9px] text-gray-500">DPI: ___________________</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Firmas de Control Operativo */}
        <div className="mt-8 pt-4 border-t-2 border-black grid grid-cols-3 gap-6 text-center text-[10px] break-inside-avoid">
          <div className="pt-6 border-t border-black">
            <p className="font-bold uppercase">Despachado en Bodega</p>
            <p className="text-gray-500">Bodeguero Responsable</p>
          </div>
          <div className="pt-6 border-t border-black">
            <p className="font-bold uppercase">{route.driver || 'Conductor'}</p>
            <p className="text-gray-500">Piloto / Transportista</p>
          </div>
          <div className="pt-6 border-t border-black">
            <p className="font-bold uppercase">Liquidación y Cierre</p>
            <p className="text-gray-500">Administración / Logística</p>
          </div>
        </div>
      </div>
    );
  }
);

PrintableDeliveryManifest.displayName = 'PrintableDeliveryManifest';
