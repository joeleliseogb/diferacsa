

'use client'

import { useState, useEffect, useMemo, useRef } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, DollarSign, ArrowUp, ArrowDown, Banknote, Search, FileText, Printer, LockKeyholeOpen, PiggyBank, Receipt, History, WalletCards, LogOut, HandCoins, HardHat, Coins, CheckCircle2, AlertTriangle, Eye, EyeOff, Scale, ShieldCheck, Clock, User, Check, Building, FileCheck, ArrowLeftRight, Layers, Percent } from "lucide-react";
import type { Branch, PaymentMethod, PurchaseOrderWithSupplier, PosTerminal, CompanyInfo, Closure, Movement, InvoiceWithCustomerAndBalance, PosSettings, Settings, Customer, BulkPaymentResult, Supplier, BulkSupplierPaymentResult, ReservationWithDetails } from "@/lib/servicios";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getAllInvoices, registerPayment, getCashRegisterMovements, addCashRegisterMovement, getAllPurchaseOrders, getCompanyInfo, getBranches, getPosTerminals, getClosures, saveClosure, getPaymentMethods, getSupplier, updatePurchaseOrder, getPosSettings, getSettings, getCustomers, registerBulkPayment, getSuppliers, registerBulkSupplierPayment, getAllReservations, saveReservation, certifyInvoice } from '@/lib/servicios';
import { isToday, parseISO, isPast, format, startOfToday } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { PrintableCashRegisterReport, type ReportData } from "@/components/printable-cash-register-report";
import { PrintablePaymentReceipt, type ReceiptData } from "@/components/printable-payment-receipt";
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/auth-context";
import { usePermissions } from "@/hooks/use-permissions";

export default function PaginaCajero() {
    const { toast } = useToast();
    const { user } = useAuth();
    const { hasPermission } = usePermissions();
    const canCollectInvoices = hasPermission('cobrar-facturas-pendientes');
    const canPayCustomerDebt = hasPermission('abonar-cuenta-cliente');
    const canCertifyInvoices = hasPermission('certificar-facturas');
    const canCloseRegister = hasPermission('cierre-caja');
    const [sucursales, setSucursales] = useState<Branch[]>([]);
    const [terminales, setTerminales] = useState<PosTerminal[]>([]);
    const [sucursalSeleccionada, setSucursalSeleccionada] = useState<string>("");
    const [terminalSeleccionada, setTerminalSeleccionada] = useState<string>("");
    const [movimientos, setMovimientos] = useState<Movement[]>([]);
    const [cierres, setCierres] = useState<Closure[]>([]);
    const [dialogoAbierto, setDialogoAbierto] = useState(false);
    const [dialogoAperturaAbierto, setDialogoAperturaAbierto] = useState(false);
    const [montoApertura, setMontoApertura] = useState('');
    const [nuevoMovimiento, setNuevoMovimiento] = useState({ tipo: 'Salida Manual', concepto: '', monto: '' });
    const [ventasPendientes, setVentasPendientes] = useState<InvoiceWithCustomerAndBalance[]>([]);
    const [ordenesPorPagar, setOrdenesPorPagar] = useState<PurchaseOrderWithSupplier[]>([]);
    const [facturaSeleccionada, setFacturaSeleccionada] = useState<InvoiceWithCustomerAndBalance | null>(null);
    const [ordenSeleccionada, setOrdenSeleccionada] = useState<PurchaseOrderWithSupplier | null>(null);
    const [dialogoPagoAbierto, setDialogoPagoAbierto] = useState(false);
    const [dialogoPagoProveedorAbierto, setDialogoPagoProveedorAbierto] = useState(false);
    const [detallesPago, setDetallesPago] = useState({ monto: '', metodo: '', documentNumber: '' });
    const [metodosPago, setMetodosPago] = useState<PaymentMethod[]>([]);
    const [terminoBusquedaCobrar, setTerminoBusquedaCobrar] = useState('');
    const [terminoBusquedaPagar, setTerminoBusquedaPagar] = useState('');
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);

    const [dialogoAbonoAbierto, setDialogoAbonoAbierto] = useState(false);
    const [clienteAbono, setClienteAbono] = useState<Customer | null>(null);
    const [montoAbono, setMontoAbono] = useState('');
    const [estrategiaAbono, setEstrategiaAbono] = useState<'fifo' | 'lifo'>('fifo');
    const [porcentajeAbono, setPorcentajeAbono] = useState<string>('100');

    const [dialogoAbonoProveedorAbierto, setDialogoAbonoProveedorAbierto] = useState(false);
    const [proveedorAbono, setProveedorAbono] = useState<Supplier | null>(null);
    const [montoAbonoProveedor, setMontoAbonoProveedor] = useState('');

    const [dialogoCierreAbierto, setDialogoCierreAbierto] = useState(false);
    const [montoContado, setMontoContado] = useState('');
    const [denominaciones, setDenominaciones] = useState<Record<string, number>>({
        q200: 0,
        q100: 0,
        q50: 0,
        q20: 0,
        q10: 0,
        q5: 0,
        q1: 0,
        q050: 0,
        q025: 0,
        q010: 0,
    });
    const [arqueoRevelado, setArqueoRevelado] = useState(false);

    const totalDenominaciones = useMemo(() => {
        return (
            (denominaciones.q200 || 0) * 200 +
            (denominaciones.q100 || 0) * 100 +
            (denominaciones.q50 || 0) * 50 +
            (denominaciones.q20 || 0) * 20 +
            (denominaciones.q10 || 0) * 10 +
            (denominaciones.q5 || 0) * 5 +
            (denominaciones.q1 || 0) * 1 +
            (denominaciones.q050 || 0) * 0.5 +
            (denominaciones.q025 || 0) * 0.25 +
            (denominaciones.q010 || 0) * 0.1
        );
    }, [denominaciones]);

    const handleDenominacionChange = (key: string, val: string) => {
        const count = parseInt(val, 10) || 0;
        setDenominaciones(prev => {
            const updated = { ...prev, [key]: Math.max(0, count) };
            const nuevoTotal = (
                (key === 'q200' ? count : (updated.q200 || 0)) * 200 +
                (key === 'q100' ? count : (updated.q100 || 0)) * 100 +
                (key === 'q50' ? count : (updated.q50 || 0)) * 50 +
                (key === 'q20' ? count : (updated.q20 || 0)) * 20 +
                (key === 'q10' ? count : (updated.q10 || 0)) * 10 +
                (key === 'q5' ? count : (updated.q5 || 0)) * 5 +
                (key === 'q1' ? count : (updated.q1 || 0)) * 1 +
                (key === 'q050' ? count : (updated.q050 || 0)) * 0.5 +
                (key === 'q025' ? count : (updated.q025 || 0)) * 0.25 +
                (key === 'q010' ? count : (updated.q010 || 0)) * 0.1
            );
            setMontoContado(nuevoTotal.toFixed(2));
            return updated;
        });
    };

    const [datosReporte, setDatosReporte] = useState<ReportData | null>(null);
    const [infoEmpresa, setInfoEmpresa] = useState<CompanyInfo | null>(null);
    const printableRef = useRef<HTMLDivElement>(null);
    const printableReceiptRef = useRef<HTMLDivElement>(null);
    const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
    const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
    const [activeReceiptFormat, setActiveReceiptFormat] = useState<'ticket_80mm' | 'standard_pdf'>('ticket_80mm');

    // Certificación de ventas FEL
    const [terminoBusquedaCertificar, setTerminoBusquedaCertificar] = useState('');
    const [filtroCertificacion, setFiltroCertificacion] = useState<'todas' | 'pendientes' | 'certificadas'>('todas');

    // Abono a cuenta de cliente
    const [busquedaClienteAbono, setBusquedaClienteAbono] = useState('');
    const [facturaSeleccionadaAbonoId, setFacturaSeleccionadaAbonoId] = useState<string>('all');

    
    const [settings, setSettings] = useState<Settings | null>(null);

    const [totalesDialogoCierre, setTotalesDialogoCierre] = useState({ ingresos: 0, egresos: 0 });
    const [dialogoPostCierreAbierto, setDialogoPostCierreAbierto] = useState(false);
    const [opcionPostCierre, setOpcionPostCierre] = useState<'leave' | 'withdraw'>('leave');

    const [reservations, setReservations] = useState<ReservationWithDetails[]>([]);
    const [selectedReservation, setSelectedReservation] = useState<ReservationWithDetails | null>(null);
    const [reservationPaymentAmount, setReservationPaymentAmount] = useState<number>(0);
    const [isReservationPaymentOpen, setIsReservationPaymentOpen] = useState(false);
    const [terminoBusquedaReservations, setTerminoBusquedaReservations] = useState('');


    const cargarDependencias = async () => {
        const [sucursalesData, metodosPagoData, facturasData, movimientosData, ordenesData, empresaData, terminalesData, cierresData, settingsData, customersData, suppliersData, reservationsData] = await Promise.all([
            getBranches(),
            getPaymentMethods(),
            getAllInvoices(),
            getCashRegisterMovements(),
            getAllPurchaseOrders(),
            getCompanyInfo(),
            getPosTerminals(),
            getClosures(),
            getSettings(),
            getCustomers(),
            getSuppliers(),
            getAllReservations()
        ]);
        
        setSucursales(sucursalesData);
        if (sucursalesData.length > 0 && !sucursalSeleccionada) {
            setSucursalSeleccionada(sucursalesData[0].id.toString());
        }
        
        setMetodosPago(metodosPagoData);
        setVentasPendientes(facturasData);
        setOrdenesPorPagar(ordenesData);
        setMovimientos(movimientosData);
        setCierres(cierresData);
        setInfoEmpresa(empresaData);
        setTerminales(terminalesData);
        setSettings(settingsData);
        if (settingsData?.posSettings?.receiptPrinterFormat) {
            setActiveReceiptFormat(settingsData.posSettings.receiptPrinterFormat);
        }
        setCustomers(customersData);
        setSuppliers(suppliersData);
        setReservations(reservationsData);
    }

    useEffect(() => {
        cargarDependencias();
        const intervalId = setInterval(cargarDependencias, 5000); // Polling every 5 seconds
        return () => {
            clearInterval(intervalId);
        };
    }, []);
    
    const cajaAbiertaHoy = useMemo(() => {
        if (!sucursalSeleccionada || !settings) return false;
        if(settings.cashRegisterWorkflow === 'flexible') return true; // Siempre abierta en modo flexible

        return movimientos.some(m => 
            m.tipo === 'Apertura' &&
            m.branchId === sucursalSeleccionada &&
            (!terminalSeleccionada || m.terminalId === terminalSeleccionada) &&
            isToday(parseISO(m.fecha))
        );
    }, [movimientos, sucursalSeleccionada, terminalSeleccionada, settings]);
    
    const modoEstrictoCaja = useMemo(() => {
        return settings?.cashRegisterWorkflow === 'strict';
    }, [settings]);

    const puedeOperarCaja = useMemo(() => {
        if (!modoEstrictoCaja) return true; // Si no es modo estricto, siempre se puede operar.
        return cajaAbiertaHoy;
    }, [modoEstrictoCaja, cajaAbiertaHoy]);

    const mostrarToastCajaCerrada = () => {
        toast({
            title: 'Caja Cerrada',
            description: 'Debes abrir la caja antes de registrar movimientos.',
            variant: 'destructive'
        });
    }

    const terminalesFiltradas = useMemo(() => {
        if (!sucursalSeleccionada) return [];
        const branch = sucursales.find(s => s.id.toString() === sucursalSeleccionada);
        if (!branch) return [];
        return terminales.filter(t => t.branch === branch.name);
    }, [terminales, sucursalSeleccionada, sucursales]);
    
    useEffect(() => {
        setTerminalSeleccionada("");
    }, [sucursalSeleccionada]);

    const movimientosFiltrados = useMemo(() => {
        let items = movimientos.filter(m => m.branchId === sucursalSeleccionada);
        if (terminalSeleccionada) {
            items = items.filter(m => m.terminalId?.toString() === terminalSeleccionada);
        }
        return items.sort((a,b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
    }, [movimientos, sucursalSeleccionada, terminalSeleccionada]);

    const parseQ = (val?: string | number): number => {
        if (typeof val === 'number') return val;
        return parseFloat(String(val || '0').replace(/[Q,]/g, '')) || 0;
    };

    const getDiasVencimiento = (dueDate?: string) => {
        if (!dueDate) return { dias: 0, esVencida: false, texto: 'Sin vencimiento' };
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const due = new Date(dueDate);
        due.setHours(0, 0, 0, 0);
        const diffTime = due.getTime() - today.getTime();
        const dias = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (dias < 0) {
            return { dias, esVencida: true, texto: `Vencida hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}` };
        } else if (dias === 0) {
            return { dias: 0, esVencida: false, texto: 'Vence hoy' };
        } else {
            return { dias, esVencida: false, texto: `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}` };
        }
    };

    const facturasFiltradas = useMemo(() => {
        const facturasPendientes = ventasPendientes.filter(f => {
            const hasRemainingBalance = f.remaining > 0;
            const isPendingStatus = ['Pendiente de Pago', 'Pago Parcial', 'Certificado', 'Pago en Obra', 'Pendiente'].includes(f.status);
            return hasRemainingBalance && isPendingStatus;
        });
    
        if (!terminoBusquedaCobrar) return facturasPendientes;
    
        const termino = terminoBusquedaCobrar.toLowerCase();
        return facturasPendientes.filter(v => 
            v.invoice.toLowerCase().includes(termino) ||
            v.customerName.toLowerCase().includes(termino) ||
            (v.sellerName && v.sellerName.toLowerCase().includes(termino)) ||
            (v.terminalId && v.terminalId.toLowerCase().includes(termino)) ||
            v.status.toLowerCase().includes(termino) ||
            v.date.includes(termino)
        );
    }, [ventasPendientes, terminoBusquedaCobrar]);

    // Todas las ventas para la pestaña "Certificar Ventas"
    const todasLasVentasFiltradas = useMemo(() => {
        let items = [...ventasPendientes];
        if (filtroCertificacion === 'certificadas') {
            items = items.filter(v => v.certifiedAt || v.felUuid || v.status === 'Certificado');
        } else if (filtroCertificacion === 'pendientes') {
            items = items.filter(v => !v.certifiedAt && !v.felUuid && v.status !== 'Certificado' && v.status !== 'Anulado');
        }

        if (!terminoBusquedaCertificar) return items;
        const termino = terminoBusquedaCertificar.toLowerCase();
        return items.filter(v =>
            v.invoice.toLowerCase().includes(termino) ||
            v.customerName.toLowerCase().includes(termino) ||
            (v.sellerName && v.sellerName.toLowerCase().includes(termino)) ||
            (v.felUuid && v.felUuid.toLowerCase().includes(termino)) ||
            v.date.includes(termino)
        );
    }, [ventasPendientes, filtroCertificacion, terminoBusquedaCertificar]);

    // Clientes que deben facturas
    const clientesConDeuda = useMemo(() => {
        const map = new Map<string, { customer: Customer; pendingInvoices: InvoiceWithCustomerAndBalance[]; totalDebt: number }>();
        
        ventasPendientes.filter(v => v.remaining > 0 && v.status !== 'Anulado').forEach(inv => {
            const key = inv.customerId || inv.customerName;
            if (!map.has(key)) {
                const found = customers.find(c => c.id === inv.customerId || c.name === inv.customerName) || {
                    id: inv.customerId,
                    name: inv.customerName,
                    nit: 'C/F',
                    currentBalance: `Q${inv.remaining.toFixed(2)}`,
                    phones: [],
                    addresses: [],
                } as unknown as Customer;
                map.set(key, { customer: found, pendingInvoices: [inv], totalDebt: inv.remaining });
            } else {
                const item = map.get(key)!;
                item.pendingInvoices.push(inv);
                item.totalDebt += inv.remaining;
            }
        });

        // Asegurar que si un cliente en customers tiene saldo pendiente también esté
        customers.filter(c => c.id !== '0').forEach(c => {
            const bal = typeof c.currentBalance === 'number' ? c.currentBalance : parseFloat(String(c.currentBalance || '0').replace(/[Q,]/g, '')) || 0;
            if (bal > 0 && !map.has(c.id) && !map.has(c.name)) {
                map.set(c.id, { customer: c, pendingInvoices: [], totalDebt: bal });
            }
        });

        return Array.from(map.values());
    }, [ventasPendientes, customers]);

    const clientesConDeudaFiltrados = useMemo(() => {
        if (!busquedaClienteAbono) return clientesConDeuda;
        const q = busquedaClienteAbono.toLowerCase();
        return clientesConDeuda.filter(({ customer }) =>
            customer.name.toLowerCase().includes(q) ||
            (customer.nit && customer.nit.toLowerCase().includes(q))
        );
    }, [clientesConDeuda, busquedaClienteAbono]);

    const facturasClienteActual = useMemo(() => {
        if (!clienteAbono) return [];
        return ventasPendientes.filter(v =>
            (v.customerId === clienteAbono.id || v.customerName === clienteAbono.name) &&
            v.remaining > 0 &&
            v.status !== 'Anulado'
        );
    }, [clienteAbono, ventasPendientes]);

    const deudaTotalClienteActual = useMemo(() => {
        if (!clienteAbono) return 0;
        if (facturasClienteActual.length > 0) {
            return facturasClienteActual.reduce((sum, f) => sum + f.remaining, 0);
        }
        return typeof clienteAbono.currentBalance === 'number' ? clienteAbono.currentBalance : parseFloat(String(clienteAbono.currentBalance || '0').replace(/[Q,]/g, '')) || 0;
    }, [clienteAbono, facturasClienteActual]);

    const baseDeudaActual = useMemo(() => {
        if (facturaSeleccionadaAbonoId && facturaSeleccionadaAbonoId !== 'all') {
            const inv = facturasClienteActual.find(f => f.invoice === facturaSeleccionadaAbonoId);
            return inv ? inv.remaining : 0;
        }
        return deudaTotalClienteActual;
    }, [facturaSeleccionadaAbonoId, facturasClienteActual, deudaTotalClienteActual]);

    const aplicarPorcentaje = (pct: number) => {
        setPorcentajeAbono(pct.toString());
        if (baseDeudaActual > 0) {
            const montoCalculado = (baseDeudaActual * pct) / 100;
            setMontoAbono(montoCalculado.toFixed(2));
        }
    };

    const handlePorcentajeChange = (nuevoPorcentaje: string) => {
        setPorcentajeAbono(nuevoPorcentaje);
        const num = parseFloat(nuevoPorcentaje);
        if (!isNaN(num) && num >= 0 && baseDeudaActual > 0) {
            const montoCalculado = (baseDeudaActual * num) / 100;
            setMontoAbono(montoCalculado.toFixed(2));
        }
    };

    const handleMontoAbonoChange = (nuevoMonto: string) => {
        setMontoAbono(nuevoMonto);
        const num = parseFloat(nuevoMonto);
        if (!isNaN(num) && baseDeudaActual > 0) {
            const pct = (num / baseDeudaActual) * 100;
            setPorcentajeAbono(pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1));
        } else {
            setPorcentajeAbono('');
        }
    };

    const ordenesFiltradas = useMemo(() => {
        const ordenesPendientes = ordenesPorPagar.filter(o => {
            const total = parseFloat(o.total.replace(/Q|,/g, '')) || 0;
            const paid = (o.payments || []).reduce((s, p) => s + p.amount, 0);
            return total > paid;
        });

        if (!terminoBusquedaPagar) return ordenesPendientes;
        const termino = terminoBusquedaPagar.toLowerCase();
        return ordenesPendientes.filter(o => 
            (o.order.toLowerCase().includes(termino) ||
            o.supplierName.toLowerCase().includes(termino) ||
            o.status.toLowerCase().includes(termino) ||
            o.date.includes(termino))
        );
    }, [ordenesPorPagar, terminoBusquedaPagar]);
    
    const reservationsFiltradas = useMemo(() => {
        const pendingReservations = reservations.filter(r => 
            r.remainingBalance > 0 &&
            (r.status === 'Pendiente' || r.status === 'Esperando Surtido') &&
            r.warehouseId === sucursalSeleccionada
        );
        if (!terminoBusquedaReservations) return pendingReservations;
        const termino = terminoBusquedaReservations.toLowerCase();
        return pendingReservations.filter(r => 
            r.id.toLowerCase().includes(termino) ||
            r.customerName.toLowerCase().includes(termino) ||
            r.type.toLowerCase().includes(termino)
        );
    }, [reservations, terminoBusquedaReservations, sucursalSeleccionada]);


    const totalPorCobrar = useMemo(() => {
        return facturasFiltradas.reduce((sum, f) => sum + f.remaining, 0);
    }, [facturasFiltradas]);
    
    const totalPorPagar = useMemo(() => {
        return ordenesFiltradas.reduce((sum, o) => {
            const orderTotal = parseFloat(o.total.replace(/Q|,/g, '')) || 0;
            const paid = (o.payments || []).reduce((s, p) => s + p.amount, 0);
            return sum + (orderTotal - paid);
        }, 0);
    }, [ordenesFiltradas]);


    const saldoActual = useMemo(() => {
        return movimientosFiltrados.reduce((balance, m) => balance + m.ingreso - m.egreso, 0);
    }, [movimientosFiltrados]);

    const manejarAperturaCaja = async () => {
        const monto = parseFloat(montoApertura);
        if (isNaN(monto) || monto < 0 || !sucursalSeleccionada) {
            toast({ title: "Error", description: "Por favor, introduce un monto válido (incluido 0) y selecciona una sucursal.", variant: "destructive" });
            return;
        }

        const movimientoApertura: Movement = {
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: 'Apertura',
            concepto: 'Fondo inicial de caja',
            ingreso: monto,
            egreso: 0,
            branchId: sucursalSeleccionada,
            terminalId: terminalSeleccionada || undefined,
        };
        
        await addCashRegisterMovement(movimientoApertura);
        
        setDialogoAperturaAbierto(false);
        setMontoApertura('');
        toast({ title: "Caja Abierta", description: `Se ha registrado un fondo inicial de Q${monto.toFixed(2)}.` });
        await cargarDependencias();
    };

    const manejarGuardarMovimiento = async () => {
        const monto = parseFloat(nuevoMovimiento.monto);
        if (!nuevoMovimiento.concepto || isNaN(monto) || monto <= 0 || !sucursalSeleccionada) {
            toast({ title: "Error", description: "Por favor, completa todos los campos y selecciona una sucursal.", variant: "destructive" });
            return;
        }

        const nuevaEntrada: Movement = {
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: nuevoMovimiento.tipo as 'Entrada Manual' | 'Salida Manual',
            concepto: nuevoMovimiento.concepto,
            ingreso: nuevoMovimiento.tipo === 'Entrada Manual' ? monto : 0,
            egreso: nuevoMovimiento.tipo === 'Salida Manual' ? monto : 0,
            branchId: sucursalSeleccionada,
            terminalId: terminalSeleccionada || undefined,
        };
        
        await addCashRegisterMovement(nuevaEntrada);
        
        setDialogoAbierto(false);
        setNuevoMovimiento({ tipo: 'Salida Manual', concepto: '', monto: '' });
        toast({ title: "Movimiento Registrado", description: `Se ha registrado una ${nuevoMovimiento.tipo === 'Entrada Manual' ? 'entrada' : 'salida'} de Q${monto.toFixed(2)}.` });
        await cargarDependencias();
    };

    const manejarAbrirDialogoPago = (factura: InvoiceWithCustomerAndBalance) => {
        setFacturaSeleccionada(factura);
        setDetallesPago({
          monto: factura.remaining.toFixed(2),
          metodo: metodosPago[0]?.id.toString() || '',
          documentNumber: '',
        });
        setDialogoPagoAbierto(true);
      }
    
    const imprimirReciboActual = (forcedFormat?: 'ticket_80mm' | 'standard_pdf') => {
        const formatToUse = forcedFormat || activeReceiptFormat || settings?.posSettings?.receiptPrinterFormat || 'ticket_80mm';
        const isTicket80 = formatToUse === 'ticket_80mm';

        setTimeout(() => {
            const input = printableReceiptRef.current;
            if (input) {
                html2canvas(input, { scale: 2, useCORS: true }).then((canvas) => {
                    const imgData = canvas.toDataURL('image/png');
                    const canvasWidth = canvas.width;
                    const canvasHeight = canvas.height;
                    const ratio = canvasWidth / canvasHeight;

                    // Para formato ticket 80mm: ancho 80mm y alto proporcional exacto
                    // Para formato estándar carta: ancho 210mm (A4) y alto proporcional
                    const pdfWidth = isTicket80 ? 80 : 210;
                    const pdfHeight = pdfWidth / ratio;
                    
                    const pdf = new jsPDF('p', 'mm', [pdfWidth, pdfHeight]);
                    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
                    pdf.autoPrint();
                    window.open(pdf.output('bloburl'), '_blank');
                });
            }
        }, 150);
    };

    const manejarCertificarFactura = async (venta: InvoiceWithCustomerAndBalance) => {
        try {
            const certResult = await certifyInvoice(
                venta.customerId, 
                venta.invoice, 
                sucursalSeleccionada || venta.branchId,
                {
                    userId: user?.id,
                    userName: user?.name || 'Cajero',
                    userRole: user?.role || 'Caja',
                    branchId: sucursalSeleccionada,
                }
            );
            toast({
                title: "Factura Certificada ante SAT (Digifact FEL)",
                description: `UUID: ${certResult.authNumber?.slice(0, 8)}... | Serie: ${certResult.batch} | No. ${certResult.serial} (Establecimiento No. ${certResult.establishmentNumber})`,
            });
            await cargarDependencias();
        } catch (error: any) {
            toast({
                title: "Error al certificar ante SAT",
                description: error.message || "No se pudo certificar la factura.",
                variant: "destructive"
            });
        }
    };

    const manejarRegistrarPago = async () => {
        if (!facturaSeleccionada || !detallesPago.monto || !detallesPago.metodo || !sucursalSeleccionada) {
          toast({ title: "Error", description: "Datos incompletos o sucursal no seleccionada.", variant: "destructive" });
          return;
        }
    
        const montoPago = parseFloat(detallesPago.monto);
        if (isNaN(montoPago) || montoPago <= 0 || montoPago > facturaSeleccionada.remaining + 0.001) {
          toast({ title: "Monto inválido", description: `El monto debe ser un número positivo, no mayor a Q${facturaSeleccionada.remaining.toFixed(2)}.`, variant: "destructive" });
          return;
        }
    
        const metodoPagoSeleccionado = metodosPago.find(m => m.id.toString() === detallesPago.metodo);
        if (!metodoPagoSeleccionado) return;

        await registerPayment(facturaSeleccionada.customerId, facturaSeleccionada.invoice, montoPago, metodoPagoSeleccionado.name, detallesPago.documentNumber);
        
        const nuevoMovimientoPago: Movement = {
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: 'Pago Factura',
            concepto: `Cobro Factura ${facturaSeleccionada.invoice} a ${facturaSeleccionada.customerName}`,
            ingreso: montoPago,
            egreso: 0,
            branchId: sucursalSeleccionada,
            terminalId: facturaSeleccionada.terminalId,
            paymentMethod: metodoPagoSeleccionado.name
        };
        await addCashRegisterMovement(nuevoMovimientoPago);

        const previousBalance = facturaSeleccionada.remaining;
        const newBalance = Math.max(0, previousBalance - montoPago);
        const branch = sucursales.find(s => s.id.toString() === sucursalSeleccionada);
        const customerObj = customers.find(c => c.id === facturaSeleccionada.customerId || c.name === facturaSeleccionada.customerName) || {
            id: facturaSeleccionada.customerId,
            name: facturaSeleccionada.customerName,
            nit: 'C/F',
            currentBalance: `Q${newBalance.toFixed(2)}`,
            phones: [],
            addresses: [],
        } as unknown as Customer;

        // Si la factura ya está certificada, pasar datos SAT al recibo
        const felInfo = facturaSeleccionada.felUuid ? {
            authNumber: facturaSeleccionada.felUuid,
            batch: facturaSeleccionada.felSeries,
            serial: facturaSeleccionada.felNumber,
            enrolledTimeStamp: facturaSeleccionada.certifiedAt,
            establishmentNumber: facturaSeleccionada.felEstablishment || (branch?.id === 2 ? 2 : 1),
        } : undefined;

        const newReceipt: ReceiptData = {
            type: 'customerPayment',
            payment: {
                amount: montoPago,
                method: metodoPagoSeleccionado.name,
                date: new Date().toISOString(),
                documentNumber: detallesPago.documentNumber || `REC-${Date.now().toString().slice(-6)}`
            },
            entity: customerObj,
            companyInfo: infoEmpresa!,
            branchInfo: branch,
            appliedTo: [{ id: facturaSeleccionada.invoice, amount: montoPago }],
            balance: {
                previous: previousBalance,
                new: newBalance,
            },
            felData: felInfo,
        };

        setReceiptData(newReceipt);
        setIsReceiptPreviewOpen(true);

        if (settings?.posSettings?.printReceiptOnPayment !== false) {
            imprimirReciboActual();
        }
        
        toast({
          title: "Pago Registrado",
          description: `Se ha registrado un pago de Q${montoPago.toFixed(2)} para la factura ${facturaSeleccionada.invoice}.`,
        });

        setDialogoPagoAbierto(false);
        setFacturaSeleccionada(null);
        await cargarDependencias();
    }
    
    const handleConfirmBulkPayment = async () => {
        if (!clienteAbono || !montoAbono || !detallesPago.metodo) {
            toast({ title: 'Error', description: 'Por favor selecciona un cliente, ingresa un monto y selecciona un método de pago.', variant: 'destructive' });
            return;
        }
        const amount = parseFloat(montoAbono);
        if(isNaN(amount) || amount <= 0) {
            toast({ title: 'Monto inválido', description: 'El monto debe ser un número positivo.', variant: 'destructive' });
            return;
        }
        
        const selectedMethod = metodosPago.find(m => m.id.toString() === detallesPago.metodo);
        if (!selectedMethod) return;

        const branch = sucursales.find(s => s.id.toString() === sucursalSeleccionada);

        // Si seleccionó una factura específica en lugar de 'all'
        if (facturaSeleccionadaAbonoId && facturaSeleccionadaAbonoId !== 'all') {
            await registerPayment(clienteAbono.id, facturaSeleccionadaAbonoId, amount, selectedMethod.name, detallesPago.documentNumber);
            
            await addCashRegisterMovement({
                id: Date.now(),
                fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
                tipo: 'Pago Factura',
                concepto: `Cobro Factura ${facturaSeleccionadaAbonoId} a ${clienteAbono.name}`,
                ingreso: amount,
                egreso: 0,
                branchId: sucursalSeleccionada,
                terminalId: terminalSeleccionada || undefined,
                paymentMethod: selectedMethod.name
            });

            const invObj = ventasPendientes.find(v => v.invoice === facturaSeleccionadaAbonoId);
            const prevBal = invObj?.remaining ?? amount;
            const newBal = Math.max(0, prevBal - amount);

            const newReceipt: ReceiptData = {
                type: 'customerPayment',
                payment: {
                    amount,
                    method: selectedMethod.name,
                    date: new Date().toISOString(),
                    documentNumber: detallesPago.documentNumber || `REC-${Date.now().toString().slice(-6)}`
                },
                entity: clienteAbono,
                companyInfo: infoEmpresa!,
                branchInfo: branch,
                appliedTo: [{ id: facturaSeleccionadaAbonoId, amount }],
                balance: {
                    previous: prevBal,
                    new: newBal,
                }
            };
            setReceiptData(newReceipt);
            setIsReceiptPreviewOpen(true);
            if (settings?.posSettings?.printReceiptOnPayment !== false) {
                imprimirReciboActual();
            }
        } else {
            const paymentResult = await registerBulkPayment(clienteAbono.id, amount, selectedMethod.name, detallesPago.documentNumber, estrategiaAbono);
            
            await addCashRegisterMovement({
                id: Date.now(),
                fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
                tipo: 'Pago Factura',
                concepto: `Abono a cuenta de ${clienteAbono.name}`,
                ingreso: amount,
                egreso: 0,
                branchId: sucursalSeleccionada,
                terminalId: terminalSeleccionada || undefined,
                paymentMethod: selectedMethod.name
            });

            const newReceipt: ReceiptData = {
                type: 'customerPayment',
                payment: {
                    amount,
                    method: selectedMethod.name,
                    date: new Date().toISOString(),
                    documentNumber: detallesPago.documentNumber || `REC-${Date.now().toString().slice(-6)}`
                },
                entity: paymentResult.customer,
                companyInfo: infoEmpresa!,
                branchInfo: branch,
                appliedTo: paymentResult.paymentApplied.map(p => ({ id: p.invoiceId, amount: p.amountApplied })),
                balance: {
                    previous: paymentResult.originalBalance,
                    new: paymentResult.newBalance,
                }
            };
            setReceiptData(newReceipt);
            setIsReceiptPreviewOpen(true);
            if (settings?.posSettings?.printReceiptOnPayment !== false) {
                imprimirReciboActual();
            }
        }

        toast({
            title: 'Pago Registrado',
            description: `Se ha registrado un abono de Q${amount.toFixed(2)} a la cuenta de ${clienteAbono.name}.`,
        });
        
        setDialogoAbonoAbierto(false);
        setMontoAbono('');
        setClienteAbono(null);
        setFacturaSeleccionadaAbonoId('all');
        setDetallesPago(prev => ({ ...prev, documentNumber: '' }));
        await cargarDependencias();
    };

    const manejarAbrirDialogoPagoProveedor = (orden: PurchaseOrderWithSupplier) => {
        setOrdenSeleccionada(orden);
        const total = parseFloat(orden.total.replace(/Q|,/g, '')) || 0;
        const paid = (orden.payments || []).reduce((s, p) => s + p.amount, 0);
        const remaining = total - paid;
        setDetallesPago({
          monto: remaining.toFixed(2),
          metodo: metodosPago[0]?.id.toString() || '',
          documentNumber: '',
        });
        setDialogoPagoProveedorAbierto(true);
      }
      
      const manejarRegistrarPagoProveedor = async () => {
        if (!ordenSeleccionada || !detallesPago.monto || !detallesPago.metodo || !sucursalSeleccionada) return;
        
        const supplier = await getSupplier(ordenSeleccionada.supplierId);
        if(!supplier) return;

        const newPayment = {date: new Date().toISOString(), amount: parseFloat(detallesPago.monto), method: metodosPago.find(m => m.id.toString() === detallesPago.metodo)?.name || 'Desconocido', documentNumber: detallesPago.documentNumber};
        const updatedPayments = [...(ordenSeleccionada.payments || []), newPayment];
        
        const updatedOrder = { ...ordenSeleccionada, payments: updatedPayments };
        
        const totalAmount = parseFloat(updatedOrder.total.replace(/Q|,/g, '')) || 0;
        const totalPaid = updatedOrder.payments.reduce((sum, p) => sum + p.amount, 0);

        if (totalPaid >= totalAmount - 0.001) {
            updatedOrder.status = 'Pagado';
        } else {
            updatedOrder.status = 'Pago Parcial';
        }

        await updatePurchaseOrder(supplier.id, updatedOrder);
        
        const nuevoMovimientoGasto: Movement = {
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: 'Gasto',
            concepto: `Pago a Proveedor: ${supplier.name} (OC: ${ordenSeleccionada.order})`,
            ingreso: 0,
            egreso: parseFloat(detallesPago.monto),
            branchId: sucursalSeleccionada,
            terminalId: terminalSeleccionada || undefined,
            paymentMethod: metodosPago.find(m => m.id.toString() === detallesPago.metodo)?.name
        };
        await addCashRegisterMovement(nuevoMovimientoGasto);

        toast({ title: "Pago a Proveedor Registrado" });
        setDialogoPagoProveedorAbierto(false);
        setOrdenSeleccionada(null);
        await cargarDependencias();
      }

    const handleConfirmBulkSupplierPayment = async () => {
        if (!proveedorAbono || !montoAbonoProveedor || !detallesPago.metodo) {
            toast({ title: 'Error', description: 'Por favor selecciona un proveedor, ingresa un monto y selecciona un método de pago.', variant: 'destructive' });
            return;
        }
        const amount = parseFloat(montoAbonoProveedor);
        if(isNaN(amount) || amount <= 0) {
            toast({ title: 'Monto inválido', description: 'El monto debe ser un número positivo.', variant: 'destructive' });
            return;
        }
        
        const selectedMethod = metodosPago.find(m => m.id.toString() === detallesPago.metodo);
        if (!selectedMethod) return;

        const paymentResult = await registerBulkSupplierPayment(proveedorAbono.id, amount, selectedMethod.name, detallesPago.documentNumber);
        
        await addCashRegisterMovement({
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: 'Gasto',
            concepto: `Abono a cuenta de proveedor ${proveedorAbono.name}`,
            ingreso: 0,
            egreso: amount,
            branchId: sucursalSeleccionada,
            terminalId: terminalSeleccionada || undefined,
            paymentMethod: selectedMethod.name
        });

        toast({
            title: 'Pago Registrado',
            description: `Se ha registrado un abono de Q${amount.toFixed(2)} a la cuenta de ${proveedorAbono.name}.`,
        });
        
        setDialogoAbonoProveedorAbierto(false);
        setMontoAbonoProveedor('');
        setProveedorAbono(null);
        setDetallesPago(prev => ({ ...prev, documentNumber: '' }));

        // Prepare and print receipt
        const branch = sucursales.find(s => s.id.toString() === sucursalSeleccionada);
        setReceiptData({
            type: 'supplierPayment',
            payment: {
                amount,
                method: selectedMethod.name,
                date: new Date().toISOString(),
                documentNumber: detallesPago.documentNumber
            },
            entity: paymentResult.supplier,
            companyInfo: infoEmpresa!,
            branchInfo: branch,
            appliedTo: paymentResult.paymentApplied.map(p => ({ id: p.orderId, amount: p.amountApplied })),
            balance: {
                previous: paymentResult.originalBalance,
                new: paymentResult.newBalance,
            }
        });
        
        setTimeout(() => {
            const input = printableReceiptRef.current;
            if (input) {
                html2canvas(input, { scale: 2 }).then((canvas) => {
                    const imgData = canvas.toDataURL('image/png');
                    const pdfWidth = 210; // A4 width in mm
                    const canvasWidth = canvas.width;
                    const canvasHeight = canvas.height;
                    const ratio = canvasWidth / canvasHeight;
                    const pdfHeight = pdfWidth / ratio;
                    
                    const pdf = new jsPDF('p', 'mm', [pdfWidth, pdfHeight]);
                    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
                    pdf.autoPrint();
                    window.open(pdf.output('bloburl'), '_blank');
                });
            }
        }, 100);

        await cargarDependencias();
    };

    const handleOpenReservationPaymentDialog = (reservation: ReservationWithDetails) => {
        setSelectedReservation(reservation);
        setReservationPaymentAmount(reservation.remainingBalance);
        setIsReservationPaymentOpen(true);
    };

    const handleRegisterReservationPayment = async () => {
        if (!selectedReservation || reservationPaymentAmount <= 0 || reservationPaymentAmount > selectedReservation.remainingBalance) {
            toast({ title: 'Monto inválido', description: 'El abono no puede ser cero o mayor al saldo pendiente.', variant: 'destructive' });
            return;
        }

        const updatedReservation = { ...selectedReservation };
        updatedReservation.advancePayment += reservationPaymentAmount;
        updatedReservation.remainingBalance -= reservationPaymentAmount;
        if (updatedReservation.remainingBalance <= 0.01) { // Tolerance
            updatedReservation.status = 'Listo para Recoger';
        }
        
        await saveReservation(updatedReservation.customerId, updatedReservation);
        await addCashRegisterMovement({
            id: Date.now(),
            fecha: new Date().toISOString(),
            tipo: 'Pago Factura',
            concepto: `Abono a ${updatedReservation.type} #${updatedReservation.id}`,
            ingreso: reservationPaymentAmount,
            egreso: 0,
            branchId: updatedReservation.warehouseId,
            terminalId: terminalSeleccionada || undefined,
            paymentMethod: 'Efectivo', // Assuming cash for now from cash register
        });

        toast({ title: 'Abono Registrado', description: `Se ha registrado un abono de Q${reservationPaymentAmount.toFixed(2)}.` });
        setIsReservationPaymentOpen(false);
        cargarDependencias();
    };
    
    const esFacturaVencida = (estado: string, dueDate?: string): boolean => {
        if (estado !== 'Pendiente de Pago' || !dueDate) return false;
        const todayStr = new Date().toISOString().split('T')[0];
        return dueDate < todayStr;
    };

    const obtenerVarianteEstadoFactura = (estado: string, dueDate?: string): "secondary" | "outline" | "destructive" | "default" => {
        if (esFacturaVencida(estado, dueDate)) {
            return 'destructive';
        }
        switch (estado) {
            case 'Pago en Obra':
                return 'default';
            case 'Certificado':
            case 'Pagado':
                return 'secondary';
            case 'Anulado':
                return 'destructive';
            case 'Pendiente de Pago':
            case 'Pago Parcial':
            case 'Pendiente':
                return 'outline';
            default:
                return 'default';
        }
    };
    
    const metodoPagoActual = metodosPago.find(m => m.id.toString() === detallesPago.metodo);
    const mostrarCampoDocumento = metodoPagoActual && metodoPagoActual.name !== 'Efectivo';

    const manejarClickCierreCaja = () => {
        if (modoEstrictoCaja && !cajaAbiertaHoy) {
            toast({
                title: 'Caja Cerrada',
                description: 'Debes abrir la caja antes de poder realizar un cierre.',
                variant: 'destructive'
            });
            return;
        }
        prepararCierreCaja();
    };

    const prepararCierreCaja = () => {
        const hoy = startOfToday();
        const movimientosDelDia = movimientosFiltrados.filter(m => isToday(parseISO(m.fecha)));
        
        const ingresosDelDia = movimientosDelDia.reduce((sum, m) => sum + m.ingreso, 0);
        const egresosDelDia = movimientosDelDia.reduce((sum, m) => sum + m.egreso, 0);

        setTotalesDialogoCierre({ ingresos: ingresosDelDia, egresos: egresosDelDia });

        const saldoAnterior = saldoActual - (ingresosDelDia - egresosDelDia);

        const pagosPorMetodo = metodosPago.map(metodo => {
            const total = movimientosDelDia
                .filter(m => m.paymentMethod === metodo.name)
                .reduce((sum, m) => sum + m.ingreso, 0);
            return { name: metodo.name, total };
        }).filter(p => p.total > 0);

        setDatosReporte({
            date: new Date().toISOString(),
            initialBalance: saldoAnterior,
            totalSales: movimientosDelDia.filter(m => m.tipo === 'Venta').reduce((s, m) => s + m.ingreso, 0),
            totalCollections: movimientosDelDia.filter(m => m.tipo === 'Pago Factura').reduce((s, m) => s + m.ingreso, 0),
            totalManualEntries: movimientosDelDia.filter(m => m.tipo === 'Apertura' || m.tipo === 'Entrada Manual').reduce((s, m) => s + m.ingreso, 0),
            totalSupplierPayments: movimientosDelDia.filter(m => m.tipo === 'Gasto').reduce((s, m) => s + m.egreso, 0),
            totalManualExpenses: movimientosDelDia.filter(m => m.tipo === 'Salida Manual').reduce((s, m) => s + m.egreso, 0),
            finalBalance: saldoActual,
            cashInBox: 0,
            difference: 0,
            paymentsByMethod: pagosPorMetodo,
            movements: movimientosDelDia
        });
        setMontoContado('0.00');
        setDenominaciones({ q200: 0, q100: 0, q50: 0, q20: 0, q10: 0, q5: 0, q1: 0, q050: 0, q025: 0, q010: 0 });
        setArqueoRevelado(false);
        setDialogoCierreAbierto(true);
    };

    const confirmarImprimirCierre = async () => {
        if (!datosReporte) return;
        const monto = parseFloat(montoContado) || 0;

        const reporteFinal: ReportData = {
            ...datosReporte,
            cashInBox: monto,
            difference: monto - datosReporte.finalBalance,
        };
        setDatosReporte(reporteFinal);
        
        const closureId = Date.now().toString();
        await saveClosure({
            id: closureId,
            date: reporteFinal.date,
            branchId: sucursalSeleccionada,
            terminalId: terminalSeleccionada,
            expectedBalance: reporteFinal.finalBalance,
            countedBalance: reporteFinal.cashInBox,
            difference: reporteFinal.difference,
        });

        // Registrar en sincronización diferida
        fetch('/api/sync/queue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                entityType: 'Closure',
                action: 'UPSERT',
                entityId: closureId,
                payload: {
                    id: closureId,
                    date: reporteFinal.date,
                    branchId: sucursalSeleccionada,
                    terminalId: terminalSeleccionada,
                    expectedBalance: reporteFinal.finalBalance,
                    countedBalance: reporteFinal.cashInBox,
                    difference: reporteFinal.difference,
                    denominaciones,
                },
                originBranch: sucursalSeleccionada === '3' || sucursalSeleccionada === 'wh-sucursal-2' ? 'SUCURSAL-2' : 'MATRIZ',
            }),
        }).catch(() => {});

        setTimeout(() => {
            const input = printableRef.current;
            if (input) {
                html2canvas(input, { scale: 2 }).then((canvas) => {
                    const imgData = canvas.toDataURL('image/png');
                    const pdf = new jsPDF('p', 'mm', 'a4');
                    const pdfWidth = pdf.internal.pageSize.getWidth();
                    const canvasWidth = canvas.width;
                    const canvasHeight = canvas.height;
                    const ratio = canvasWidth / canvasHeight;
                    const imgWidth = pdfWidth;
                    const imgHeight = imgWidth / ratio;

                    pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
                    pdf.save(`CierreDeCaja-${new Date().toISOString().split('T')[0]}.pdf`);
                });
            }
        }, 100);

        setDialogoCierreAbierto(false);
        setDialogoPostCierreAbierto(true);
    };

    const finalizarProcesoCierre = async () => {
        const monto = parseFloat(montoContado);

        if (opcionPostCierre === 'withdraw') {
            await addCashRegisterMovement({
                id: Date.now(),
                fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
                tipo: 'Salida Manual',
                concepto: 'Retiro por Cierre de Caja',
                ingreso: 0,
                egreso: monto,
                branchId: sucursalSeleccionada,
                terminalId: terminalSeleccionada || undefined,
            });
            toast({ title: "Cierre Finalizado", description: `Se ha registrado un retiro de Q${monto.toFixed(2)}. La caja queda en cero.` });
        } else { // leave
            await addCashRegisterMovement({
                id: Date.now(),
                fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
                tipo: 'Apertura',
                concepto: 'Fondo de caja para siguiente turno',
                ingreso: monto,
                egreso: 0,
                branchId: sucursalSeleccionada,
                terminalId: terminalSeleccionada || undefined,
            });
            toast({ title: "Cierre Finalizado", description: `Se ha dejado un fondo de Q${monto.toFixed(2)} para la próxima apertura.` });
        }
        
        setDialogoPostCierreAbierto(false);
        await cargarDependencias();
    };

    return (
        <>
            <div className="flex flex-col gap-4 h-full">
                <header className="flex items-center justify-between flex-shrink-0">
                    <h1 className="text-xl font-bold font-headline tracking-tight">Cajero</h1>
                    <div className="flex items-center gap-2">
                         {modoEstrictoCaja && !cajaAbiertaHoy && (
                            <Button onClick={() => setDialogoAperturaAbierto(true)}>
                                <LockKeyholeOpen className="mr-2 h-4 w-4" />
                                Abrir Caja
                            </Button>
                         )}
                         {canCloseRegister && modoEstrictoCaja && cajaAbiertaHoy && (
                            <Button variant="outline" onClick={manejarClickCierreCaja}>
                                <Printer className="mr-2 h-4 w-4" />
                                Cierre de Caja
                            </Button>
                         )}
                         {canCloseRegister && !modoEstrictoCaja && (
                            <Button variant="outline" onClick={manejarClickCierreCaja}>
                                <Printer className="mr-2 h-4 w-4" />
                                Cierre de Caja
                            </Button>
                         )}
                        <Button onClick={() => puedeOperarCaja ? setDialogoAbierto(true) : mostrarToastCajaCerrada()}>
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Nuevo Movimiento
                        </Button>
                    </div>
                </header>
                
                <div className="grid md:grid-cols-4 gap-4 flex-shrink-0">
                     <div className="md:col-span-1 grid grid-cols-2 gap-4">
                        <Card>
                            <CardHeader className="pb-2">
                               <CardDescription>Sucursal</CardDescription>
                            </CardHeader>
                            <CardContent>
                                 <Select value={sucursalSeleccionada} onValueChange={setSucursalSeleccionada}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Selecciona..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sucursales.map((sucursal) => (
                                            <SelectItem key={sucursal.id} value={sucursal.id.toString()}>
                                                {sucursal.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </CardContent>
                        </Card>
                        <Card>
                             <CardHeader className="pb-2">
                               <CardDescription>Terminal</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Select 
                                    value={terminalSeleccionada} 
                                    onValueChange={(value) => setTerminalSeleccionada(value === 'todas' ? '' : value)} 
                                    disabled={!sucursalSeleccionada}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Todas" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="todas">Todas</SelectItem>
                                        {terminalesFiltradas.map((terminal) => (
                                            <SelectItem key={terminal.id} value={terminal.id.toString()}>
                                                {terminal.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </CardContent>
                        </Card>
                     </div>
                     <div className="md:col-span-3 grid md:grid-cols-3 gap-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Saldo Actual de Caja</CardTitle>
                                <PiggyBank className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">Q{saldoActual.toFixed(2)}</div>
                                <p className="text-xs text-muted-foreground">de la selección actual</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Cuentas por Cobrar</CardTitle>
                                <Receipt className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">Q{totalPorCobrar.toFixed(2)}</div>
                                <p className="text-xs text-muted-foreground">en {facturasFiltradas.length} facturas</p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Cuentas por Pagar</CardTitle>
                                <DollarSign className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">Q{totalPorPagar.toFixed(2)}</div>
                                <p className="text-xs text-muted-foreground">en {ordenesFiltradas.length} órdenes</p>
                            </CardContent>
                        </Card>
                     </div>
                </div>

                <ResizablePanelGroup direction="horizontal" className="flex-grow min-h-0">
                    <ResizablePanel defaultSize={70}>
                        <Tabs defaultValue="cobrar" className="flex-grow min-h-0 flex flex-col h-full pr-4">
                            <TabsList className="grid w-full grid-cols-5">
                                <TabsTrigger value="cobrar">Cuentas por Cobrar</TabsTrigger>
                                <TabsTrigger value="certificar">Certificar Ventas</TabsTrigger>
                                <TabsTrigger value="reservations">Apartados/Encargos</TabsTrigger>
                                <TabsTrigger value="pagar">Cuentas por Pagar</TabsTrigger>
                                <TabsTrigger value="historial">Historial de Cierres</TabsTrigger>
                            </TabsList>
                            <TabsContent value="cobrar" className="mt-4 flex-grow overflow-hidden">
                                <Card className="flex flex-col h-full">
                                    <CardHeader>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle>Facturas Pendientes de Cobro</CardTitle>
                                                <CardDescription>Facturas de todas las sucursales con saldo pendiente.</CardDescription>
                                            </div>
                                            <Button 
                                                onClick={() => {
                                                    if (!canPayCustomerDebt) {
                                                        toast({ title: "Sin Permiso", description: "No cuentas con el permiso para abonar a cuentas de clientes.", variant: "destructive" });
                                                        return;
                                                    }
                                                    setDialogoAbonoAbierto(true);
                                                }} 
                                                disabled={!puedeOperarCaja || !canPayCustomerDebt}
                                            >
                                                <HandCoins className="mr-2 h-4 w-4" />
                                                Abonar a Cuenta de Cliente
                                            </Button>
                                        </div>
                                        <div className="relative pt-2">
                                            <Search className="absolute left-2.5 top-4.5 h-4 w-4 text-muted-foreground" />
                                            <Input 
                                                placeholder="Buscar factura, cliente, vendedor, terminal, estado..."
                                                className="pl-8"
                                                value={terminoBusquedaCobrar}
                                                onChange={e => setTerminoBusquedaCobrar(e.target.value)}
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-hidden">
                                        <ScrollArea className="h-full">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="px-4">Factura</TableHead>
                                                        <TableHead>Cliente</TableHead>
                                                        <TableHead>Vendedor</TableHead>
                                                        <TableHead>Terminal</TableHead>
                                                        <TableHead>Estado / Vencimiento</TableHead>
                                                        <TableHead className="text-right">Pendiente</TableHead>
                                                        <TableHead className="text-right">Acciones</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {facturasFiltradas.length === 0 ? (
                                                        <TableRow>
                                                            <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                                                                No hay facturas pendientes de cobro coincidentes.
                                                            </TableCell>
                                                        </TableRow>
                                                    ) : (
                                                        facturasFiltradas.map((venta) => {
                                                            const diasInfo = getDiasVencimiento(venta.dueDate);
                                                            return (
                                                                <TableRow key={venta.invoice}>
                                                                    <TableCell className="font-mono font-medium">{venta.invoice}</TableCell>
                                                                    <TableCell className="font-medium">{venta.customerName}</TableCell>
                                                                    <TableCell>
                                                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                                                            <User className="h-3.5 w-3.5" />
                                                                            <span className="font-medium text-foreground">{venta.sellerName || 'Joel Eliseo'}</span>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <Badge variant="outline" className="text-xs">
                                                                            T-{venta.terminalId || '1'}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell>
                                                                        <div className="space-y-1">
                                                                            <Badge variant={obtenerVarianteEstadoFactura(venta.status, venta.dueDate)}>
                                                                                {esFacturaVencida(venta.status, venta.dueDate) ? 'Vencida' : venta.status}
                                                                            </Badge>
                                                                            {venta.dueDate && (
                                                                                <div className={cn("text-[11px] flex items-center gap-1", diasInfo.esVencida ? "text-destructive font-semibold" : "text-muted-foreground")}>
                                                                                    <Clock className="h-3 w-3" />
                                                                                    {diasInfo.texto}
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="text-right font-bold text-foreground">Q{venta.remaining.toFixed(2)}</TableCell>
                                                                    <TableCell className="text-right">
                                                                        <Button 
                                                                            variant="outline" 
                                                                            size="sm" 
                                                                            onClick={() => {
                                                                                if (!canCollectInvoices) {
                                                                                    toast({ title: "Sin Permiso", description: "No cuentas con el permiso para cobrar facturas pendientes.", variant: "destructive" });
                                                                                    return;
                                                                                }
                                                                                puedeOperarCaja ? manejarAbrirDialogoPago(venta) : mostrarToastCajaCerrada();
                                                                            }}
                                                                            disabled={!puedeOperarCaja || !canCollectInvoices}
                                                                        >
                                                                            <Banknote className="mr-2 h-4 w-4"/> Registrar Pago
                                                                        </Button>
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </ScrollArea>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="certificar" className="mt-4 flex-grow overflow-hidden">
                                <Card className="flex flex-col h-full">
                                    <CardHeader>
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <div>
                                                <CardTitle className="flex items-center gap-2">
                                                    <FileCheck className="h-5 w-5 text-emerald-600" />
                                                    Certificar Facturas de Ventas (FEL / SAT)
                                                </CardTitle>
                                                <CardDescription>Audita y certifica en tiempo real los DTE electrónicos de todas las ventas del sistema.</CardDescription>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button 
                                                    variant={filtroCertificacion === 'todas' ? 'default' : 'outline'} 
                                                    size="sm" 
                                                    onClick={() => setFiltroCertificacion('todas')}
                                                >
                                                    Todas ({ventasPendientes.length})
                                                </Button>
                                                <Button 
                                                    variant={filtroCertificacion === 'pendientes' ? 'default' : 'outline'} 
                                                    size="sm" 
                                                    onClick={() => setFiltroCertificacion('pendientes')}
                                                    className={filtroCertificacion === 'pendientes' ? 'bg-amber-600 hover:bg-amber-700 text-white' : ''}
                                                >
                                                    Sin Certificar ({ventasPendientes.filter(v => !v.certifiedAt && !v.felUuid && v.status !== 'Certificado' && v.status !== 'Anulado').length})
                                                </Button>
                                                <Button 
                                                    variant={filtroCertificacion === 'certificadas' ? 'default' : 'outline'} 
                                                    size="sm" 
                                                    onClick={() => setFiltroCertificacion('certificadas')}
                                                    className={filtroCertificacion === 'certificadas' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
                                                >
                                                    Certificadas ({ventasPendientes.filter(v => v.certifiedAt || v.felUuid || v.status === 'Certificado').length})
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="relative pt-2">
                                            <Search className="absolute left-2.5 top-4.5 h-4 w-4 text-muted-foreground" />
                                            <Input 
                                                placeholder="Buscar por factura, cliente, vendedor o UUID SAT..."
                                                className="pl-8"
                                                value={terminoBusquedaCertificar}
                                                onChange={e => setTerminoBusquedaCertificar(e.target.value)}
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-hidden">
                                        <ScrollArea className="h-full">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead className="px-2 py-2 text-xs">Factura</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Fecha</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Cliente</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Vendedor</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Terminal</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Total</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Estado Cobro</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs">Estado FEL</TableHead>
                                                        <TableHead className="px-2 py-2 text-xs text-right">Acción</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {todasLasVentasFiltradas.length === 0 ? (
                                                        <TableRow>
                                                            <TableCell colSpan={9} className="text-center py-8 text-muted-foreground text-xs">
                                                                No se encontraron ventas para certificar con los filtros actuales.
                                                            </TableCell>
                                                        </TableRow>
                                                    ) : (
                                                        todasLasVentasFiltradas.map((v) => {
                                                            const estaCertificada = Boolean(v.certifiedAt || v.felUuid || v.status === 'Certificado');
                                                            return (
                                                                <TableRow key={v.invoice}>
                                                                    <TableCell className="px-2 py-2 font-mono font-medium text-xs">{v.invoice}</TableCell>
                                                                    <TableCell className="px-2 py-2 text-[11px] text-muted-foreground whitespace-nowrap">
                                                                        {v.date?.includes('T') ? format(parseISO(v.date), 'dd/MM/yy HH:mm') : v.date}
                                                                    </TableCell>
                                                                    <TableCell className="px-2 py-2 font-medium text-xs truncate max-w-[140px]">{v.customerName}</TableCell>
                                                                    <TableCell className="px-2 py-2 text-xs">
                                                                        <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                                                            <User className="h-3 w-3" />
                                                                            <span>{v.sellerName || 'Joel Eliseo'}</span>
                                                                        </div>
                                                                    </TableCell>
                                                                    <TableCell className="px-2 py-2 text-xs">
                                                                        <Badge variant="outline" className="text-[10px]">T-{v.terminalId || '1'}</Badge>
                                                                    </TableCell>
                                                                    <TableCell className="px-2 py-2 font-semibold text-xs">{v.total}</TableCell>
                                                                    <TableCell className="px-2 py-2 text-xs">
                                                                        <Badge variant={obtenerVarianteEstadoFactura(v.status, v.dueDate)} className="text-[10px]">
                                                                            {v.status}
                                                                        </Badge>
                                                                    </TableCell>
                                                                    <TableCell className="px-2 py-2 text-xs">
                                                                        {estaCertificada ? (
                                                                            <div className="space-y-0.5">
                                                                                <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 w-fit text-[10px] py-0 px-1.5">
                                                                                    <CheckCircle2 className="h-3 w-3" /> Certificada FEL
                                                                                </Badge>
                                                                                <div className="font-mono text-[9px] text-muted-foreground truncate max-w-[120px]" title={v.felUuid || 'UUID SAT Oficial'}>
                                                                                    {v.felUuid || 'SAT-DTE-CERT'}
                                                                                </div>
                                                                                <div className="text-[9px] text-emerald-700 dark:text-emerald-400 font-mono font-medium">
                                                                                    Est. SAT: {v.felEstablishment || (v.branchId === 'branch-sucursal-2' ? 2 : 1)} {v.felSeries ? `(${v.felSeries})` : ''}
                                                                                </div>
                                                                            </div>
                                                                        ) : (
                                                                            <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 dark:bg-amber-950/30 flex items-center gap-1 w-fit text-[10px] py-0 px-1.5">
                                                                                <Clock className="h-3 w-3" /> Sin Certificar
                                                                            </Badge>
                                                                        )}
                                                                    </TableCell>
                                                                    <TableCell className="px-2 py-2 text-right">
                                                                        {!estaCertificada ? (
                                                                            <Button 
                                                                                size="sm" 
                                                                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-7 text-[11px] gap-1 px-2.5"
                                                                                onClick={() => manejarCertificarFactura(v)}
                                                                            >
                                                                                <FileCheck className="h-3 w-3" /> Certificar
                                                                            </Button>
                                                                        ) : (
                                                                            <Button 
                                                                                size="sm" 
                                                                                variant="outline"
                                                                                className="h-7 text-[11px] gap-1 px-2.5"
                                                                                onClick={() => {
                                                                                    const custObj = customers.find(c => c.id === v.customerId || c.name === v.customerName) || {
                                                                                        id: v.customerId,
                                                                                        name: v.customerName,
                                                                                        nit: 'C/F',
                                                                                        currentBalance: 'Q0.00',
                                                                                        phones: [],
                                                                                        addresses: [],
                                                                                    } as unknown as Customer;
                                                                                    const branch = sucursales.find(s => s.id.toString() === sucursalSeleccionada);
                                                                                    const estNum = v.felEstablishment || (v.branchId === 'branch-sucursal-2' || sucursalSeleccionada === 'branch-sucursal-2' ? 2 : 1);
                                                                                    setReceiptData({
                                                                                        type: 'customerPayment',
                                                                                        payment: {
                                                                                            amount: parseQ(v.total),
                                                                                            method: v.paymentMethod || 'Efectivo',
                                                                                            date: v.certifiedAt || new Date().toISOString(),
                                                                                            documentNumber: v.felUuid || `FEL-${v.invoice}`
                                                                                        },
                                                                                        entity: custObj,
                                                                                        companyInfo: infoEmpresa!,
                                                                                        branchInfo: branch,
                                                                                        appliedTo: [{ id: v.invoice, amount: parseQ(v.total) }],
                                                                                        balance: {
                                                                                            previous: parseQ(v.total),
                                                                                            new: v.remaining
                                                                                        },
                                                                                        felData: {
                                                                                            authNumber: v.felUuid,
                                                                                            batch: v.felSeries || (estNum === 2 ? 'FACB' : 'FACA'),
                                                                                            serial: v.felNumber || '1',
                                                                                            enrolledTimeStamp: v.certifiedAt,
                                                                                            establishmentNumber: estNum,
                                                                                        }
                                                                                    });
                                                                                    setIsReceiptPreviewOpen(true);
                                                                                }}
                                                                            >
                                                                                <FileText className="h-3 w-3" /> Ver DTE
                                                                            </Button>
                                                                        )}
                                                                    </TableCell>
                                                                </TableRow>
                                                            );
                                                        })
                                                    )}
                                                </TableBody>
                                            </Table>
                                        </ScrollArea>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="reservations" className="mt-4 flex-grow overflow-hidden">
                                <Card className="flex flex-col h-full">
                                    <CardHeader>
                                        <CardTitle>Apartados y Encargos Pendientes</CardTitle>
                                        <CardDescription>Abona o liquida las reservaciones de los clientes.</CardDescription>
                                        <div className="relative pt-2">
                                            <Search className="absolute left-2.5 top-4.5 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                placeholder="Buscar por ID, cliente, tipo..."
                                                className="pl-8"
                                                value={terminoBusquedaReservations}
                                                onChange={e => setTerminoBusquedaReservations(e.target.value)}
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-hidden">
                                        <ScrollArea className="h-full">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>ID</TableHead>
                                                        <TableHead>Cliente</TableHead>
                                                        <TableHead>Tipo</TableHead>
                                                        <TableHead className="text-right">Saldo Pendiente</TableHead>
                                                        <TableHead className="text-right">Acciones</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {reservationsFiltradas.map((res) => (
                                                        <TableRow key={res.id}>
                                                            <TableCell className="font-medium">{res.id}</TableCell>
                                                            <TableCell>{res.customerName}</TableCell>
                                                            <TableCell><Badge variant={res.type === 'apartado' ? 'secondary' : 'outline'}>{res.type}</Badge></TableCell>
                                                            <TableCell className="text-right font-semibold">Q{res.remainingBalance.toFixed(2)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <Button variant="outline" size="sm" onClick={() => puedeOperarCaja ? handleOpenReservationPaymentDialog(res) : mostrarToastCajaCerrada()}>
                                                                    <HandCoins className="mr-2 h-4 w-4"/> Registrar Abono
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </ScrollArea>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="pagar" className="mt-4 flex-grow overflow-hidden">
                                <Card className="flex flex-col h-full">
                                    <CardHeader>
                                         <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle>Órdenes de Compra por Pagar</CardTitle>
                                                <CardDescription>Deudas con proveedores.</CardDescription>
                                            </div>
                                            <Button onClick={() => setDialogoAbonoProveedorAbierto(true)} disabled={!puedeOperarCaja}>
                                                <HandCoins className="mr-2 h-4 w-4" />
                                                Abonar a Cuenta de Proveedor
                                            </Button>
                                        </div>
                                        <div className="relative pt-2">
                                            <Search className="absolute left-2.5 top-4.5 h-4 w-4 text-muted-foreground" />
                                            <Input 
                                                placeholder="Buscar orden, proveedor..."
                                                className="pl-8"
                                                value={terminoBusquedaPagar}
                                                onChange={e => setTerminoBusquedaPagar(e.target.value)}
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-hidden">
                                        <ScrollArea className="h-full">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Orden</TableHead>
                                                        <TableHead>Proveedor</TableHead>
                                                        <TableHead>Pendiente</TableHead>
                                                        <TableHead className="text-right">Acciones</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {ordenesFiltradas.map((orden) => {
                                                        const total = parseFloat(orden.total.replace(/Q|,/g, '')) || 0;
                                                        const paid = (orden.payments || []).reduce((s, p) => s + p.amount, 0);
                                                        const remaining = total - paid;
                                                        return (
                                                            <TableRow key={orden.order}>
                                                                <TableCell className="font-medium">{orden.order}</TableCell>
                                                                <TableCell>{orden.supplierName}</TableCell>
                                                                <TableCell className="font-semibold">Q{remaining.toFixed(2)}</TableCell>
                                                                <TableCell className="text-right">
                                                                    <Button variant="outline" size="sm" onClick={() => puedeOperarCaja ? manejarAbrirDialogoPagoProveedor(orden) : mostrarToastCajaCerrada()}>
                                                                        <FileText className="mr-2 h-4 w-4"/> Registrar Pago
                                                                    </Button>
                                                                </TableCell>
                                                            </TableRow>
                                                        )
                                                    })}
                                                </TableBody>
                                            </Table>
                                        </ScrollArea>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                            <TabsContent value="historial" className="mt-4 flex-grow overflow-hidden">
                                <Card className="flex flex-col h-full">
                                    <CardHeader>
                                        <CardTitle>Historial de Cierres</CardTitle>
                                        <CardDescription>Consulta los cierres de caja anteriores.</CardDescription>
                                    </CardHeader>
                                    <CardContent className="flex-grow overflow-hidden">
                                        <ScrollArea className="h-full">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Fecha</TableHead>
                                                        <TableHead>Saldo Esperado</TableHead>
                                                        <TableHead>Monto Contado</TableHead>
                                                        <TableHead className="text-right">Diferencia</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {cierres.map((cierre) => (
                                                        <TableRow key={cierre.id}>
                                                            <TableCell className="font-medium">{format(new Date(cierre.date), 'dd/MM/yyyy HH:mm')}</TableCell>
                                                            <TableCell>Q{cierre.expectedBalance.toFixed(2)}</TableCell>
                                                            <TableCell>Q{cierre.countedBalance.toFixed(2)}</TableCell>
                                                            <TableCell className={`text-right font-semibold ${cierre.difference === 0 ? '' : 'text-destructive'}`}>
                                                                Q{cierre.difference.toFixed(2)}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </ScrollArea>
                                    </CardContent>
                                </Card>
                            </TabsContent>
                        </Tabs>
                    </ResizablePanel>
                     <ResizableHandle withHandle />
                    <ResizablePanel defaultSize={30}>
                        <Card className="flex flex-col h-full ml-4">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2"><History className="h-5 w-5"/>Últimos Movimientos</CardTitle>
                                <CardDescription>Historial de transacciones de la selección.</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-grow overflow-hidden">
                                <ScrollArea className="h-full">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Concepto</TableHead>
                                                <TableHead className="text-right">Monto</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {movimientosFiltrados.map((m) => (
                                                <TableRow key={m.id}>
                                                    <TableCell>
                                                        <div className="font-medium">{m.concepto}</div>
                                                        <div className="text-xs text-muted-foreground">{format(parseISO(m.fecha), 'dd/MM/yyyy HH:mm')} - {m.tipo}</div>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${m.ingreso > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                        {m.ingreso > 0 ? `+Q${m.ingreso.toFixed(2)}` : `-Q${m.egreso.toFixed(2)}`}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </ScrollArea>
                            </CardContent>
                        </Card>
                    </ResizablePanel>
                </ResizablePanelGroup>
            </div>

            {/* Dialogs */}
            <Dialog open={dialogoAperturaAbierto} onOpenChange={setDialogoAperturaAbierto}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Abrir Caja</DialogTitle>
                  <DialogDescription>
                    Introduce el fondo de caja inicial para esta terminal.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="montoApertura" className="text-right">Monto Inicial (Q)</Label>
                        <Input
                          id="montoApertura"
                          type="number"
                          value={montoApertura}
                          onChange={(e) => setMontoApertura(e.target.value)}
                          className="col-span-3"
                          placeholder="0.00"
                        />
                    </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setDialogoAperturaAbierto(false)}>Cancelar</Button>
                  <Button type="button" onClick={manejarAperturaCaja}>Confirmar Apertura</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={dialogoAbonoAbierto} onOpenChange={(open) => {
                 setDialogoAbonoAbierto(open);
                 if (!open) {
                     setClienteAbono(null);
                     setMontoAbono('');
                     setFacturaSeleccionadaAbonoId('all');
                     setBusquedaClienteAbono('');
                 }
             }}>
              <DialogContent className="sm:max-w-3xl max-h-[92vh] flex flex-col p-6">
                <DialogHeader className="pb-3 border-b shrink-0">
                  <div className="flex items-center justify-between">
                      <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                          <HandCoins className="h-5 w-5 text-primary" />
                          Abonar a Cuenta de Cliente
                      </DialogTitle>
                      {clienteAbono && (
                          <Badge variant="outline" className="text-xs">
                              Cliente Seleccionado
                          </Badge>
                      )}
                  </div>
                  <DialogDescription className="text-xs">
                    {clienteAbono 
                        ? `Aplica un abono al saldo general de ${clienteAbono.name} o liquida facturas específicas.`
                        : "Selecciona un cliente deudor para amortizar su saldo pendiente."}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex-grow overflow-y-auto py-3 space-y-4 pr-1">
                  {!clienteAbono ? (
                      /* PASO 1: SELECCIONAR CLIENTE DEUDOR CON BÚSQUEDA */
                      <div className="space-y-3">
                          <div className="relative">
                              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                              <Input 
                                  placeholder="Buscar cliente deudor por nombre o NIT..."
                                  className="pl-8 text-sm"
                                  value={busquedaClienteAbono}
                                  onChange={e => setBusquedaClienteAbono(e.target.value)}
                              />
                          </div>

                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground pt-1 flex justify-between items-center">
                              <span>Clientes con Saldo Pendiente ({clientesConDeudaFiltrados.length})</span>
                              <span className="text-[11px] font-normal lowercase">Solo clientes con facturas o saldo por cobrar</span>
                          </div>

                          <ScrollArea className="h-[360px] border rounded-xl p-2 bg-muted/10">
                              {clientesConDeudaFiltrados.length === 0 ? (
                                  <div className="text-center py-12 text-sm text-muted-foreground">
                                      No se encontraron clientes con cuentas por cobrar pendientes.
                                  </div>
                              ) : (
                                  <div className="space-y-2">
                                      {clientesConDeudaFiltrados.map(({ customer, pendingInvoices, totalDebt }) => (
                                          <div 
                                              key={customer.id}
                                              onClick={() => {
                                                  setClienteAbono(customer);
                                                  setFacturaSeleccionadaAbonoId('all');
                                                  setMontoAbono(totalDebt.toFixed(2));
                                                  setPorcentajeAbono('100');
                                              }}
                                              className="p-3.5 rounded-xl border bg-card hover:bg-accent/40 cursor-pointer transition-colors flex items-center justify-between gap-3 shadow-xs"
                                          >
                                              <div className="space-y-1">
                                                  <div className="flex items-center gap-2">
                                                      <span className="font-semibold text-foreground text-sm">{customer.name}</span>
                                                      <Badge variant="outline" className="text-[10px]">NIT: {customer.nit || 'C/F'}</Badge>
                                                  </div>
                                                  <div className="text-xs text-muted-foreground flex items-center gap-3">
                                                      <span>{pendingInvoices.length} {pendingInvoices.length === 1 ? 'factura pendiente' : 'facturas pendientes'}</span>
                                                      {pendingInvoices.some(p => p.dueDate && isPast(startOfToday()) && new Date(p.dueDate) < startOfToday()) && (
                                                          <span className="text-destructive font-medium flex items-center gap-1">
                                                              <AlertTriangle className="h-3 w-3" /> Con facturas vencidas
                                                          </span>
                                                      )}
                                                  </div>
                                              </div>
                                              <div className="text-right shrink-0">
                                                  <div className="text-base font-bold text-destructive font-mono">Q{totalDebt.toFixed(2)}</div>
                                                  <Button size="sm" variant="secondary" className="h-7 text-xs mt-1">
                                                      Seleccionar
                                                  </Button>
                                              </div>
                                          </div>
                                      ))}
                                  </div>
                              )}
                          </ScrollArea>
                      </div>
                  ) : (
                      /* PASO 2: DETALLE DE DEUDA, FACTURAS PENDIENTES Y PAGO */
                      <div className="space-y-4">
                          {/* Tarjeta del Cliente Seleccionado */}
                          <div className="p-3.5 rounded-xl border bg-card flex items-center justify-between gap-4 shadow-xs">
                              <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                      <Building className="h-4 w-4 text-primary" />
                                      <span className="font-bold text-base text-foreground">{clienteAbono.name}</span>
                                      <Badge variant="outline" className="text-xs">NIT: {clienteAbono.nit || 'C/F'}</Badge>
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                      Deuda Total Acumulada: <span className="font-bold text-destructive font-mono text-sm">Q{deudaTotalClienteActual.toFixed(2)}</span>
                                  </div>
                              </div>
                              <Button 
                                  variant="outline" 
                                  size="sm" 
                                  className="h-8 px-3 text-xs font-semibold border-primary/40 text-primary hover:bg-primary hover:text-primary-foreground shadow-xs flex items-center gap-1.5 transition-colors shrink-0"
                                  onClick={() => {
                                      setClienteAbono(null);
                                      setFacturaSeleccionadaAbonoId('all');
                                      setMontoAbono('');
                                  }}
                              >
                                  <ArrowLeftRight className="h-3.5 w-3.5" />
                                  Cambiar Cliente
                              </Button>
                          </div>

                          {/* SECCIÓN 1: DATOS DEL PAGO Y ESTRATEGIA (AL INICIO COMO PIDIÓ EL USUARIO) */}
                          <div className="p-3.5 rounded-xl border bg-muted/20 space-y-3">
                              <div className="flex items-center justify-between">
                                  <Label className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                      <DollarSign className="h-4 w-4 text-primary" />
                                      Datos del Pago
                                  </Label>
                                  {facturaSeleccionadaAbonoId === 'all' ? (
                                      <Badge variant="secondary" className="text-xs font-medium text-primary">
                                          Abono a Cuenta General por Lotes
                                      </Badge>
                                  ) : (
                                      <div className="flex items-center gap-2">
                                          <Badge variant="outline" className="text-xs font-mono border-primary text-primary">
                                              Factura {facturaSeleccionadaAbonoId}
                                          </Badge>
                                          <Button 
                                              type="button" 
                                              variant="ghost" 
                                              size="sm" 
                                              className="h-6 text-[11px] text-muted-foreground hover:text-foreground"
                                              onClick={() => {
                                                  setFacturaSeleccionadaAbonoId('all');
                                                  setMontoAbono(deudaTotalClienteActual.toFixed(2));
                                                  setPorcentajeAbono('100');
                                              }}
                                          >
                                              Volver a Abono por Lote
                                          </Button>
                                      </div>
                                  )}
                              </div>

                              {/* Formulario de Pago */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-1 flex-wrap">
                                          <Label htmlFor="monto-abono" className="text-xs font-semibold shrink-0">Monto a Abonar (Q)</Label>
                                          <div className="flex items-center gap-1">
                                              <Button 
                                                  type="button" 
                                                  variant={porcentajeAbono === '100' ? 'default' : 'outline'} 
                                                  size="sm" 
                                                  className="h-6 text-[10px] px-1.5 font-semibold"
                                                  onClick={() => aplicarPorcentaje(100)}
                                                  title="Abonar el 100% de la deuda"
                                              >
                                                  Total
                                              </Button>
                                              <Button 
                                                  type="button" 
                                                  variant={porcentajeAbono === '50' ? 'default' : 'outline'} 
                                                  size="sm" 
                                                  className="h-6 text-[10px] px-1.5 font-semibold"
                                                  onClick={() => aplicarPorcentaje(50)}
                                                  title="Abonar el 50% de la deuda"
                                              >
                                                  50%
                                              </Button>
                                              <Button 
                                                  type="button" 
                                                  variant={porcentajeAbono === '25' ? 'default' : 'outline'} 
                                                  size="sm" 
                                                  className="h-6 text-[10px] px-1.5 font-semibold"
                                                  onClick={() => aplicarPorcentaje(25)}
                                                  title="Abonar el 25% de la deuda"
                                              >
                                                  25%
                                              </Button>
                                              <div 
                                                  className={cn(
                                                      "flex items-center border rounded-md px-1.5 h-6 bg-background shadow-2xs transition-colors",
                                                      porcentajeAbono && porcentajeAbono !== '100' && porcentajeAbono !== '50' && porcentajeAbono !== '25'
                                                          ? "border-primary ring-1 ring-primary/40"
                                                          : "border-input hover:border-primary/50"
                                                  )}
                                                  title="Ingresa cualquier porcentaje personalizado a voluntad"
                                              >
                                                  <Percent className="h-3 w-3 text-primary mr-1 shrink-0" />
                                                  <input 
                                                      type="number"
                                                      min="0"
                                                      max="100"
                                                      step="any"
                                                      value={porcentajeAbono}
                                                      onChange={(e) => handlePorcentajeChange(e.target.value)}
                                                      placeholder="%"
                                                      className="w-9 text-[11px] font-bold text-center bg-transparent border-none outline-hidden p-0 font-mono [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                                  />
                                                  <span className="text-[10px] font-semibold text-muted-foreground">%</span>
                                              </div>
                                          </div>
                                      </div>
                                      <Input 
                                          id="monto-abono" 
                                          type="number" 
                                          step="0.01"
                                          value={montoAbono} 
                                          onChange={(e) => handleMontoAbonoChange(e.target.value)} 
                                          className="font-mono text-base font-bold bg-background" 
                                          placeholder="0.00"
                                      />
                                      {baseDeudaActual > 0 && montoAbono && !isNaN(parseFloat(montoAbono)) && (
                                          <div className="text-[10px] text-muted-foreground flex items-center justify-between px-0.5">
                                              <span>Base de cálculo: <strong className="font-mono text-foreground">Q{baseDeudaActual.toFixed(2)}</strong></span>
                                              <span className="text-primary font-semibold font-mono">
                                                  {((parseFloat(montoAbono) / baseDeudaActual) * 100).toFixed(1)}% del saldo
                                              </span>
                                          </div>
                                      )}
                                  </div>

                                  <div className="space-y-1.5">
                                      <Label htmlFor="metodo-abono" className="text-xs font-semibold">Método de Pago</Label>
                                      <Select value={detallesPago.metodo} onValueChange={(value) => setDetallesPago(prev => ({...prev, metodo: value}))}>
                                          <SelectTrigger id="metodo-abono" className="text-sm bg-background">
                                              <SelectValue placeholder="Seleccionar método..."/>
                                          </SelectTrigger>
                                          <SelectContent>
                                              {metodosPago.map(metodo => (
                                                  <SelectItem key={metodo.id} value={metodo.id.toString()}>
                                                      {metodo.name}
                                                  </SelectItem>
                                              ))}
                                          </SelectContent>
                                      </Select>
                                  </div>

                                  {mostrarCampoDocumento && (
                                      <div className="sm:col-span-2 space-y-1.5">
                                          <Label htmlFor="documentNumber-abono" className="text-xs font-semibold">No. Documento / Referencia Bancaria</Label>
                                          <Input
                                              id="documentNumber-abono"
                                              value={detallesPago.documentNumber}
                                              onChange={(e) => setDetallesPago(prev => ({...prev, documentNumber: e.target.value}))}
                                              placeholder="Ej: Depósito No. 981245, Cheque Banrural #5031"
                                              className="bg-background"
                                          />
                                      </div>
                                  )}
                              </div>

                              {/* Selector de Estrategia de Aplicación por Lote (cuando es Abono General) */}
                              {facturaSeleccionadaAbonoId === 'all' && (
                                  <div className="pt-2 border-t space-y-1.5">
                                      <div className="flex items-center justify-between">
                                          <Label className="text-xs font-semibold flex items-center gap-1.5 text-foreground">
                                              <Layers className="h-3.5 w-3.5 text-primary" />
                                              ¿Cómo deseas aplicar el abono a las facturas por lotes?
                                          </Label>
                                          <Badge variant="outline" className="text-[10px] uppercase font-semibold text-primary">
                                              {estrategiaAbono === 'fifo' ? 'FIFO (Más Antiguas Primero)' : 'LIFO (Más Recientes Primero)'}
                                          </Badge>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                          <button
                                              type="button"
                                              onClick={() => setEstrategiaAbono('fifo')}
                                              className={cn(
                                                  "p-2.5 rounded-lg border text-left transition-all flex flex-col gap-0.5",
                                                  estrategiaAbono === 'fifo'
                                                      ? "border-primary bg-primary/10 ring-1 ring-primary text-foreground"
                                                      : "border-border bg-background hover:bg-accent/40 text-muted-foreground"
                                              )}
                                          >
                                              <div className="flex items-center justify-between w-full">
                                                  <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                                      <span className={cn("w-2 h-2 rounded-full", estrategiaAbono === 'fifo' ? "bg-primary" : "bg-muted-foreground")} />
                                                      FIFO: Más Antiguas Primero
                                                  </span>
                                                  <Badge variant="secondary" className="text-[9px] px-1.5 py-0 h-4">Recomendado</Badge>
                                              </div>
                                              <span className="text-[11px] leading-tight text-muted-foreground">
                                                  Liquida primero facturas vencidas o con mayor antigüedad para sanear mora.
                                              </span>
                                          </button>
                                          <button
                                              type="button"
                                              onClick={() => setEstrategiaAbono('lifo')}
                                              className={cn(
                                                  "p-2.5 rounded-lg border text-left transition-all flex flex-col gap-0.5",
                                                  estrategiaAbono === 'lifo'
                                                      ? "border-primary bg-primary/10 ring-1 ring-primary text-foreground"
                                                      : "border-border bg-background hover:bg-accent/40 text-muted-foreground"
                                              )}
                                          >
                                              <div className="flex items-center justify-between w-full">
                                                  <span className="font-semibold text-xs text-foreground flex items-center gap-1.5">
                                                      <span className={cn("w-2 h-2 rounded-full", estrategiaAbono === 'lifo' ? "bg-primary" : "bg-muted-foreground")} />
                                                      LIFO: Más Recientes Primero
                                                  </span>
                                              </div>
                                              <span className="text-[11px] leading-tight text-muted-foreground">
                                                  Amortiza primero compras nuevas o no vencidas hasta agotar el monto.
                                              </span>
                                          </button>
                                      </div>
                                  </div>
                              )}
                          </div>

                          {/* SECCIÓN 2: FACTURAS PENDIENTES (ABAJO, DENTRO DE SCROLLAREA PARA NO EMPUJAR EL FORMULARIO) */}
                          <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                  <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                      Facturas Pendientes ({facturasClienteActual.length})
                                  </Label>
                                  <span className="text-[11px] text-muted-foreground">
                                      Haz clic en una factura si deseas liquidar una en específico
                                  </span>
                              </div>

                              <div className="border rounded-xl overflow-hidden bg-card">
                                  <ScrollArea className="max-h-[200px]">
                                      <Table>
                                          <TableHeader>
                                              <TableRow className="bg-muted/30 sticky top-0 z-10">
                                                  <TableHead className="w-10"></TableHead>
                                                  <TableHead className="text-xs">Factura</TableHead>
                                                  <TableHead className="text-xs">Vendedor</TableHead>
                                                  <TableHead className="text-xs">Terminal</TableHead>
                                                  <TableHead className="text-xs">Vencimiento</TableHead>
                                                  <TableHead className="text-xs text-right">Saldo Factura</TableHead>
                                              </TableRow>
                                          </TableHeader>
                                          <TableBody>
                                              {facturasClienteActual.length === 0 ? (
                                                  <TableRow>
                                                      <TableCell colSpan={6} className="text-center py-4 text-xs text-muted-foreground">
                                                          No hay facturas desglosadas; el abono se aplicará directamente al saldo acumulado del cliente.
                                                      </TableCell>
                                                  </TableRow>
                                              ) : (
                                                  facturasClienteActual.map((f) => {
                                                      const diasInfo = getDiasVencimiento(f.dueDate);
                                                      const esSeleccionada = facturaSeleccionadaAbonoId === f.invoice;
                                                      return (
                                                          <TableRow 
                                                              key={f.invoice}
                                                              className={cn("cursor-pointer hover:bg-muted/40 transition-colors", esSeleccionada && "bg-primary/10")}
                                                              onClick={() => {
                                                                  setFacturaSeleccionadaAbonoId(f.invoice);
                                                                  setMontoAbono(f.remaining.toFixed(2));
                                                                  setPorcentajeAbono('100');
                                                              }}
                                                          >
                                                              <TableCell className="text-center">
                                                                  <input 
                                                                      type="radio" 
                                                                      name="facturaAbono" 
                                                                      checked={esSeleccionada}
                                                                      onChange={() => {
                                                                          setFacturaSeleccionadaAbonoId(f.invoice);
                                                                          setMontoAbono(f.remaining.toFixed(2));
                                                                          setPorcentajeAbono('100');
                                                                      }}
                                                                      className="cursor-pointer"
                                                                  />
                                                              </TableCell>
                                                              <TableCell className="font-mono font-medium text-xs">{f.invoice}</TableCell>
                                                              <TableCell className="text-xs">
                                                                  <div className="flex items-center gap-1 text-muted-foreground">
                                                                      <User className="h-3 w-3" />
                                                                      <span>{f.sellerName || 'Joel Eliseo'}</span>
                                                                  </div>
                                                              </TableCell>
                                                              <TableCell className="text-xs">
                                                                  <Badge variant="outline" className="text-[10px]">T-{f.terminalId || '1'}</Badge>
                                                              </TableCell>
                                                              <TableCell className="text-xs">
                                                                  <span className={cn("text-[11px] font-medium flex items-center gap-1", diasInfo.esVencida ? "text-destructive" : "text-amber-600")}>
                                                                      <Clock className="h-3 w-3" />
                                                                      {diasInfo.texto}
                                                                  </span>
                                                              </TableCell>
                                                              <TableCell className="text-right font-mono font-bold text-xs text-destructive">
                                                                  Q{f.remaining.toFixed(2)}
                                                              </TableCell>
                                                          </TableRow>
                                                      );
                                                  })
                                              )}
                                          </TableBody>
                                      </Table>
                                  </ScrollArea>
                              </div>
                          </div>
                      </div>
                  )}
                </div>

                <DialogFooter className="pt-3 border-t shrink-0 flex items-center justify-between sm:justify-between w-full">
                  <Button variant="secondary" onClick={() => setDialogoAbonoAbierto(false)}>
                      Cancelar
                  </Button>
                  {clienteAbono && (
                      <Button 
                          onClick={handleConfirmBulkPayment}
                          className="bg-primary font-semibold gap-2"
                          disabled={!montoAbono || parseFloat(montoAbono) <= 0 || !detallesPago.metodo}
                      >
                          <Printer className="h-4 w-4" />
                          Confirmar Abono y Emitir Recibo
                      </Button>
                  )}
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={dialogoAbonoProveedorAbierto} onOpenChange={setDialogoAbonoProveedorAbierto}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Abonar a Cuenta de Proveedor</DialogTitle>
                  <DialogDescription>
                    Selecciona un proveedor y el monto a abonar. El pago se aplicará a las órdenes de compra más antiguas.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="supplier-select" className="text-right">Proveedor</Label>
                    <Select onValueChange={(value) => setProveedorAbono(suppliers.find(s => s.id === value) || null)}>
                        <SelectTrigger id="supplier-select" className="col-span-3">
                            <SelectValue placeholder="Seleccionar proveedor..." />
                        </SelectTrigger>
                        <SelectContent>
                            {suppliers.filter(s => parseFloat(s.currentBalance.replace(/[Q,]/g,'')) > 0).map(supplier => (
                                <SelectItem key={supplier.id} value={supplier.id}>
                                    {supplier.name} (Deuda: {supplier.currentBalance})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="monto-abono-prov" className="text-right">Monto a Pagar</Label>
                    <Input id="monto-abono-prov" type="number" value={montoAbonoProveedor} onChange={(e) => setMontoAbonoProveedor(e.target.value)} className="col-span-3" placeholder="0.00"/>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="metodo-abono-prov" className="text-right">Método</Label>
                     <Select value={detallesPago.metodo} onValueChange={(value) => setDetallesPago(prev => ({...prev, metodo: value}))}>
                        <SelectTrigger id="metodo-abono-prov" className="col-span-3"><SelectValue placeholder="Seleccionar método..."/></SelectTrigger>
                        <SelectContent>{metodosPago.map(metodo => (<SelectItem key={metodo.id} value={metodo.id.toString()}>{metodo.name}</SelectItem>))}</SelectContent>
                    </Select>
                  </div>
                  {mostrarCampoDocumento && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="documentNumber-abono-prov" className="text-right">No. Doc. / Ref.</Label>
                            <Input
                                id="documentNumber-abono-prov"
                                value={detallesPago.documentNumber}
                                onChange={(e) => setDetallesPago(prev => ({...prev, documentNumber: e.target.value}))}
                                className="col-span-3"
                                placeholder="Ej: Cheque 12345, Transf. 67890"
                            />
                        </div>
                    )}
                </div>
                <DialogFooter>
                  <Button variant="secondary" onClick={() => setDialogoAbonoProveedorAbierto(false)}>Cancelar</Button>
                  <Button onClick={handleConfirmBulkSupplierPayment}>Confirmar Abono</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>


            <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Nuevo Movimiento de Caja</DialogTitle>
                  <DialogDescription>
                    Registra una entrada o salida de efectivo manual.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="type" className="text-right">Tipo</Label>
                        <Select
                          value={nuevoMovimiento.tipo}
                          onValueChange={(value) => setNuevoMovimiento(prev => ({ ...prev, tipo: value }))}
                        >
                          <SelectTrigger id="type" className="col-span-3">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Salida Manual">Salida de Efectivo (Gasto)</SelectItem>
                            <SelectItem value="Entrada Manual">Entrada de Efectivo</SelectItem>
                          </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="monto" className="text-right">Monto (Q)</Label>
                        <Input
                          id="monto"
                          type="number"
                          value={nuevoMovimiento.monto}
                          onChange={(e) => setNuevoMovimiento(prev => ({...prev, monto: e.target.value}))}
                          className="col-span-3"
                          placeholder="0.00"
                        />
                    </div>
                     <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="concepto" className="text-right">Concepto</Label>
                        <Textarea
                          id="concepto"
                          value={nuevoMovimiento.concepto}
                          onChange={(e) => setNuevoMovimiento(prev => ({...prev, concepto: e.target.value}))}
                          className="col-span-3"
                          placeholder="Ej: Compra de agua purificada"
                        />
                    </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setDialogoAbierto(false)}>Cancelar</Button>
                  <Button type="button" onClick={manejarGuardarMovimiento}>Guardar Movimiento</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

             <Dialog open={dialogoPagoAbierto} onOpenChange={setDialogoPagoAbierto}>
                <DialogContent>
                    <DialogHeader>
                    <DialogTitle>Registrar Pago: Factura {facturaSeleccionada?.invoice}</DialogTitle>
                    <DialogDescription>
                        Total: <span className="font-bold">{facturaSeleccionada?.total}</span>. 
                        Pendiente: <span className="font-bold">Q{facturaSeleccionada?.remaining.toFixed(2)}</span>.
                    </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="monto" className="text-right">Monto a Pagar</Label>
                        <Input
                            id="monto"
                            type="number"
                            value={detallesPago.monto}
                            onChange={(e) => setDetallesPago(prev => ({...prev, monto: e.target.value}))}
                            className="col-span-3"
                            placeholder="0.00"
                            max={facturaSeleccionada?.remaining.toFixed(2)}
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="metodo" className="text-right">Método</Label>
                        <Select
                            value={detallesPago.metodo}
                            onValueChange={(value) => setDetallesPago(prev => ({...prev, metodo: value}))}
                        >
                            <SelectTrigger id="metodo" className="col-span-3">
                            <SelectValue placeholder="Seleccionar método..."/>
                            </SelectTrigger>
                            <SelectContent>
                            {metodosPago.map(metodo => (
                                <SelectItem key={metodo.id} value={metodo.id.toString()}>
                                {metodo.name}
                                </SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                    </div>
                    {mostrarCampoDocumento && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="documentNumber" className="text-right">No. Doc. / Ref.</Label>
                            <Input
                                id="documentNumber"
                                value={detallesPago.documentNumber}
                                onChange={(e) => setDetallesPago(prev => ({...prev, documentNumber: e.target.value}))}
                                className="col-span-3"
                                placeholder="Ej: Cheque 12345, Transf. 67890"
                            />
                        </div>
                    )}
                    </div>
                    <DialogFooter>
                    <Button variant="secondary" onClick={() => setDialogoPagoAbierto(false)}>Cancelar</Button>
                    <Button onClick={manejarRegistrarPago}>Confirmar Pago</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            <Dialog open={dialogoPagoProveedorAbierto} onOpenChange={setDialogoPagoProveedorAbierto}>
                <DialogContent>
                    <DialogHeader>
                    <DialogTitle>Registrar Pago: Orden {ordenSeleccionada?.order}</DialogTitle>
                    <DialogDescription>
                        Proveedor: {ordenSeleccionada?.supplierName}. Total: <span className="font-bold">{ordenSeleccionada?.total}</span>.
                    </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="monto-prov" className="text-right">Monto a Pagar</Label>
                        <Input
                            id="monto-prov"
                            type="number"
                            value={detallesPago.monto}
                            onChange={(e) => setDetallesPago(prev => ({...prev, monto: e.target.value}))}
                            className="col-span-3"
                            placeholder="0.00"
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="metodo-prov" className="text-right">Método</Label>
                        <Select
                            value={detallesPago.metodo}
                            onValueChange={(value) => setDetallesPago(prev => ({...prev, metodo: value}))}
                        >
                            <SelectTrigger id="metodo-prov" className="col-span-3">
                            <SelectValue placeholder="Seleccionar método..."/>
                            </SelectTrigger>
                            <SelectContent>
                            {metodosPago.map(metodo => (
                                <SelectItem key={metodo.id} value={metodo.id.toString()}>
                                {metodo.name}
                                </SelectItem>
                            ))}
                            </SelectContent>
                        </Select>
                    </div>
                    {mostrarCampoDocumento && (
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="documentNumber-prov" className="text-right">No. Doc. / Ref.</Label>
                            <Input
                                id="documentNumber-prov"
                                value={detallesPago.documentNumber}
                                onChange={(e) => setDetallesPago(prev => ({...prev, documentNumber: e.target.value}))}
                                className="col-span-3"
                                placeholder="Ej: Cheque 12345, Transf. 67890"
                            />
                        </div>
                    )}
                    </div>
                    <DialogFooter>
                    <Button variant="secondary" onClick={() => setDialogoPagoProveedorAbierto(false)}>Cancelar</Button>
                    <Button onClick={manejarRegistrarPagoProveedor}>Confirmar Pago</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

             <Dialog open={isReservationPaymentOpen} onOpenChange={setIsReservationPaymentOpen}>
                <DialogContent>
                    <DialogHeader>
                    <DialogTitle>Registrar Abono a Reservación</DialogTitle>
                    <DialogDescription>
                        ID: {selectedReservation?.id} | Saldo Pendiente: Q{selectedReservation?.remainingBalance.toFixed(2)}
                    </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="reservation-payment-amount" className="text-right">Monto</Label>
                            <Input
                                id="reservation-payment-amount"
                                type="number"
                                value={reservationPaymentAmount}
                                onChange={(e) => setReservationPaymentAmount(parseFloat(e.target.value) || 0)}
                                className="col-span-3"
                                placeholder="0.00"
                                max={selectedReservation?.remainingBalance.toFixed(2)}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="secondary" onClick={() => setIsReservationPaymentOpen(false)}>Cancelar</Button>
                        <Button onClick={handleRegisterReservationPayment}>Confirmar Abono</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={dialogoCierreAbierto} onOpenChange={setDialogoCierreAbierto}>
                <DialogContent className="sm:max-w-2xl max-h-[92vh] flex flex-col p-6">
                    <DialogHeader className="pb-3 border-b shrink-0">
                        <div className="flex items-center justify-between">
                            <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                                <Scale className="h-5 w-5 text-primary" />
                                {arqueoRevelado ? "Resultado del Cuadre de Caja" : "Arqueo Ciego de Caja (Conteo Físico)"}
                            </DialogTitle>
                            <Badge variant={arqueoRevelado ? "default" : "secondary"} className="text-xs">
                                {arqueoRevelado ? "Auditoría Revelada" : "Modo Ciego Activo"}
                            </Badge>
                        </div>
                        <DialogDescription className="text-xs">
                            {arqueoRevelado 
                                ? "Verificación de diferencias entre el efectivo físico contado y el saldo teórico registrado."
                                : "Ingresa el conteo de billetes y monedas. El saldo del sistema permanece oculto para garantizar un cierre imparcial."}
                        </DialogDescription>
                    </DialogHeader>

                    {datosReporte && (
                        <div className="flex-grow overflow-y-auto py-3 space-y-4 pr-1">
                            {!arqueoRevelado ? (
                                /* PASO 1: CONTEO FÍSICO CIEGO POR DENOMINACIONES */
                                <div className="space-y-4">
                                    <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 flex items-start gap-2.5">
                                        <EyeOff className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                        <div className="text-xs space-y-0.5">
                                            <p className="font-semibold text-foreground">Protocolo de Auditoría Ciega</p>
                                            <p className="text-muted-foreground">Cuenta el dinero físico en tu gaveta e ingresa la cantidad de piezas por billete/moneda. El sistema calculará el total automáticamente.</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {/* Columna Billetes */}
                                        <div className="p-3.5 rounded-xl border bg-card space-y-2.5">
                                            <span className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                                                <Banknote className="h-3.5 w-3.5 text-primary" />
                                                Billetes (Quetzales)
                                            </span>
                                            <div className="space-y-2">
                                                {[
                                                    { key: 'q200', label: 'Q200', val: 200 },
                                                    { key: 'q100', label: 'Q100', val: 100 },
                                                    { key: 'q50', label: 'Q50', val: 50 },
                                                    { key: 'q20', label: 'Q20', val: 20 },
                                                    { key: 'q10', label: 'Q10', val: 10 },
                                                    { key: 'q5', label: 'Q5', val: 5 },
                                                ].map((d) => {
                                                    const subtotal = (denominaciones[d.key] || 0) * d.val;
                                                    return (
                                                        <div key={d.key} className="flex items-center justify-between gap-2 text-xs">
                                                            <span className="font-mono font-bold w-12 text-foreground">{d.label}</span>
                                                            <Input
                                                                type="number"
                                                                min="0"
                                                                placeholder="0"
                                                                value={denominaciones[d.key] || ''}
                                                                onChange={(e) => handleDenominacionChange(d.key, e.target.value)}
                                                                className="h-8 text-center text-xs font-mono w-20"
                                                            />
                                                            <span className="font-mono text-muted-foreground w-20 text-right">
                                                                = Q{subtotal.toFixed(2)}
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Columna Monedas & Totalizador */}
                                        <div className="flex flex-col justify-between gap-4">
                                            <div className="p-3.5 rounded-xl border bg-card space-y-2.5">
                                                <span className="text-xs font-bold text-foreground flex items-center gap-1.5 uppercase tracking-wider">
                                                    <Coins className="h-3.5 w-3.5 text-primary" />
                                                    Monedas (Quetzales)
                                                </span>
                                                <div className="space-y-2">
                                                    {[
                                                        { key: 'q1', label: 'Q1.00', val: 1.0 },
                                                        { key: 'q050', label: 'Q0.50', val: 0.5 },
                                                        { key: 'q025', label: 'Q0.25', val: 0.25 },
                                                        { key: 'q010', label: 'Q0.10', val: 0.1 },
                                                    ].map((d) => {
                                                        const subtotal = (denominaciones[d.key] || 0) * d.val;
                                                        return (
                                                            <div key={d.key} className="flex items-center justify-between gap-2 text-xs">
                                                                <span className="font-mono font-bold w-12 text-foreground">{d.label}</span>
                                                                <Input
                                                                    type="number"
                                                                    min="0"
                                                                    placeholder="0"
                                                                    value={denominaciones[d.key] || ''}
                                                                    onChange={(e) => handleDenominacionChange(d.key, e.target.value)}
                                                                    className="h-8 text-center text-xs font-mono w-20"
                                                                />
                                                                <span className="font-mono text-muted-foreground w-20 text-right">
                                                                    = Q{subtotal.toFixed(2)}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            {/* Tarjeta de Total Físico Contado */}
                                            <div className="p-4 rounded-xl border bg-muted/40 text-center space-y-1">
                                                <span className="text-xs text-muted-foreground uppercase font-semibold">Total Efectivo Contado</span>
                                                <p className="text-2xl font-black font-mono text-foreground">
                                                    Q{parseFloat(montoContado || '0').toFixed(2)}
                                                </p>
                                                <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                                                    <Input
                                                        type="number"
                                                        placeholder="O ingresar total directo..."
                                                        value={montoContado}
                                                        onChange={(e) => setMontoContado(e.target.value)}
                                                        className="h-7 text-xs font-mono max-w-[170px] text-center"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* PASO 2: RESULTADO DE LA AUDITORÍA (REVELADO) */
                                <div className="space-y-4">
                                    {(() => {
                                        const contado = parseFloat(montoContado) || 0;
                                        const esperado = datosReporte.finalBalance;
                                        const diff = contado - esperado;
                                        const esCuadrada = Math.abs(diff) < 0.01;
                                        const esSobrante = diff > 0.01;
                                        const esFaltante = diff < -0.01;

                                        return (
                                            <div className={cn(
                                                "p-4 rounded-2xl border text-center space-y-2",
                                                esCuadrada && "border-emerald-500/40 bg-emerald-500/10",
                                                esSobrante && "border-blue-500/40 bg-blue-500/10",
                                                esFaltante && "border-red-500/40 bg-red-500/10"
                                            )}>
                                                <div className="flex items-center justify-center gap-2">
                                                    {esCuadrada && <CheckCircle2 className="h-6 w-6 text-emerald-600" />}
                                                    {esSobrante && <ArrowUp className="h-6 w-6 text-blue-600" />}
                                                    {esFaltante && <AlertTriangle className="h-6 w-6 text-red-600" />}
                                                    <h3 className={cn(
                                                        "text-lg font-black",
                                                        esCuadrada && "text-emerald-700 dark:text-emerald-400",
                                                        esSobrante && "text-blue-700 dark:text-blue-400",
                                                        esFaltante && "text-red-700 dark:text-red-400"
                                                    )}>
                                                        {esCuadrada ? "¡CAJA CUADRADA EXACTA!" : esSobrante ? `SOBRANTE DE CAJA: +Q${diff.toFixed(2)}` : `FALTANTE DE CAJA: -Q${Math.abs(diff).toFixed(2)}`}
                                                    </h3>
                                                </div>

                                                <div className="grid grid-cols-3 gap-3 pt-2 text-center">
                                                    <div className="p-2.5 rounded-xl bg-background border">
                                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Físico Contado</span>
                                                        <p className="text-base font-bold font-mono text-foreground">Q{contado.toFixed(2)}</p>
                                                    </div>
                                                    <div className="p-2.5 rounded-xl bg-background border">
                                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Esperado en Sistema</span>
                                                        <p className="text-base font-bold font-mono text-foreground">Q{esperado.toFixed(2)}</p>
                                                    </div>
                                                    <div className="p-2.5 rounded-xl bg-background border">
                                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Diferencia Neta</span>
                                                        <p className={cn(
                                                            "text-base font-bold font-mono",
                                                            esCuadrada ? "text-emerald-600" : esSobrante ? "text-blue-600" : "text-red-600"
                                                        )}>
                                                            {diff >= 0 ? `+Q${diff.toFixed(2)}` : `-Q${Math.abs(diff).toFixed(2)}`}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Desglose de Movimientos del Turno */}
                                    <div className="p-3.5 rounded-xl border bg-muted/20 space-y-2 text-xs">
                                        <span className="font-semibold uppercase tracking-wider text-muted-foreground text-[11px] block">
                                            Desglose Operativo del Turno
                                        </span>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Fondo Inicial:</span>
                                                    <span className="font-mono font-medium">Q{datosReporte.initialBalance.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-emerald-600">Ventas en Efectivo:</span>
                                                    <span className="font-mono font-medium text-emerald-600">+Q{datosReporte.totalSales.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-emerald-600">Cobros / Abonos:</span>
                                                    <span className="font-mono font-medium text-emerald-600">+Q{datosReporte.totalCollections.toFixed(2)}</span>
                                                </div>
                                            </div>
                                            <div className="space-y-1.5">
                                                <div className="flex justify-between">
                                                    <span className="text-rose-600">Gastos / Compras:</span>
                                                    <span className="font-mono font-medium text-rose-600">-Q{datosReporte.totalSupplierPayments.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-rose-600">Salidas Manuales:</span>
                                                    <span className="font-mono font-medium text-rose-600">-Q{datosReporte.totalManualExpenses.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between font-bold border-t pt-1">
                                                    <span>Saldo Final Teórico:</span>
                                                    <span className="font-mono">Q{datosReporte.finalBalance.toFixed(2)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="pt-3 border-t shrink-0 flex items-center justify-between sm:justify-between w-full">
                        <Button variant="secondary" size="sm" onClick={() => setDialogoCierreAbierto(false)}>
                            Cancelar
                        </Button>

                        {!arqueoRevelado ? (
                            <Button 
                                type="button" 
                                size="sm" 
                                className="gap-2 font-semibold bg-primary"
                                onClick={() => setArqueoRevelado(true)}
                                disabled={parseFloat(montoContado || '0') <= 0}
                            >
                                <Scale className="h-4 w-4" />
                                Comparar y Auditar Caja
                            </Button>
                        ) : (
                            <div className="flex items-center gap-2">
                                <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => setArqueoRevelado(false)}
                                >
                                    Modificar Conteo
                                </Button>
                                <Button 
                                    size="sm" 
                                    className="gap-2 font-semibold"
                                    onClick={confirmarImprimirCierre}
                                >
                                    <Printer className="h-4 w-4" />
                                    Confirmar e Imprimir Reporte Z
                                </Button>
                            </div>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            <Dialog open={dialogoPostCierreAbierto} onOpenChange={setDialogoPostCierreAbierto}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Acción Final del Cierre</DialogTitle>
                        <DialogDescription>
                            ¿Qué deseas hacer con el dinero contado en caja?
                        </DialogDescription>
                    </DialogHeader>
                    <RadioGroup 
                        value={opcionPostCierre} 
                        onValueChange={(val: 'leave' | 'withdraw') => setOpcionPostCierre(val)}
                        className="py-4 space-y-4"
                    >
                        <Label htmlFor="leave" className="flex items-center gap-3 border rounded-md p-3 cursor-pointer has-[:checked]:border-primary">
                             <RadioGroupItem value="leave" id="leave" className="mt-1" />
                             <div>
                                <p className="font-medium flex items-center gap-2"><WalletCards />Dejar el dinero en caja</p>
                                <p className="text-sm text-muted-foreground">El monto contado (Q{parseFloat(montoContado).toFixed(2)}) se registrará como fondo inicial para el siguiente turno.</p>
                             </div>
                        </Label>
                        <Label htmlFor="withdraw" className="flex items-center gap-3 border rounded-md p-3 cursor-pointer has-[:checked]:border-primary">
                             <RadioGroupItem value="withdraw" id="withdraw" className="mt-1" />
                             <div>
                                <p className="font-medium flex items-center gap-2"><LogOut />Retirar todo el dinero</p>
                                <p className="text-sm text-muted-foreground">Se registrará una salida por el total del dinero contado, dejando la caja en cero.</p>
                             </div>
                        </Label>
                    </RadioGroup>
                    <DialogFooter>
                        <Button onClick={finalizarProcesoCierre}>Confirmar Acción</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>


            {/* Modal de Previsualización e Impresión de Recibo de Caja */}
            <Dialog open={isReceiptPreviewOpen} onOpenChange={setIsReceiptPreviewOpen}>
                <DialogContent className="sm:max-w-md p-6">
                    <DialogHeader className="pb-3 border-b">
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <Receipt className="h-5 w-5 text-emerald-600" />
                            Comprobante de Caja Emitido
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Recibo oficial de cobro registrado en caja central. Formato configurable (Ticket 80mm / Carta).
                        </DialogDescription>
                    </DialogHeader>

                    {/* Selector de Formato de Impresión */}
                    <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border text-xs mt-1">
                        <span className="font-semibold text-muted-foreground flex items-center gap-1.5">
                            <Printer className="h-3.5 w-3.5 text-primary" /> Formato:
                        </span>
                        <div className="flex items-center gap-1">
                            <Button
                                type="button"
                                size="sm"
                                variant={activeReceiptFormat === 'ticket_80mm' ? 'default' : 'outline'}
                                className="h-7 text-xs px-2.5 font-medium"
                                onClick={() => setActiveReceiptFormat('ticket_80mm')}
                            >
                                Ticket 80mm
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={activeReceiptFormat === 'standard_pdf' ? 'default' : 'outline'}
                                className="h-7 text-xs px-2.5 font-medium"
                                onClick={() => setActiveReceiptFormat('standard_pdf')}
                            >
                                Carta / A4
                            </Button>
                        </div>
                    </div>

                    {receiptData && (
                        <div className="space-y-4 py-3 text-sm">
                            <div className="p-3 rounded-xl bg-muted/30 border space-y-1.5 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">No. Recibo / Ref:</span>
                                    <span className="font-mono font-bold text-foreground">{receiptData.payment.documentNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Fecha:</span>
                                    <span className="font-mono text-foreground">{receiptData.payment.date ? format(parseISO(receiptData.payment.date), 'dd/MM/yyyy HH:mm') : '-'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Cliente:</span>
                                    <span className="font-medium text-foreground">{receiptData.entity.name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">NIT:</span>
                                    <span className="font-mono text-foreground">{receiptData.entity.nit || 'C/F'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Caja / Terminal:</span>
                                    <span className="text-foreground">{receiptData.branchInfo?.name || 'Matriz'} (T-{terminalSeleccionada || '1'})</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Método de Pago:</span>
                                    <Badge variant="outline" className="text-[10px]">{receiptData.payment.method}</Badge>
                                </div>
                            </div>

                            <div className="p-4 rounded-xl border bg-emerald-500/10 border-emerald-500/30 text-center space-y-1">
                                <span className="text-xs text-muted-foreground uppercase font-semibold">Monto Cobrado</span>
                                <p className="text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                                    Q{receiptData.payment.amount.toFixed(2)}
                                </p>
                            </div>

                            {receiptData.balance && (
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="p-2.5 rounded-lg border bg-card text-center">
                                        <span className="text-muted-foreground block text-[10px] uppercase">Saldo Anterior</span>
                                        <span className="font-mono font-bold text-foreground">Q{receiptData.balance.previous.toFixed(2)}</span>
                                    </div>
                                    <div className="p-2.5 rounded-lg border bg-card text-center">
                                        <span className="text-muted-foreground block text-[10px] uppercase">Nuevo Saldo</span>
                                        <span className={cn("font-mono font-bold", receiptData.balance.new > 0 ? "text-destructive" : "text-emerald-600")}>
                                            Q{receiptData.balance.new.toFixed(2)}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {receiptData.appliedTo && receiptData.appliedTo.length > 0 && (
                                <div className="border rounded-lg p-2.5 space-y-1 bg-card text-xs">
                                    <span className="font-semibold text-muted-foreground text-[10px] uppercase block">Aplicado a:</span>
                                    {receiptData.appliedTo.map((item, idx) => (
                                        <div key={idx} className="flex justify-between text-xs font-mono">
                                            <span>Factura {item.id}</span>
                                            <span className="font-bold text-emerald-600">Q{item.amount.toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <DialogFooter className="pt-2 border-t flex sm:justify-between w-full">
                        <Button variant="secondary" size="sm" onClick={() => setIsReceiptPreviewOpen(false)}>
                            Cerrar
                        </Button>
                        <Button 
                            size="sm" 
                            className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            onClick={() => {
                                imprimirReciboActual(activeReceiptFormat);
                            }}
                        >
                            <Printer className="h-4 w-4" />
                            Imprimir ({activeReceiptFormat === 'ticket_80mm' ? 'Ticket 80mm' : 'Carta'})
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="absolute left-[-9999px] top-0">
                <div ref={printableRef}>
                    {datosReporte && infoEmpresa && (
                        <PrintableCashRegisterReport 
                            reportData={datosReporte} 
                            companyInfo={infoEmpresa}
                            branchInfo={sucursales.find(s => s.id.toString() === sucursalSeleccionada)}
                        />
                    )}
                </div>
                <div ref={printableReceiptRef}>
                    {receiptData && (
                        <PrintablePaymentReceipt 
                            {...receiptData} 
                            format={activeReceiptFormat}
                            cashierName={user?.name || 'Cajero de Turno'}
                            terminalName={terminales.find(t => t.id.toString() === terminalSeleccionada)?.name || `Terminal ${terminalSeleccionada}`}
                        />
                    )}
                </div>
            </div>
        </>
    );
}
