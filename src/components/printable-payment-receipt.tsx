'use client';

import type { CompanyInfo, Branch } from '@/lib/settings-service';
import type { Customer, Supplier } from '@/lib/servicios';
import { format } from 'date-fns';
import Image from 'next/image';

export interface ReceiptData {
    type: 'customerPayment' | 'supplierPayment';
    payment: {
        amount: number;
        method: string;
        date: string;
        documentNumber?: string;
    };
    entity: Customer | Supplier;
    companyInfo: CompanyInfo;
    branchInfo?: Branch;
    appliedTo: {
        id: string; // invoiceId or orderId
        amount: number;
    }[];
    balance: {
        previous: number;
        new: number;
    };
    format?: 'ticket_80mm' | 'standard_pdf';
    cashierName?: string;
    terminalName?: string;
    felData?: {
        authNumber?: string;
        batch?: string;
        serial?: string;
        enrolledTimeStamp?: string;
        establishmentNumber?: number;
    };
}

export const PrintablePaymentReceipt = ({ 
    type, 
    payment, 
    entity, 
    companyInfo, 
    branchInfo, 
    appliedTo, 
    balance,
    format = 'ticket_80mm',
    cashierName,
    terminalName,
    felData
}: ReceiptData) => {
  if (!companyInfo) {
    return null;
  }
  
  const displayInfo = {
    name: branchInfo?.name || companyInfo.name,
    address: branchInfo?.address || companyInfo.address,
    logoUrl: branchInfo?.logoUrl || companyInfo.logoUrl
  };

  const isCustomerPayment = type === 'customerPayment';

  // --- FORMATO TICKET TÉRMICO 80MM (ROLLO POS) ---
  if (format === 'ticket_80mm') {
    return (
      <div className="bg-white text-black p-4 font-mono text-xs w-[80mm] max-w-[80mm] leading-tight select-none border border-gray-200">
        {/* Encabezado Centrado */}
        <div className="text-center space-y-1 mb-2">
          {displayInfo.logoUrl && (
            <div className="flex justify-center mb-1">
              <Image src={displayInfo.logoUrl} alt="Logo" width={60} height={60} className="object-contain" />
            </div>
          )}
          <h1 className="font-bold text-sm uppercase tracking-tight">{displayInfo.name}</h1>
          <p className="text-[11px] text-gray-700">{displayInfo.address}</p>
          {companyInfo.nit && <p className="text-[11px]">NIT: {companyInfo.nit}</p>}
          {companyInfo.phone && <p className="text-[11px]">TEL: {companyInfo.phone}</p>}
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Título de Documento */}
        <div className="text-center space-y-0.5 mb-2">
          <p className="font-bold text-xs uppercase tracking-wide">
            *** {isCustomerPayment ? 'RECIBO DE CAJA' : 'COMPROBANTE DE EGRESO'} ***
          </p>
          {payment.documentNumber && (
            <p className="font-bold text-xs">NO. RECIBO: {payment.documentNumber}</p>
          )}
          <p className="text-[11px]">FECHA: {new Date(payment.date).toLocaleString('es-GT')}</p>
          {(cashierName || terminalName) && (
            <p className="text-[10px] text-gray-700">
              {terminalName && `TERM: ${terminalName} `}
              {cashierName && `| CAJ: ${cashierName}`}
            </p>
          )}
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Datos del Cliente / Proveedor */}
        <div className="space-y-0.5 mb-2 text-[11px]">
          <p className="font-bold">{isCustomerPayment ? 'CLIENTE:' : 'PROVEEDOR:'}</p>
          <p className="font-semibold uppercase">{entity.name}</p>
          <p>NIT: {entity.nit || 'C/F'}</p>
          {(entity as any).phone && <p>TEL: {(entity as any).phone}</p>}
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Detalle de Facturas o Documentos Aplicados */}
        <div className="mb-2">
          <p className="font-bold text-[11px] mb-1">DOCUMENTOS APLICADOS:</p>
          <table className="w-full text-[11px]">
            <thead>
              <tr className="border-b border-dashed border-gray-400">
                <th className="text-left py-0.5">DOCTO</th>
                <th className="text-right py-0.5">ABONO</th>
              </tr>
            </thead>
            <tbody>
              {appliedTo.map((item, index) => (
                <tr key={index}>
                  <td className="py-0.5">{item.id}</td>
                  <td className="text-right py-0.5 font-bold">Q{item.amount.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Resumen del Pago */}
        <div className="space-y-1 mb-2">
          <div className="flex justify-between text-sm font-bold">
            <span>TOTAL RECIBIDO:</span>
            <span>Q{payment.amount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span>FORMA DE PAGO:</span>
            <span className="font-semibold">{payment.method.toUpperCase()}</span>
          </div>
          {payment.documentNumber && (
            <div className="flex justify-between text-[11px]">
              <span>REFERENCIA:</span>
              <span>{payment.documentNumber}</span>
            </div>
          )}
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Datos Oficiales de Certificación FEL (SAT) */}
        {felData?.authNumber && (
          <div className="my-2 border border-dashed border-gray-400 p-2 text-center text-[10px] space-y-0.5 bg-gray-50/50">
            <p className="font-bold text-[11px] uppercase tracking-wide">*** FACTURA ELECTRÓNICA FEL ***</p>
            <p className="font-bold break-all text-[9px] text-gray-800">UUID: {felData.authNumber}</p>
            <div className="flex justify-between font-mono text-[10px] pt-0.5">
              <span>SERIE: {felData.batch || 'FACA'}</span>
              <span>NO: {felData.serial || '1'}</span>
            </div>
            <p className="text-[10px]">ESTABLECIMIENTO SAT: {felData.establishmentNumber || branchInfo?.establishmentNumber || 1}</p>
            <p className="text-[9px] text-gray-600">CERTIFICADOR: DIGIFACT GUATEMALA (SAT)</p>
            <p className="text-[9px] text-gray-600">FECHA CERT: {felData.enrolledTimeStamp ? new Date(felData.enrolledTimeStamp).toLocaleString('es-GT') : new Date().toLocaleString('es-GT')}</p>
          </div>
        )}

        {/* Saldo de Cuenta */}
        <div className="space-y-0.5 mb-3 text-[11px]">
          <div className="flex justify-between">
            <span>SALDO ANTERIOR:</span>
            <span>Q{balance.previous.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-800">
            <span>(-) ABONO ACTUAL:</span>
            <span>Q{payment.amount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold border-t border-gray-400 pt-0.5">
            <span>NUEVO SALDO:</span>
            <span>Q{balance.new.toFixed(2)}</span>
          </div>
        </div>

        <div className="border-t border-dashed border-black my-2" />

        {/* Pie de Página */}
        <div className="text-center space-y-1 pt-1 text-[11px]">
          <p className="font-bold">¡GRACIAS POR SU PAGO!</p>
          <p className="text-[10px] text-gray-600">Conserve este comprobante para cualquier aclaración.</p>
          <p className="text-[9px] text-gray-500 font-sans pt-1">Diferacsa - Sistema de Gestión & TPV</p>
        </div>
      </div>
    );
  }

  // --- FORMATO ESTÁNDAR COMPROBANTE CARTA / MEDIA CARTA ---
  return (
    <div className="bg-white text-black p-8 font-sans text-sm w-[210mm] min-h-[297mm]">
      <header className="flex justify-between items-start mb-8 pb-4 border-b">
        <div className="flex items-center gap-4">
          {displayInfo.logoUrl && (
            <Image src={displayInfo.logoUrl} alt="Logo" width={80} height={80} className="object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{displayInfo.name}</h1>
            <p className="text-sm text-gray-600">{displayInfo.address}</p>
            {companyInfo.nit && <p className="text-xs text-gray-600">NIT: {companyInfo.nit}</p>}
            {companyInfo.phone && <p className="text-xs text-gray-600">Tel: {companyInfo.phone}</p>}
          </div>
        </div>
        <div className="text-right space-y-1">
          <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-base rounded">
            {isCustomerPayment ? 'RECIBO DE CAJA' : 'COMPROBANTE DE EGRESO'}
          </span>
          {payment.documentNumber && (
            <p className="font-mono font-bold text-sm text-gray-800">No. {payment.documentNumber}</p>
          )}
          <p className="font-mono text-xs text-gray-600">Fecha: {new Date(payment.date).toLocaleString('es-GT')}</p>
          {(cashierName || terminalName) && (
            <p className="text-xs text-gray-500">
              {terminalName && `Terminal: ${terminalName} `}
              {cashierName && `| Atendido por: ${cashierName}`}
            </p>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="border border-gray-300 p-4 rounded-lg bg-gray-50/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2 border-b border-gray-200 pb-1">
              {isCustomerPayment ? 'Recibimos de:' : 'Pagado a:'}
            </h3>
            <p className="font-bold text-lg text-gray-900">{entity.name}</p>
            <p className="text-sm text-gray-700">NIT: {entity.nit || 'C/F'}</p>
            {(entity as any).address && <p className="text-xs text-gray-600">Dirección: {(entity as any).address}</p>}
            {(entity as any).phone && <p className="text-xs text-gray-600">Teléfono: {(entity as any).phone}</p>}
        </div>
        <div className="border border-gray-300 p-4 rounded-lg bg-gray-50/50">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2 border-b border-gray-200 pb-1">
              Detalle del Pago
            </h3>
            <div className="space-y-1">
              <p className="flex justify-between items-baseline">
                <span className="text-gray-600">{isCustomerPayment ? 'Monto Recibido:' : 'Monto Pagado:'}</span> 
                <span className="font-bold text-xl text-emerald-700">Q{payment.amount.toFixed(2)}</span>
              </p>
              <p className="flex justify-between text-xs">
                <span className="text-gray-600">Forma de Pago:</span> 
                <span className="font-semibold text-gray-900">{payment.method}</span>
              </p>
              {payment.documentNumber && (
                <p className="flex justify-between text-xs">
                  <span className="text-gray-600">No. Referencia / Cheque:</span> 
                  <span className="font-mono text-gray-900">{payment.documentNumber}</span>
                </p>
              )}
            </div>
        </div>
      </div>
      
      <main className="mb-6">
        <h3 className="font-bold text-sm uppercase tracking-wider text-gray-700 mb-2 border-b pb-1">
          Aplicación del Pago a Facturas
        </h3>
        <table className="w-full text-left border">
          <thead className="bg-gray-100 border-b">
            <tr>
              <th className="p-2.5 text-xs font-semibold text-gray-700">{isCustomerPayment ? 'Factura Aplicada' : 'Orden de Compra Aplicada'}</th>
              <th className="p-2.5 text-xs font-semibold text-gray-700 text-right">Monto Abonado</th>
            </tr>
          </thead>
          <tbody>
            {appliedTo.map((item, index) => (
              <tr key={index} className="border-b last:border-b-0 hover:bg-gray-50">
                <td className="p-2.5 font-mono text-sm font-medium">{item.id}</td>
                <td className="p-2.5 text-right font-bold text-sm text-gray-900">Q{item.amount.toFixed(2)}</td>
              </tr>
            ))}
            <tr className="bg-gray-50 font-bold border-t-2 border-gray-400">
                <td className="p-2.5 text-base">Total Abonado</td>
                <td className="p-2.5 text-right text-base text-emerald-800">Q{payment.amount.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </main>

      <div className="border border-gray-300 p-4 rounded-lg bg-gray-50/50 mb-10">
        <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2 border-b border-gray-200 pb-1">
          Estado de Cuenta del Cliente
        </h3>
        <table className="w-full text-sm">
            <tbody>
                <tr>
                  <td className="py-1 text-gray-600">Saldo Anterior:</td>
                  <td className="text-right font-medium">Q{balance.previous.toFixed(2)}</td>
                </tr>
                <tr className={isCustomerPayment ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                  <td className="py-1">{isCustomerPayment ? '(-) Abono Aplicado:' : '(+) Abono Aplicado:'}</td>
                  <td className="text-right">Q{payment.amount.toFixed(2)}</td>
                </tr>
                <tr className="font-bold border-t border-gray-300 text-base">
                  <td className="py-2 text-gray-900">Nuevo Saldo Pendiente:</td>
                  <td className="text-right text-gray-900">Q{balance.new.toFixed(2)}</td>
                </tr>
            </tbody>
        </table>
      </div>

      {/* Certificación SAT FEL para documento tamaño carta */}
      {felData?.authNumber && (
        <div className="mt-4 p-4 border border-emerald-300 bg-emerald-50/40 rounded-md text-xs">
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold text-emerald-900 text-sm">CERTIFICACIÓN FEL SAT (DIGIFACT)</span>
            <span className="text-xs text-emerald-700">Establecimiento SAT No. {felData.establishmentNumber || branchInfo?.establishmentNumber || 1}</span>
          </div>
          <p className="font-mono text-gray-800"><span className="font-semibold text-gray-600">No. Autorización (UUID):</span> {felData.authNumber}</p>
          <div className="flex gap-8 font-mono text-gray-800 mt-1">
            <p><span className="font-semibold text-gray-600">Serie:</span> {felData.batch || 'FACA'}</p>
            <p><span className="font-semibold text-gray-600">Número Correlativo:</span> {felData.serial || '1'}</p>
            <p><span className="font-semibold text-gray-600">Fecha Certificación:</span> {felData.enrolledTimeStamp ? new Date(felData.enrolledTimeStamp).toLocaleString('es-GT') : new Date().toLocaleString('es-GT')}</p>
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Certificado por Digifact Servicios, S.A. Nit: 54891191 como Certificador Autorizado SAT DTE.</p>
        </div>
      )}
        
      <div className="mt-20 grid grid-cols-2 gap-16">
          <div className="text-center border-t border-black pt-2">
              <p className="text-xs uppercase font-medium text-gray-700">Firma del Cliente / Receptor</p>
          </div>
          <div className="text-center border-t border-black pt-2">
              <p className="text-xs uppercase font-medium text-gray-700">Firma y Sello de Caja Central</p>
          </div>
      </div>
    </div>
  );
};
