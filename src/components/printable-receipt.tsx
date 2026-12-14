'use client';

import Image from 'next/image';
import type { Customer, OrderProduct } from '@/lib/data';
import type { Branch, CompanyInfo } from '@/lib/settings-service';

export interface ReceiptData {
  cart: OrderProduct[];
  total: number;
  customer: Pick<Customer, 'name' | 'nit'> & Partial<Customer>;
  companyInfo: CompanyInfo;
  branchInfo?: Branch;
  invoiceId: string;
  paymentMethod: string; // "Efectivo", "Crédito", "Pendiente"
  widthMm?: '58' | '80';
  sellerName?: string;
  terminalName?: string;
  amountReceived?: number;
  changeAmount?: number;
  footerNote?: string;
  felData?: {
    authNumber?: string;
    batch?: string;
    serial?: string;
    enrolledTimeStamp?: string;
    establishmentNumber?: number;
  };
}

export const PrintableReceipt = ({
  cart,
  total,
  customer,
  companyInfo,
  branchInfo,
  invoiceId,
  paymentMethod,
  widthMm = '80',
  sellerName,
  terminalName,
  amountReceived,
  changeAmount,
  footerNote,
  felData,
}: ReceiptData) => {
  if (!companyInfo) {
    return null;
  }

  const displayInfo = {
    name: branchInfo?.name || companyInfo.name,
    address: branchInfo?.address || companyInfo.address,
    logoUrl: branchInfo?.logoUrl || companyInfo.logoUrl,
  };

  const isCompact = widthMm === '58';
  const now = new Date();
  const showPaymentDetails = paymentMethod === 'Efectivo';

  return (
    <div
      className={`bg-white text-black font-mono ${isCompact ? 'w-[58mm] text-[11px] p-1.5' : 'w-[80mm] text-sm p-2'}`}
    >
      <header className="text-center mb-2 uppercase">
        {displayInfo.logoUrl && (
          <Image
            src={displayInfo.logoUrl}
            alt="Logo"
            width={isCompact ? 48 : 60}
            height={isCompact ? 48 : 60}
            className="object-contain mx-auto mb-1"
            data-ai-hint="company logo"
          />
        )}
        <h1 className={`font-bold ${isCompact ? 'text-xs' : 'text-base'}`}>{displayInfo.name}</h1>
        <p className={isCompact ? 'text-[10px]' : 'text-xs'}>{displayInfo.address}</p>
        <p className={isCompact ? 'text-[10px]' : 'text-xs'}>
          NIT: {companyInfo.nit} | Tel: {companyInfo.phone}
        </p>
      </header>

      <div
        className={`border-y border-dashed border-black py-1 my-2 uppercase ${isCompact ? 'text-[10px]' : 'text-xs'}`}
      >
        <p>Documento: {invoiceId}</p>
        <p>
          Fecha: {now.toLocaleDateString('es-GT')}{' '}
          {now.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' })}
        </p>
        <p>Cliente: {customer.name}</p>
        <p>NIT: {customer.nit || 'C/F'}</p>
        {sellerName && <p>Atendió: {sellerName}</p>}
        {terminalName && <p>Terminal: {terminalName}</p>}
      </div>

      <main>
        <table className={`w-full ${isCompact ? 'text-[10px]' : 'text-xs'}`}>
          <thead className="uppercase">
            <tr className="border-b border-dashed border-black">
              <th className="text-left py-1">Cant</th>
              <th className="text-left w-2/5 py-1">Producto</th>
              {!isCompact && <th className="text-right py-1">P. Unit</th>}
              <th className="text-right py-1">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item) => (
              <tr key={`${item.sku}-${item.name}`} className="align-top uppercase">
                <td className="pr-1">{item.qty}</td>
                <td className="pr-1">{item.name}</td>
                {!isCompact && <td className="text-right pr-1">Q{item.price.toFixed(2)}</td>}
                <td className="text-right">Q{(item.qty * item.price).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>

      <footer className="mt-2 border-t border-dashed border-black pt-2 uppercase">
        <div className={`flex justify-between font-bold ${isCompact ? 'text-base' : 'text-xl'}`}>
          <span>Total:</span>
          <span>Q{total.toFixed(2)}</span>
        </div>
        <div className={`mt-1.5 space-y-0.5 ${isCompact ? 'text-[10px]' : 'text-xs'}`}>
          <p>Forma de Pago: {paymentMethod}</p>
          {typeof amountReceived === 'number' && amountReceived > 0 && (
            <>
              <p>Efectivo Recibido: Q{amountReceived.toFixed(2)}</p>
              <p className="font-bold">
                Vuelto: Q{Math.max(0, changeAmount ?? amountReceived - total).toFixed(2)}
              </p>
            </>
          )}
        </div>

        {felData?.authNumber && (
          <div className="my-2 border-t border-b border-dashed border-black py-1.5 text-center text-xs">
            <p className="font-bold text-[11px] tracking-wider">
              DOCUMENTO TRIBUTARIO ELECTRÓNICO (FEL)
            </p>
            <p className="font-semibold text-[10px] break-all mt-0.5">UUID: {felData.authNumber}</p>
            <div className="flex justify-between text-[10px] font-mono mt-0.5 px-1">
              <span>SERIE: {felData.batch || 'FACA'}</span>
              <span>NO: {felData.serial || '1'}</span>
            </div>
            <p className="text-[10px] mt-0.5">
              ESTABLECIMIENTO SAT:{' '}
              {felData.establishmentNumber || branchInfo?.establishmentNumber || 1}
            </p>
            <p className="text-[9px] text-gray-700">CERTIFICADOR: DIGIFACT GUATEMALA, S.A.</p>
            <p className="text-[9px] text-gray-700">
              FECHA/HORA:{' '}
              {felData.enrolledTimeStamp
                ? new Date(felData.enrolledTimeStamp).toLocaleString('es-GT')
                : now.toLocaleString('es-GT')}
            </p>
          </div>
        )}

        <div className="text-center mt-2">
          <p className={`font-bold ${isCompact ? 'text-xs' : 'text-base'}`}>
            ¡Gracias por su compra!
          </p>
          {showPaymentDetails ? (
            <>
              <p className="text-[11px] mt-1.5 normal-case">
                <b>{footerNote || 'No se aceptan cambios ni devoluciones sin comprobante.'}</b>
              </p>
              <div className="mt-2 h-16 w-full border-2 border-dashed border-gray-400 flex items-center justify-center">
                <span className="text-gray-400 text-sm">SELLO CANCELADO</span>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-bold mt-2">Pase a Caja para realizar su pago</p>
              <p className="text-[11px] normal-case mt-2">
                Nota: Esta venta no se considera pagada si no cuenta con el sello de cancelado.
              </p>
              <div className="mt-2 h-16 w-full border-2 border-dashed border-gray-400 flex items-center justify-center">
                <span className="text-gray-400 text-sm">SELLO CANCELADO</span>
              </div>
            </>
          )}
        </div>
        <div className="text-center mt-2 text-gray-500 text-[10px] normal-case">
          <p>Diferacsa ERP · Ferretería González</p>
        </div>
      </footer>
    </div>
  );
};
