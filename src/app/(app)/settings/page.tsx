

'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlusCircle, Pencil, Trash2, UploadCloud, ImageIcon, User, Share2, Workflow, Banknote, ShieldCheck, Sparkles, Tag, Lock, Boxes, Truck, AlertTriangle, Eye, Printer, CreditCard, ShieldAlert, Bookmark, RotateCcw, ArrowRightLeft, HandCoins, Layers, Store, Monitor, CheckCircle2, XCircle, Laptop, AlertOctagon, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { PrintablePaymentReceipt } from "@/components/printable-payment-receipt";
import { useAuth } from '@/context/auth-context';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { getSettings, saveSettings, getWorkstationBinding, setWorkstationBinding, clearWorkstationBinding, type WorkstationBinding } from '@/lib/servicios';
import { allPermissions, getPermissionsForRole, type Permission } from '@/lib/auth-service';
import type { CompanyInfo, Branch, PriceTier, DocumentSeries, PosTerminal, Warehouse, PaymentMethod, Tax, ProductFamily, Driver, PosSettings, Settings, StockControlSettings, TerminalType } from '@/lib/settings-service';
import { allTerminalTypes, terminalTypesCanSellDefault } from '@/lib/settings-service';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Switch } from '@/components/ui/switch';
import { UserRole } from '@/lib/user-service';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { getDigifactConfig, saveDigifactConfig, type DigifactConfig } from '@/lib/digifact-service';


/**
 * Página de configuración para administrar los parámetros de la aplicación.
 * @returns {JSX.Element} El componente de la página de configuración.
 */
export default function SettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin' || user?.role === 'Gerente General';
  const [settings, setSettings] = useState<Settings | null>(null);
  
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [isBranchDialogOpen, setIsBranchDialogOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [isWarehouseDialogOpen, setIsWarehouseDialogOpen] = useState(false);
  const [editingSeries, setEditingSeries] = useState<DocumentSeries | null>(null);
  const [isSeriesDialogOpen, setIsSeriesDialogOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<PriceTier | null>(null);
  const [isTierDialogOpen, setIsTierDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [isMethodDialogOpen, setIsMethodDialogOpen] = useState(false);
  const [editingPosTerminal, setEditingPosTerminal] = useState<PosTerminal | null>(null);
  const [isPosTerminalDialogOpen, setIsPosTerminalDialogOpen] = useState(false);
  const [editingTax, setEditingTax] = useState<Tax | null>(null);
  const [isTaxDialogOpen, setIsTaxDialogOpen] = useState(false);
  const [editingFamily, setEditingFamily] = useState<ProductFamily | null>(null);
  const [isFamilyDialogOpen, setIsFamilyDialogOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [isDriverDialogOpen, setIsDriverDialogOpen] = useState(false);
  const [isPreviewReceiptSampleOpen, setIsPreviewReceiptSampleOpen] = useState(false);
  
  // Configuración de Facturación Electrónica Digifact FEL
  const [digifactConfig, setDigifactConfig] = useState<DigifactConfig>(() => getDigifactConfig());
  const [isTestingDigifact, setIsTestingDigifact] = useState(false);
  const [testDigifactResult, setTestDigifactResult] = useState<string | null>(null);
  
  const [workstation, setWorkstation] = useState<WorkstationBinding>({
    deviceId: '',
    deviceName: '',
    terminalId: null,
  });

  useEffect(() => {
    const current = getWorkstationBinding();
    setWorkstation(current);

    const handler = (e: any) => {
      if (e.detail) setWorkstation(e.detail);
    };
    window.addEventListener('diferacsa:workstation-changed', handler);
    return () => window.removeEventListener('diferacsa:workstation-changed', handler);
  }, []);

  const handleAssignWorkstationTerminal = (terminalId: string) => {
    const terminal = (settings?.posTerminals || []).find(t => t.id.toString() === terminalId);
    const updated = setWorkstationBinding({ terminalId });
    setWorkstation(updated);
    toast({
      title: "Equipo Físico Vinculado",
      description: `Este equipo físico ha sido asignado a la terminal "${terminal?.name || terminalId}" (${terminal?.terminalType || 'TPV'}).`,
    });
  };

  const handleUnbindWorkstation = () => {
    const cleared = clearWorkstationBinding();
    setWorkstation(cleared);
    toast({
      title: "Equipo Físico Desvinculado",
      description: "Este equipo físico ya no tiene terminal asignada. No se permitirán ventas ni registros hasta que vuelva a ser vinculado.",
      variant: "destructive",
    });
  };
  
  const companyLogoInputRef = useRef<HTMLInputElement>(null);
  const branchLogoInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    async function loadSettings() {
      setSettings(await getSettings());
    }
    loadSettings();
  }, []);


  const handleCompanyInfoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!settings) return;
    const { name, value } = e.target;
    setSettings(prev => prev ? { ...prev, companyInfo: { ...prev.companyInfo, [name]: value } } : null);
  };
  
  const handleCompanyLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && settings) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        setSettings(prev => prev ? { ...prev, companyInfo: { ...prev.companyInfo, logoUrl: reader.result as string } } : null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSettingsChange = (field: keyof Settings, value: any) => {
    setSettings(prev => prev ? { ...prev, [field]: value } : null);
  }

  const handleReservationSettingsChange = (field: string, value: any) => {
    setSettings(prev => {
      if (!prev) return null;
      return {
        ...prev,
        reservationSettings: {
          ...(prev.reservationSettings || {
            apartadoMinAdvancePercentage: 20,
            apartadoMaxHoldDays: 30,
            apartadoAutoReleaseExpiredStock: true,
            apartadoExpiredAdvancePolicy: 'store_voucher',
            encargoMinAdvancePercentage: 50,
            encargoAutoGeneratePurchaseRequisition: true,
            encargoDefaultLeadDays: 7,
            encargoCancellationPolicy: 'voucher_only',
          }),
          [field]: value
        }
      };
    });
  };

  const handleReturnSettingsChange = (field: string, value: any) => {
    setSettings(prev => {
      if (!prev) return null;
      return {
        ...prev,
        returnSettings: {
          ...(prev.returnSettings || {
            allowReturns: true,
            maxDaysForReturn: 30,
            requireOriginalInvoice: true,
            refundMethodPolicy: 'choice_at_counter',
            requireSupervisorForCashRefund: true,
            restockFeePercentage: 0,
          }),
          [field]: value
        }
      };
    });
  };

  const handleCommissionSettingsChange = (field: string, value: any) => {
    setSettings(prev => {
      if (!prev) return null;
      return {
        ...prev,
        commissionSettings: {
          ...(prev.commissionSettings || {
            defaultCommissionRate: 1.5,
            sharedSaleRule: 'split_70_30',
            commissionBasis: 'total_sale',
            creditSalesCommissionTiming: 'on_payment',
            bonusIncentiveDefault: 250.00,
            igssLaborRate: 4.83,
            igssPatronalRate: 12.67,
            bono14Rate: 8.333,
            aguinaldoRate: 8.333,
            vacationRate: 4.167,
            indemnizacionRate: 9.722,
          }),
          [field]: value
        }
      };
    });
  };

  const handleSaveAllSettings = () => {
    if(settings) {
      saveSettings(settings);
       toast({
        title: "Configuración Guardada",
        description: "Todos los cambios han sido guardados exitosamente.",
      });
    }
  }

  const handleDeleteItem = <T extends {id: number | string, name?: string}>(
    itemType: keyof Settings,
    itemId: number | string,
    usageCheck: () => { inUse: boolean, message: string }
  ) => {
    const check = usageCheck();
    if (check.inUse) {
      toast({
        title: `No se puede eliminar: ${check.message}`,
        variant: 'destructive',
      });
      return;
    }

    setSettings(prev => {
        if (!prev) return null;
        const items = prev[itemType] as T[];
        const updatedItems = items.filter(item => item.id !== itemId);
        return { ...prev, [itemType]: updatedItems };
    });

    toast({
        title: 'Elemento eliminado',
        description: 'El registro ha sido eliminado. Guarda los cambios para confirmar.'
    });
  }
  
  // --- Branch Handlers ---
  const handleBranchInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingBranch) return;
    const { name, value } = e.target;
    setEditingBranch({ 
      ...editingBranch, 
      [name]: name === 'establishmentNumber' ? (parseInt(value, 10) || 1) : value 
    });
  };
  const handleEditBranch = (branch: Branch) => {
    setEditingBranch({ 
      ...branch,
      establishmentNumber: branch.establishmentNumber ?? (branch.id === 2 ? 2 : 1),
      invoiceSeries: branch.invoiceSeries || (branch.id === 2 ? 'FACB' : 'FACA'),
      district: branch.district || 'Tacaná',
      state: branch.state || 'San Marcos',
      postalCode: branch.postalCode || '12001'
    });
    setIsBranchDialogOpen(true);
  };
  const handleAddNewBranch = () => {
    const nextEstNum = (settings?.branches?.length || 0) + 1;
    setEditingBranch({ 
      id: Date.now(), 
      name: '', 
      address: '', 
      logoUrl: '',
      establishmentNumber: nextEstNum,
      invoiceSeries: nextEstNum === 1 ? 'FACA' : `FAC${String.fromCharCode(64 + nextEstNum)}`,
      district: 'Tacaná',
      state: 'San Marcos',
      postalCode: '12001'
    });
    setIsBranchDialogOpen(true);
  };
  const handleSaveBranch = () => {
    if (!editingBranch || !settings) return;
    let updatedBranches;
    const existing = settings.branches.find(b => b.id === editingBranch.id);
    if (existing) {
        updatedBranches = settings.branches.map(b => b.id === editingBranch.id ? editingBranch : b);
    } else {
        updatedBranches = [...settings.branches, editingBranch];
    }
    setSettings(prev => prev ? { ...prev, branches: updatedBranches } : null);

    // Sincronizar automáticamente con la configuración de Digifact FEL
    const branchKey = String(editingBranch.id);
    const estNum = editingBranch.establishmentNumber || (editingBranch.id === 2 ? 2 : 1);
    const updatedFelBranches = {
      ...digifactConfig.branches,
      [branchKey]: {
        establishmentNumber: estNum,
        name: editingBranch.name,
        address: editingBranch.address,
        postalCode: editingBranch.postalCode || '12001',
        district: editingBranch.district || 'Tacaná',
        state: editingBranch.state || 'San Marcos',
        invoiceSeries: editingBranch.invoiceSeries || (estNum === 2 ? 'FACB' : 'FACA'),
      }
    };
    const updatedFelConfig = { ...digifactConfig, branches: updatedFelBranches };
    setDigifactConfig(updatedFelConfig);
    saveDigifactConfig(updatedFelConfig);

    setEditingBranch(null);
    setIsBranchDialogOpen(false);
  };

  // --- Handlers para Digifact FEL ---
  const handleTestDigifactConnection = async () => {
    setIsTestingDigifact(true);
    setTestDigifactResult(null);
    try {
      const res = await fetch('/api/fel/certify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taxId: digifactConfig.taxId,
          username: digifactConfig.username,
          password: digifactConfig.password,
          environment: digifactConfig.environment,
          branchConfig: {
            establishmentNumber: 1,
            name: 'TEST CASA MATRIZ',
            address: '4A CALLE 3-15 ZONA 1',
            invoiceSeries: 'FACA',
          },
          invoice: {
            invoice: `TEST-${Date.now().toString().slice(-4)}`,
            total: '10.00',
            date: new Date().toISOString(),
            products: [{ name: 'Prueba Conexión Digifact SAT', qty: 1, price: 10 }],
          },
          customer: { name: 'CONSUMIDOR FINAL', nit: 'CF' },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTestDigifactResult(`Conexión exitosa. UUID: ${data.authNumber?.slice(0, 8)}... | Serie: ${data.batch} | Est. SAT: ${data.establishmentNumber} (${data.isSimulated ? 'Modo Sandbox Activo' : 'API En Vivo'})`);
        toast({
          title: "Conexión FEL Exitosa",
          description: `Servicio SAT / Digifact operativo para establecimiento No. ${data.establishmentNumber}.`,
        });
      } else {
        setTestDigifactResult(`Error: ${data.error || 'No se pudo conectar'}`);
        toast({
          title: "Error de Conexión FEL",
          description: data.error || 'Verifica las credenciales.',
          variant: 'destructive',
        });
      }
    } catch (err: any) {
      setTestDigifactResult(`Error: ${err.message}`);
    } finally {
      setIsTestingDigifact(false);
    }
  };

  const handleSaveDigifactConfig = () => {
    saveDigifactConfig(digifactConfig);
    toast({
      title: "Configuración FEL Guardada",
      description: "Parámetros de Digifact y asignación de sucursales actualizados correctamente.",
    });
  };
  const handleBranchLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && editingBranch) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onloadend = () => {
            setEditingBranch(prev => prev ? { ...prev, logoUrl: reader.result as string } : null);
        };
        reader.readAsDataURL(file);
    }
  };

  // --- Warehouse Handlers ---
  const handleWarehouseInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editingWarehouse) return;
    const { name, value } = e.target;
    setEditingWarehouse({ ...editingWarehouse, [name]: value });
  };
  const handleWarehouseSelectChange = (value: string) => {
    if (!editingWarehouse) return;
    setEditingWarehouse({ ...editingWarehouse, branch: value });
  };
  const handleEditWarehouse = (warehouse: Warehouse) => {
    setEditingWarehouse({ ...warehouse });
    setIsWarehouseDialogOpen(true);
  };
  const handleAddNewWarehouse = () => {
    setEditingWarehouse({ id: Date.now(), name: '', location: '', capacity: '', manager: '', branch: '' });
    setIsWarehouseDialogOpen(true);
  }
  const handleSaveWarehouse = () => {
    if (!editingWarehouse || !settings) return;
    let updatedWarehouses;
    const existing = settings.warehouses.find(w => w.id === editingWarehouse.id);
    if (existing) {
      updatedWarehouses = settings.warehouses.map(w => w.id === editingWarehouse.id ? editingWarehouse : w);
    } else {
      updatedWarehouses = [...settings.warehouses, editingWarehouse];
    }
    setSettings(prev => prev ? { ...prev, warehouses: updatedWarehouses } : null);
    setEditingWarehouse(null);
    setIsWarehouseDialogOpen(false);
  };

  // --- Document Series Handlers ---
  const handleSeriesInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingSeries) return;
      const { name, value } = e.target;
      const isNumberField = name === 'currentNumber';
      setEditingSeries({ ...editingSeries, [name]: isNumberField ? parseInt(value, 10) || 0 : value });
  };
  const handleSeriesSelectChange = (name: 'documentType' | 'branch', value: string) => {
      if (!editingSeries) return;
      setEditingSeries({ ...editingSeries, [name]: value });
  };
  const handleAddNewSeries = () => {
      setEditingSeries({ id: Date.now(), documentType: 'Factura', branch: '', series: '', currentNumber: 1 });
      setIsSeriesDialogOpen(true);
  };
  const handleEditSeries = (series: DocumentSeries) => {
      setEditingSeries({ ...series });
      setIsSeriesDialogOpen(true);
  };
  const handleSaveSeries = () => {
      if (!editingSeries || !settings) return;
      let updatedSeries;
      const existing = settings.documentSeries.find(s => s.id === editingSeries.id);
      if (existing) {
          updatedSeries = settings.documentSeries.map(s => s.id === editingSeries.id ? editingSeries : s);
      } else {
          updatedSeries = [...settings.documentSeries, editingSeries];
      }
      setSettings(prev => prev ? { ...prev, documentSeries: updatedSeries } : null);
      setEditingSeries(null);
      setIsSeriesDialogOpen(false);
  };

  // --- Price Tier Handlers ---
  const handleTierInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingTier) return;
      setEditingTier({ ...editingTier, name: e.target.value });
  };
  const handleAddNewTier = () => {
      setEditingTier({ id: Date.now(), name: '' });
      setIsTierDialogOpen(true);
  };
  const handleEditTier = (tier: PriceTier) => {
      setEditingTier({ ...tier });
      setIsTierDialogOpen(true);
  };
  const handleSaveTier = () => {
      if (!editingTier || !settings) return;
      let updatedTiers;
      const existing = settings.priceTiers.find(t => t.id === editingTier.id);
      if (existing) {
          updatedTiers = settings.priceTiers.map(t => t.id === editingTier.id ? editingTier : t);
      } else {
          updatedTiers = [...settings.priceTiers, editingTier];
      }
      setSettings(prev => prev ? { ...prev, priceTiers: updatedTiers } : null);
      setEditingTier(null);
      setIsTierDialogOpen(false);
  };

  // --- Payment Method Handlers ---
  const handleMethodInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingMethod) return;
      setEditingMethod({ ...editingMethod, name: e.target.value });
  };
  const handleAddNewMethod = () => {
      setEditingMethod({ id: Date.now(), name: '' });
      setIsMethodDialogOpen(true);
  };
  const handleEditMethod = (method: PaymentMethod) => {
      setEditingMethod({ ...method });
      setIsMethodDialogOpen(true);
  };
  const handleSaveMethod = () => {
      if (!editingMethod || !settings) return;
      let updatedMethods;
      const existing = settings.paymentMethods.find(m => m.id === editingMethod.id);
      if (existing) {
          updatedMethods = settings.paymentMethods.map(m => m.id === editingMethod.id ? editingMethod : m);
      } else {
          updatedMethods = [...settings.paymentMethods, editingMethod];
      }
      setSettings(prev => prev ? { ...prev, paymentMethods: updatedMethods } : null);
      setEditingMethod(null);
      setIsMethodDialogOpen(false);
  };

  // --- POS Terminal Handlers ---
  const handlePosTerminalInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingPosTerminal) return;
      setEditingPosTerminal({ ...editingPosTerminal, name: e.target.value });
  };
  const handlePosTerminalSelectChange = (name: 'branch' | 'invoiceSeries', value: string) => {
      if (!editingPosTerminal) return;

      const newTerminalState = { ...editingPosTerminal, [name]: value };

      if (name === 'branch') {
          newTerminalState.invoiceSeries = '';
      }
      
      setEditingPosTerminal(newTerminalState);
  };
  const handleAddNewPosTerminal = () => {
      setEditingPosTerminal({ 
        id: Date.now(), 
        name: '', 
        branch: settings?.branches[0]?.name || '', 
        invoiceSeries: '',
        terminalType: 'TPV',
        canSell: true,
        description: ''
      });
      setIsPosTerminalDialogOpen(true);
  };
  const handlePosTerminalTypeChange = (type: TerminalType) => {
      if (!editingPosTerminal) return;
      const defaultCanSell = terminalTypesCanSellDefault[type] ?? true;
      setEditingPosTerminal({
          ...editingPosTerminal,
          terminalType: type,
          canSell: defaultCanSell,
      });
  };
  const handleEditPosTerminal = (terminal: PosTerminal) => {
      setEditingPosTerminal({ ...terminal });
      setIsPosTerminalDialogOpen(true);
  };
  const handleSavePosTerminal = () => {
      if (!editingPosTerminal || !settings) return;
      let updatedTerminals;
      const existing = settings.posTerminals.find(t => t.id === editingPosTerminal.id);
      if (existing) {
          updatedTerminals = settings.posTerminals.map(t => (t.id === editingPosTerminal.id ? editingPosTerminal : t));
      } else {
          updatedTerminals = [...settings.posTerminals, editingPosTerminal];
      }
      setSettings(prev => prev ? { ...prev, posTerminals: updatedTerminals } : null);
      setEditingPosTerminal(null);
      setIsPosTerminalDialogOpen(false);
  };

  // --- Tax Handlers ---
  const handleTaxInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingTax) return;
      const { name, value } = e.target;
      const isNumberField = name === 'rate';
      setEditingTax({ ...editingTax, [name]: isNumberField ? parseFloat(value) || 0 : value });
  };
  const handleAddNewTax = () => {
      setEditingTax({ id: Date.now(), name: '', rate: 0 });
      setIsTaxDialogOpen(true);
  };
  const handleEditTax = (tax: Tax) => {
      setEditingTax({ ...tax });
      setIsTaxDialogOpen(true);
  };
  const handleSaveTax = () => {
      if (!editingTax || !settings) return;
      let updatedTaxes;
      const existing = settings.taxes.find(t => t.id === editingTax.id);
      if (existing) {
          updatedTaxes = settings.taxes.map(t => (t.id === editingTax.id ? editingTax : t));
      } else {
          updatedTaxes = [...settings.taxes, editingTax];
      }
      setSettings(prev => prev ? { ...prev, taxes: updatedTaxes } : null);
      setEditingTax(null);
      setIsTaxDialogOpen(false);
  };

  // --- Product Family Handlers ---
  const handleFamilyInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editingFamily) return;
      setEditingFamily({ ...editingFamily, name: e.target.value });
  };
  const handleAddNewFamily = () => {
      setEditingFamily({ id: Date.now(), name: '' });
      setIsFamilyDialogOpen(true);
  };
  const handleEditFamily = (family: ProductFamily) => {
      setEditingFamily({ ...family });
      setIsFamilyDialogOpen(true);
  };
  const handleSaveFamily = () => {
      if (!editingFamily || !settings) return;
      let updatedFamilies;
      const existing = settings.productFamilies.find(f => f.id === editingFamily.id);
      if (existing) {
          updatedFamilies = settings.productFamilies.map(f => (f.id === editingFamily.id ? editingFamily : f));
      } else {
          updatedFamilies = [...settings.productFamilies, editingFamily];
      }
      setSettings(prev => prev ? { ...prev, productFamilies: updatedFamilies } : null);
      setEditingFamily(null);
      setIsFamilyDialogOpen(false);
  };

    // --- Driver Handlers ---
    const handleDriverInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!editingDriver) return;
        const { name, value } = e.target;
        setEditingDriver({ ...editingDriver, [name]: value });
    };
    const handleAddNewDriver = () => {
        setEditingDriver({ id: Date.now(), name: '', license: '' });
        setIsDriverDialogOpen(true);
    };
    const handleEditDriver = (driver: Driver) => {
        setEditingDriver({ ...driver });
        setIsDriverDialogOpen(true);
    };
    const handleSaveDriver = () => {
        if (!editingDriver || !settings) return;
        let updatedDrivers;
        const existing = settings.drivers.find(d => d.id === editingDriver.id);
        if (existing) {
            updatedDrivers = settings.drivers.map(d => (d.id === editingDriver.id ? editingDriver : d));
        } else {
            updatedDrivers = [...settings.drivers, editingDriver];
        }
        setSettings(prev => prev ? { ...prev, drivers: updatedDrivers } : null);
        setEditingDriver(null);
        setIsDriverDialogOpen(false);
    };

  if (!settings) {
    return <div>Cargando...</div>
  }

  const availableSeriesForTerminal = editingPosTerminal && settings ? settings.documentSeries.filter(s => s.branch === editingPosTerminal.branch && s.documentType === 'Factura') : [];


  return (
    <div className="space-y-6">
      
      {/* Tarjeta para los Datos de la Empresa */}
      <Card>
        <CardHeader>
          <CardTitle>Datos de la Empresa (Grupo)</CardTitle>
          <CardDescription>Información general que aparecerá en tus documentos oficiales.</CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre de la Empresa</Label>
                <Input id="name" name="name" value={settings.companyInfo.name} onChange={handleCompanyInfoChange} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nit">NIT</Label>
                <Input id="nit" name="nit" value={settings.companyInfo.nit} onChange={handleCompanyInfoChange} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Dirección Fiscal</Label>
                <Input id="address" name="address" value={settings.companyInfo.address} onChange={handleCompanyInfoChange} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" name="phone" value={settings.companyInfo.phone} onChange={handleCompanyInfoChange} />
              </div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50" onClick={() => companyLogoInputRef.current?.click()}>
            <Input ref={companyLogoInputRef} type="file" accept="image/*" className="hidden" onChange={handleCompanyLogoChange} />
            {settings.companyInfo.logoUrl ? (
                <Image src={settings.companyInfo.logoUrl} alt="Logo de la Empresa" width={128} height={128} className="object-contain rounded-lg h-32 w-32" />
            ) : (
                <div className="flex flex-col items-center justify-center text-muted-foreground text-center">
                    <UploadCloud className="w-12 h-12" />
                    <span className="mt-2 text-sm">Subir Logotipo</span>
                </div>
            )}
             <Button variant="outline" size="sm" type="button">Seleccionar Archivo</Button>
          </div>
        </CardContent>
         <CardFooter className="border-t px-6 py-4">
            <Button onClick={handleSaveAllSettings}>Guardar Cambios</Button>
         </CardFooter>
      </Card>
      
       <Card>
          <CardHeader>
              <CardTitle>Funcionalidades Adicionales</CardTitle>
              <CardDescription>Activa o desactiva módulos y características especiales.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label className="flex items-center gap-2"><Sparkles className="h-4 w-4" />Asistente de IA en Dashboard</Label>
                <div className="flex items-center space-x-3 mt-2">
                    <Switch 
                        id="ai-assistant-toggle" 
                        checked={settings.showDashboardAssistant} 
                        onCheckedChange={(checked) => handleSettingsChange('showDashboardAssistant', checked)}
                    />
                    <Label htmlFor="ai-assistant-toggle" className="font-normal flex flex-col">
                        <span>{settings.showDashboardAssistant ? 'Asistente Habilitado' : 'Asistente Deshabilitado'}</span>
                        <span className="text-xs text-muted-foreground">
                            Muestra u oculta el asistente de IA en el panel principal.
                        </span>
                    </Label>
                </div>
            </div>
          </CardContent>
           <CardFooter className="border-t px-6 py-4">
            <Button onClick={handleSaveAllSettings}>Guardar Cambios</Button>
         </CardFooter>
      </Card>

       <Card>
          <CardHeader>
              <CardTitle>Flujo de Trabajo de Caja</CardTitle>
              <CardDescription>Define cómo se debe gestionar la caja y los cobros en los terminales.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label>Apertura y Cierre de Caja</Label>
              <RadioGroup 
                  value={settings.cashRegisterWorkflow}
                  onValueChange={(value) => handleSettingsChange('cashRegisterWorkflow', value)}
                  className="mt-2"
              >
                  <div className="flex items-center space-x-2">
                      <RadioGroupItem value="flexible" id="flexible" />
                      <Label htmlFor="flexible" className="font-normal">
                        <p>Flexible (Flujo Continuo)</p>
                        <p className="text-xs text-muted-foreground">Permite registrar pagos y movimientos en cualquier momento sin un ciclo de apertura/cierre.</p>
                      </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                      <RadioGroupItem value="strict" id="strict" />
                      <Label htmlFor="strict" className="font-normal">
                        <p>Estricto (Requiere Apertura/Cierre)</p>
                        <p className="text-xs text-muted-foreground">Obliga a abrir la caja con un fondo inicial antes de registrar movimientos y a realizar un cierre al final del día.</p>
                      </Label>
                  </div>
              </RadioGroup>
            </div>
          </CardContent>
           <CardFooter className="border-t px-6 py-4">
            <Button onClick={handleSaveAllSettings}>Guardar Cambios</Button>
         </CardFooter>
      </Card>

      <Card>
          <CardHeader>
              <CardTitle>Configuración del Punto de Venta (TPV)</CardTitle>
              <CardDescription>Define el comportamiento de las ventas aparcadas y la gestión de tarifas por producto.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-4">
              <div className="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-800/40 rounded-xl flex items-start gap-3">
                <Store className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
                  <span className="font-semibold block text-sm mb-0.5">Aislamiento de Ventas Aparcadas por Sucursal</span>
                  Las ventas aparcadas se guardan y filtran estrictamente por sucursal física. Los vendedores de Casa Matriz únicamente visualizan y gestionan los carritos aparcados de Casa Matriz, garantizando la independencia de cada punto de venta.
                </div>
              </div>

              <div>
                <Label className="text-sm font-semibold">Política para Retomar Ventas Aparcadas</Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-2">
                  Define qué usuarios tienen autorización para reactivar un carrito aparcado en el mostrador:
                </p>
                <RadioGroup 
                    value={settings.posSettings.parkedSalesResumePolicy || 'all_sellers'}
                    onValueChange={(value) => handleSettingsChange('posSettings', {
                      ...settings.posSettings, 
                      parkedSalesResumePolicy: value as 'all_sellers' | 'only_author',
                      parkedSalesMode: value === 'only_author' ? 'individual' : 'shared',
                    })}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                    <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card hover:bg-muted/30 cursor-pointer">
                        <RadioGroupItem value="all_sellers" id="policy-all-sellers" className="mt-1" />
                        <Label htmlFor="policy-all-sellers" className="cursor-pointer">
                            <span className="font-semibold text-sm block">Todos los Vendedores (Colaborativo)</span>
                            <span className="text-xs text-muted-foreground font-normal leading-relaxed block mt-0.5">
                              Cualquier vendedor de la sucursal puede retomar y cobrar una venta aparcada por otro compañero.
                            </span>
                        </Label>
                    </div>
                    <div className="flex items-start space-x-3 p-3 rounded-lg border bg-card hover:bg-muted/30 cursor-pointer">
                        <RadioGroupItem value="only_author" id="policy-only-author" className="mt-1" />
                        <Label htmlFor="policy-only-author" className="cursor-pointer">
                            <span className="font-semibold text-sm block">Solo el Vendedor que Aparcó (Restringido)</span>
                            <span className="text-xs text-muted-foreground font-normal leading-relaxed block mt-0.5">
                              Únicamente el vendedor que aparcó el carrito (o un Administrador/Gerente) tiene permiso para retomarlo.
                            </span>
                        </Label>
                    </div>
                </RadioGroup>
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Label htmlFor="individual-tier-toggle" className="font-semibold text-sm cursor-pointer flex items-center gap-1.5">
                      <Tag className="h-4 w-4 text-primary" />
                      Permitir cambio de tarifa por producto individual
                    </Label>
                    {!isAdmin && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-500/10 dark:text-amber-300 dark:bg-amber-500/20 px-2 py-0.5 rounded-full">
                        <Lock className="h-2.5 w-2.5" /> Solo Administrador
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Habilita en el TPV un selector en cada línea de producto (al lado del precio unitario) para cambiar la tarifa (Normal, Mayorista, Especial) solo a ese producto individual, sin alterar la tarifa global del carrito.
                  </p>
                  {!isAdmin && (
                    <p className="text-[11px] text-muted-foreground italic">
                      Debes tener rol de Administrador para modificar este parámetro.
                    </p>
                  )}
                </div>
                <Switch 
                  id="individual-tier-toggle"
                  checked={Boolean(settings.posSettings.allowIndividualItemPriceTierChange ?? true)}
                  disabled={!isAdmin}
                  onCheckedChange={(checked) => handleSettingsChange('posSettings', {
                    ...settings.posSettings, 
                    allowIndividualItemPriceTierChange: checked
                  })}
                />
              </div>
            </div>

            {/* Modalidad de Finalización de Venta (Definida por el Administrador) */}
            <div className="border-t pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-semibold flex items-center gap-2">
                    <Banknote className="h-4 w-4 text-primary" />
                    Modalidad de Finalización de Venta (Checkout)
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Define cómo el vendedor/cajero procesará y concluirá las ventas desde el carrito del TPV.
                  </p>
                </div>
                {!isAdmin && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-500/10 dark:text-amber-300 dark:bg-amber-500/20 px-2 py-0.5 rounded-full">
                    <Lock className="h-2.5 w-2.5" /> Solo Administrador
                  </span>
                )}
              </div>

              <RadioGroup
                value={settings.posSettings.checkoutWorkflow || 'ask'}
                disabled={!isAdmin}
                onValueChange={(val) =>
                  handleSettingsChange('posSettings', {
                    ...settings.posSettings,
                    checkoutWorkflow: val as 'ask' | 'direct_cash' | 'direct_pending',
                  })
                }
                className="grid gap-2.5 pt-1"
              >
                <div className="flex items-start space-x-3 p-2.5 rounded-lg border hover:bg-muted/30 transition-colors">
                  <RadioGroupItem value="ask" id="workflow-ask" className="mt-1" />
                  <Label htmlFor="workflow-ask" className="font-normal cursor-pointer space-y-0.5">
                    <p className="font-semibold text-sm">Preguntar al cajero (Modal de opciones)</p>
                    <p className="text-xs text-muted-foreground">
                      Al pulsar "Guardar Venta", se abre la ventana para que el cajero elija entre cobrar en efectivo o generar factura pendiente.
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-3 p-2.5 rounded-lg border hover:bg-muted/30 transition-colors">
                  <RadioGroupItem value="direct_cash" id="workflow-cash" className="mt-1" />
                  <Label htmlFor="workflow-cash" className="font-normal cursor-pointer space-y-0.5">
                    <p className="font-semibold text-sm">Cobro Directo en Terminal (Efectivo Inmediato)</p>
                    <p className="text-xs text-muted-foreground">
                      El botón principal cobra de inmediato la venta en efectivo, descuenta inventario e imprime el ticket sin mostrar modal intermedio.
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-3 p-2.5 rounded-lg border hover:bg-muted/30 transition-colors">
                  <RadioGroupItem value="direct_pending" id="workflow-pending" className="mt-1" />
                  <Label htmlFor="workflow-pending" className="font-normal cursor-pointer space-y-0.5">
                    <p className="font-semibold text-sm">Generar Factura Pendiente Directa (Caja Central)</p>
                    <p className="text-xs text-muted-foreground">
                      Ideal para mostrador con caja separada. El botón envía directamente la factura a caja central para cobro posterior.
                    </p>
                  </Label>
                </div>
              </RadioGroup>

              {/* Toggles de opciones permitidas en el modal */}
              <div className="pt-2 space-y-3">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Opciones de cobro habilitadas en mostrador
                </Label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
                    <div className="space-y-0.5 pr-2">
                      <Label htmlFor="toggle-terminal-cash" className="text-xs font-medium cursor-pointer">
                        Habilitar Cobro en Terminal (Efectivo)
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Permite cobrar y dar ingreso en caja desde el TPV.
                      </p>
                    </div>
                    <Switch
                      id="toggle-terminal-cash"
                      checked={Boolean(settings.posSettings.allowTerminalCharging ?? true)}
                      disabled={!isAdmin}
                      onCheckedChange={(checked) =>
                        handleSettingsChange('posSettings', {
                          ...settings.posSettings,
                          allowTerminalCharging: checked,
                        })
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
                    <div className="space-y-0.5 pr-2">
                      <Label htmlFor="toggle-pending-invoices" className="text-xs font-medium cursor-pointer">
                        Habilitar Facturas Pendientes
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Permite emitir facturas para cobro diferido en ventanilla.
                      </p>
                    </div>
                    <Switch
                      id="toggle-pending-invoices"
                      checked={Boolean(settings.posSettings.allowPendingInvoices ?? true)}
                      disabled={!isAdmin}
                      onCheckedChange={(checked) =>
                        handleSettingsChange('posSettings', {
                          ...settings.posSettings,
                          allowPendingInvoices: checked,
                        })
                      }
                    />
                  </div>

                  {/* Emisión de Recibo de Caja y Comprobante de Cobro */}
                  <div className="flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
                    <div className="space-y-0.5 pr-2">
                      <Label htmlFor="toggle-print-receipt" className="text-xs font-medium cursor-pointer">
                        Imprimir Recibo de Caja al Registrar Cobro
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Emite e imprime automáticamente el comprobante de caja con saldo anterior, abono y saldo restante al cobrar en ventanilla.
                      </p>
                    </div>
                    <Switch
                      id="toggle-print-receipt"
                      checked={Boolean(settings.posSettings.printReceiptOnPayment ?? true)}
                      disabled={!isAdmin}
                      onCheckedChange={(checked) =>
                        handleSettingsChange('posSettings', {
                          ...settings.posSettings,
                          printReceiptOnPayment: checked,
                        })
                      }
                    />
                  </div>

                  <div className="p-3 rounded-lg border bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold">
                        Formato de Impresión del Recibo de Cobro (Caja Central)
                      </Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs text-primary px-2 gap-1 font-medium hover:bg-primary/10"
                        onClick={() => setIsPreviewReceiptSampleOpen(true)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Ver Muestra
                      </Button>
                    </div>
                    <Select
                      value={settings.posSettings.receiptPrinterFormat || 'ticket_80mm'}
                      disabled={!isAdmin}
                      onValueChange={(val: 'ticket_80mm' | 'standard_pdf') =>
                        handleSettingsChange('posSettings', {
                          ...settings.posSettings,
                          receiptPrinterFormat: val,
                        })
                      }
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ticket_80mm">Ticket Térmico (80mm - Rollo POS Continuo)</SelectItem>
                        <SelectItem value="standard_pdf">Comprobante Estándar (Carta / A4 con Firmas)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      {settings.posSettings.receiptPrinterFormat === 'standard_pdf'
                        ? 'Formato formal tamaño Carta/A4 con membrete, tabla detallada y líneas de firma para archivo contable.'
                        : 'Ticket compacto de 80mm optimizado para impresoras térmicas de punto de venta (rollo continuo POS).'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
           <CardFooter className="border-t px-6 py-4">
            <Button onClick={handleSaveAllSettings}>Guardar Cambios</Button>
         </CardFooter>
      </Card>

      {/* Tarjeta de Control de Stock, Traslados y Ventas sin Inventario */}
      <Card>
          <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Boxes className="h-5 w-5 text-primary" />
                    Control de Stock, Traslados y Ventas sin Inventario
                  </CardTitle>
                  <CardDescription>
                    Establece las reglas comerciales cuando un producto no tiene existencias suficientes en mostrador o en la empresa.
                  </CardDescription>
                </div>
                {!isAdmin && (
                  <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200">
                    <Lock className="h-3.5 w-3.5" />
                    Solo lectura (Requiere rol Administrador)
                  </div>
                )}
              </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Sección 1: Reglas cuando NO hay stock suficiente ni siquiera en todas las tiendas */}
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-bold text-foreground">
                  1. Reglas para Productos sin Stock Global (Agotados en Todas las Tiendas)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Define qué acciones se permiten y qué rol debe autorizar cuando el inventario del sistema es insuficiente en toda la empresa.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {/* Permitir Venta en Negativo / Sin Stock */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="toggle-negative-stock" className="text-xs font-semibold cursor-pointer">
                      Permitir Vender sin Stock (Sobreventa)
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Habilita conceder la venta en negativo si el cliente necesita el producto con urgencia.
                    </p>
                  </div>
                  <Switch
                    id="toggle-negative-stock"
                    checked={Boolean(settings.stockSettings?.allowNegativeStock ?? true)}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        allowNegativeStock: checked,
                      })
                    }
                  />
                </div>

                {/* Rol Autorizado para Conceder Venta sin Stock */}
                <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Quién puede Conceder Vender sin Stock
                  </Label>
                  <Select
                    value={settings.stockSettings?.negativeStockAuthorizationRole || 'manager_and_admin'}
                    disabled={!isAdmin || !settings.stockSettings?.allowNegativeStock}
                    onValueChange={(val: 'admin_only' | 'manager_and_admin' | 'nobody') =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        negativeStockAuthorizationRole: val,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manager_and_admin">Encargado de Tienda y Administrador</SelectItem>
                      <SelectItem value="admin_only">Solo Administrador General</SelectItem>
                      <SelectItem value="nobody">Prohibido a todos (Bloqueo Estricto)</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Los vendedores normales no pueden sobrepasar el inventario sin esta autorización.
                  </p>
                </div>

                {/* Actualizar Inventario Real si se confirma en bodega */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="toggle-quick-stock" className="text-xs font-semibold cursor-pointer">
                      Actualizar Inventario Real desde TPV
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Si el vendedor confirma existencia física en bodega, el Encargado/Admin puede ajustar el stock real al instante.
                    </p>
                  </div>
                  <Switch
                    id="toggle-quick-stock"
                    checked={Boolean(settings.stockSettings?.allowQuickStockAdjustmentFromPos ?? true)}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        allowQuickStockAdjustmentFromPos: checked,
                      })
                    }
                  />
                </div>

                {/* Pedir a Proveedor / Requisición / Orden de Compra */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="toggle-po-pos" className="text-xs font-semibold cursor-pointer">
                      Generar Pedido / Requisición a Proveedor
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Permite emitir Orden de Compra o requisición al proveedor habitual ante faltantes en mostrador.
                    </p>
                  </div>
                  <Switch
                    id="toggle-po-pos"
                    checked={Boolean(settings.stockSettings?.allowPurchaseOrderFromPos ?? true)}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        allowPurchaseOrderFromPos: checked,
                      })
                    }
                  />
                </div>

                {/* Requerir PIN de Supervisor */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="toggle-supervisor-pin" className="text-xs font-semibold cursor-pointer">
                      Requerir PIN de Supervisor en TPV
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Solicita clave al autorizar ventas sin stock o ajustes rápidos de inventario.
                    </p>
                  </div>
                  <Switch
                    id="toggle-supervisor-pin"
                    checked={Boolean(settings.stockSettings?.requireSupervisorPinForOverride ?? true)}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        requireSupervisorPinForOverride: checked,
                      })
                    }
                  />
                </div>

                {/* PIN de Supervisor */}
                <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                  <Label htmlFor="supervisor-pin" className="text-xs font-semibold">
                    PIN de Encargado / Supervisor
                  </Label>
                  <Input
                    id="supervisor-pin"
                    type="password"
                    maxLength={8}
                    value={settings.stockSettings?.supervisorPin || '1234'}
                    disabled={!isAdmin || !settings.stockSettings?.requireSupervisorPinForOverride}
                    onChange={(e) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        supervisorPin: e.target.value,
                      })
                    }
                    className="h-8 text-xs font-mono"
                    placeholder="1234"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    PIN que ingresa el encargado en mostrador para autorizar sobreventa o ajuste.
                  </p>
                </div>
              </div>
            </div>

            {/* Sección 2: Coordinación de Traslados cuando OTRAS tiendas tienen stock */}
            <div className="space-y-4 pt-3 border-t">
              <div>
                <Label className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Truck className="h-4 w-4 text-primary" />
                  2. Coordinación de Traslados entre Tiendas (Cuando Otras Tiendas Tienen Stock)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Controla cómo se coordina el movimiento de mercancías si la tienda actual está sin stock pero otra sucursal sí dispone de existencias.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/20">
                  <div className="space-y-0.5 pr-2">
                    <Label htmlFor="toggle-transfers" className="text-xs font-semibold cursor-pointer">
                      Permitir Coordinar Traslados desde el TPV
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Si otra tienda tiene existencias, el cajero puede comprometerlas y generar el traslado.
                    </p>
                  </div>
                  <Switch
                    id="toggle-transfers"
                    checked={Boolean(settings.stockSettings?.allowInterBranchTransfersFromPos ?? true)}
                    disabled={!isAdmin}
                    onCheckedChange={(checked) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        allowInterBranchTransfersFromPos: checked,
                      })
                    }
                  />
                </div>

                <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Modalidad de Coordinación de Traslados
                  </Label>
                  <Select
                    value={settings.stockSettings?.interBranchTransferMode || 'auto_reserve_transfer'}
                    disabled={!isAdmin || !settings.stockSettings?.allowInterBranchTransfersFromPos}
                    onValueChange={(val: 'auto_reserve_transfer' | 'cross_docking_delivery' | 'manual_approval') =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        interBranchTransferMode: val,
                      })
                    }
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto_reserve_transfer">Reserva y Emisión de Vale de Traslado</SelectItem>
                      <SelectItem value="cross_docking_delivery">Despacho Cruzado a Domicilio (Cross-Docking)</SelectItem>
                      <SelectItem value="manual_approval">Solicitud con Aprobación de la Tienda Emisora</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    Determina si se descuenta de origen con vale de traslado o viaja en ruta logística directa al cliente.
                  </p>
                </div>

                <div className="p-3 rounded-lg border bg-muted/20 space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Días Estimados de Traslado entre Sucursales
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    max="30"
                    className="h-8 text-xs font-medium"
                    placeholder="1"
                    disabled={!isAdmin || !settings.stockSettings?.allowInterBranchTransfersFromPos}
                    value={settings.stockSettings?.defaultTransferLeadTimeDays ?? 1}
                    onChange={(e) =>
                      handleSettingsChange('stockSettings', {
                        ...settings.stockSettings!,
                        defaultTransferLeadTimeDays: Math.max(0, parseInt(e.target.value) || 0),
                      })
                    }
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Tiempo promedio en días hábiles para prometer la entrega o retiro en tienda tras solicitar el traslado.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
          <CardFooter className="border-t px-6 py-4">
            <Button onClick={handleSaveAllSettings} disabled={!isAdmin}>Guardar Reglas de Stock</Button>
          </CardFooter>
      </Card>

      {/* Tarjeta de Políticas de Crédito, Fiado y Protección de Liquidez */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-emerald-600" />
                Políticas de Crédito, Fiado y Protección de Liquidez
              </CardTitle>
              <CardDescription>
                Reglas comerciales para conceder crédito, límites necesarios, plazos máximos y protección de solvencia de la sucursal.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Política ante Límite o Plazo Vencido */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-destructive" />
                Acción al Alcanzar Límite o Vencer Plazo (el que llegue primero)
              </Label>
              <Select
                value={settings.creditSettings?.policyOnLimitOrOverdue || 'allow_cash_only'}
                disabled={!isAdmin}
                onValueChange={(val: 'allow_cash_only' | 'block_all_sales') =>
                  handleSettingsChange('creditSettings', {
                    ...settings.creditSettings!,
                    policyOnLimitOrOverdue: val,
                  })
                }
              >
                <SelectTrigger className="h-9 text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="allow_cash_only">
                    Permitir seguir vendiendo pero ÚNICAMENTE DE CONTADO (Recomendado)
                  </SelectItem>
                  <SelectItem value="block_all_sales">
                    Prohibir todas las ventas (Bloqueo comercial total al cliente)
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {settings.creditSettings?.policyOnLimitOrOverdue === 'block_all_sales'
                  ? 'No se permite emitir ninguna venta (ni de contado ni a crédito) hasta que el cliente abone a su cuenta.'
                  : 'Se bloquea el crédito ("fiado"), pero el cliente puede seguir comprando en mostrador si paga de contado (Efectivo, Tarjeta o Transferencia).'}
              </p>
            </div>

            {/* Protección de Liquidez de la Sucursal */}
            <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="toggle-liquidity-protect" className="text-sm font-semibold flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-emerald-600" />
                    Protección de Solvencia de la Sucursal
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Suspende nuevos créditos si la caja de la tienda no tiene liquidez suficiente respecto a su cartera.
                  </p>
                </div>
                <Switch
                  id="toggle-liquidity-protect"
                  checked={Boolean(settings.creditSettings?.branchLiquidityProtectionEnabled ?? true)}
                  disabled={!isAdmin}
                  onCheckedChange={(checked) =>
                    handleSettingsChange('creditSettings', {
                      ...settings.creditSettings!,
                      branchLiquidityProtectionEnabled: checked,
                    })
                  }
                />
              </div>

              <div className="pt-2 border-t flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <Label className="text-xs font-medium">Ratio Mínimo de Solvencia en Caja</Label>
                  <p className="text-[11px] text-muted-foreground">Fondo mínimo en caja respecto al total de cuentas por cobrar.</p>
                </div>
                <Select
                  value={String(settings.creditSettings?.branchMinLiquidityRatio ?? 0.15)}
                  disabled={!isAdmin || !settings.creditSettings?.branchLiquidityProtectionEnabled}
                  onValueChange={(val) =>
                    handleSettingsChange('creditSettings', {
                      ...settings.creditSettings!,
                      branchMinLiquidityRatio: parseFloat(val) || 0.15,
                    })
                  }
                >
                  <SelectTrigger className="w-[120px] h-8 text-xs font-mono">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.10">10%</SelectItem>
                    <SelectItem value="0.15">15% (Normal)</SelectItem>
                    <SelectItem value="0.25">25% (Conservador)</SelectItem>
                    <SelectItem value="0.40">40% (Estricto)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5 p-3 rounded-lg border bg-card">
              <Label className="text-xs font-semibold">Plazo Estándar de Crédito</Label>
              <Input
                type="number"
                min="1"
                max="90"
                value={settings.creditSettings?.defaultPaymentTermDays ?? 30}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleSettingsChange('creditSettings', {
                    ...settings.creditSettings!,
                    defaultPaymentTermDays: Math.max(1, parseInt(e.target.value) || 30),
                  })
                }
                className="h-8 text-xs font-mono"
              />
              <p className="text-[11px] text-muted-foreground">Días máximos para cancelar facturas otorgadas al crédito.</p>
            </div>

            <div className="space-y-1.5 p-3 rounded-lg border bg-card">
              <Label className="text-xs font-semibold">Tolerancia de Mora (Días de Gracia)</Label>
              <Input
                type="number"
                min="0"
                max="15"
                value={settings.creditSettings?.maxOverdueToleranceDays ?? 0}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleSettingsChange('creditSettings', {
                    ...settings.creditSettings!,
                    maxOverdueToleranceDays: Math.max(0, parseInt(e.target.value) || 0),
                  })
                }
                className="h-8 text-xs font-mono"
              />
              <p className="text-[11px] text-muted-foreground">0 = Bloqueo inmediato al día siguiente del vencimiento.</p>
            </div>

            <div className="space-y-1.5 p-3 rounded-lg border bg-card">
              <Label className="text-xs font-semibold">Puntaje Mínimo de Scoring (Buró)</Label>
              <Input
                type="number"
                min="40"
                max="95"
                value={settings.creditSettings?.minScoreForCredit ?? 70}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleSettingsChange('creditSettings', {
                    ...settings.creditSettings!,
                    minScoreForCredit: Math.max(40, parseInt(e.target.value) || 70),
                  })
                }
                className="h-8 text-xs font-mono"
              />
              <p className="text-[11px] text-muted-foreground">Puntos mínimos sobre 100 para aprobar línea de crédito.</p>
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 flex justify-between items-center bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Roles autorizados para conceder o modificar crédito: <strong>Admin</strong>, <strong>Gerente General</strong> y <strong>Gerente de Ventas</strong>.
          </div>
          <Button onClick={handleSaveAllSettings} disabled={!isAdmin}>
            Guardar Políticas de Crédito
          </Button>
        </CardFooter>
      </Card>

      {/* Tarjeta de Reglas Comerciales para Apartados vs Encargos */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-amber-600" />
                Reglas Comerciales de Apartados vs. Encargos
              </CardTitle>
              <CardDescription>
                Diferenciación estricta de políticas para apartados (con stock físico en tienda) y encargos (bajo pedido a proveedor o sin stock).
              </CardDescription>
            </div>
            {!isAdmin && (
              <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200">
                <Lock className="h-3.5 w-3.5" />
                Solo lectura (Requiere rol Administrador)
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Bloque 1: APARTADOS (CON STOCK FÍSICO) */}
          <div className="p-4 rounded-xl border bg-amber-500/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="h-4 w-4 text-amber-600" />
                <span className="font-bold text-sm text-foreground">Reglas para APARTADOS (Con Stock Disponible)</span>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-amber-400 text-amber-700 bg-amber-100/50 dark:text-amber-300 dark:bg-amber-950/30">
                Reserva física en bodega
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Aplica cuando el artículo tiene existencias físicas. El inventario se congela y reserva exclusivamente para este cliente.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Anticipo Mínimo Obligatorio (%)</Label>
                <Input 
                  type="number"
                  min="0"
                  max="100"
                  value={settings?.reservationSettings?.apartadoMinAdvancePercentage ?? 20}
                  onChange={(e) => handleReservationSettingsChange('apartadoMinAdvancePercentage', parseFloat(e.target.value) || 0)}
                  disabled={!isAdmin}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground">Porcentaje mínimo requerido para congelar y apartar el producto en tienda.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Plazo Máximo de Vigencia (Días)</Label>
                <Input 
                  type="number"
                  min="1"
                  max="180"
                  value={settings?.reservationSettings?.apartadoMaxHoldDays ?? 30}
                  onChange={(e) => handleReservationSettingsChange('apartadoMaxHoldDays', parseInt(e.target.value) || 30)}
                  disabled={!isAdmin}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground">Días máximos que el cliente tiene para liquidar y retirar el apartado.</p>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg bg-background">
                <div className="space-y-0.5">
                  <Label className="text-xs font-semibold">Liberar Stock al Vencer Plazo</Label>
                  <p className="text-[11px] text-muted-foreground">Devuelve el artículo automáticamente a la venta si el cliente no retira a tiempo.</p>
                </div>
                <Switch 
                  checked={settings?.reservationSettings?.apartadoAutoReleaseExpiredStock ?? true}
                  onCheckedChange={(checked) => handleReservationSettingsChange('apartadoAutoReleaseExpiredStock', checked)}
                  disabled={!isAdmin}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Destino del Anticipo si Caduca</Label>
                <Select 
                  value={settings?.reservationSettings?.apartadoExpiredAdvancePolicy || 'store_voucher'}
                  onValueChange={(value) => handleReservationSettingsChange('apartadoExpiredAdvancePolicy', value)}
                  disabled={!isAdmin}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Seleccionar política..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="store_voucher">Emitir Vale de Tienda (Saldo a favor)</SelectItem>
                    <SelectItem value="penalty_keep">Retener Anticipo (Penalización por almacenamiento)</SelectItem>
                    <SelectItem value="cash_refund">Devolver Anticipo en Efectivo</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">Tratamiento del anticipo depositado si el apartado expira.</p>
              </div>
            </div>
          </div>

          {/* Bloque 2: ENCARGOS (SIN STOCK / SOBRE PEDIDO A PROVEEDOR) */}
          <div className="p-4 rounded-xl border bg-blue-500/5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-blue-600" />
                <span className="font-bold text-sm text-foreground">Reglas para ENCARGOS (Bajo Pedido a Proveedor)</span>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full border border-blue-400 text-blue-700 bg-blue-100/50 dark:text-blue-300 dark:bg-blue-950/30">
                Abastecimiento especial
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Aplica cuando el artículo NO está disponible en sucursal o requiere orden especial al fabricante. No descuenta stock físico local.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Anticipo Mínimo Obligatorio (%)</Label>
                <Input 
                  type="number"
                  min="0"
                  max="100"
                  value={settings?.reservationSettings?.encargoMinAdvancePercentage ?? 50}
                  onChange={(e) => handleReservationSettingsChange('encargoMinAdvancePercentage', parseFloat(e.target.value) || 0)}
                  disabled={!isAdmin}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground">Exigencia mayor de anticipo al cliente para autorizar el pedido al proveedor.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Plazo Estimado de Arribo / Entrega (Días)</Label>
                <Input 
                  type="number"
                  min="1"
                  max="90"
                  value={settings?.reservationSettings?.encargoDefaultLeadDays ?? 7}
                  onChange={(e) => handleReservationSettingsChange('encargoDefaultLeadDays', parseInt(e.target.value) || 7)}
                  disabled={!isAdmin}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground">Tiempo promesa estándar para que el pedido arribe y esté disponible.</p>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg bg-background">
                <div className="space-y-0.5">
                  <Label className="text-xs font-semibold">Generar Requisición a Compras Automática</Label>
                  <p className="text-[11px] text-muted-foreground">Genera requisición u orden de compra pendiente de surtido al registrar el encargo.</p>
                </div>
                <Switch 
                  checked={settings?.reservationSettings?.encargoAutoGeneratePurchaseRequisition ?? true}
                  onCheckedChange={(checked) => handleReservationSettingsChange('encargoAutoGeneratePurchaseRequisition', checked)}
                  disabled={!isAdmin}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Política si el Cliente Cancela el Encargo</Label>
                <Select 
                  value={settings?.reservationSettings?.encargoCancellationPolicy || 'voucher_only'}
                  onValueChange={(value) => handleReservationSettingsChange('encargoCancellationPolicy', value)}
                  disabled={!isAdmin}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue placeholder="Seleccionar política..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="voucher_only">Solo Vale de Descuento (No efectivo)</SelectItem>
                    <SelectItem value="strict_no_refund">Estricta: Sin Reembolso ni Vale (Mercadería pedida a medida)</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">Evita pérdidas si el cliente desiste tras pedir la mercadería al proveedor.</p>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 flex justify-between items-center bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Los apartados y encargos se operan y facturan desde el mostrador TPV y la pestaña de Caja.
          </div>
          <Button onClick={handleSaveAllSettings} disabled={!isAdmin}>
            Guardar Reglas de Apartados y Encargos
          </Button>
        </CardFooter>
      </Card>

      {/* Tarjeta de Políticas de Cambios, Devoluciones y Reembolsos (Vales vs Efectivo) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-indigo-600" />
                Políticas de Cambios, Devoluciones y Reembolsos
              </CardTitle>
              <CardDescription>
                Configura el tratamiento de devoluciones de producto, reingreso al inventario y si los saldos a favor generan Vales de Descuento o Reembolso en Efectivo de Caja.
              </CardDescription>
            </div>
            {!isAdmin && (
              <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200">
                <Lock className="h-3.5 w-3.5" />
                Solo lectura (Requiere rol Administrador)
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Forma de Reembolso / Devolución de Saldo a Favor</Label>
              <Select 
                value={settings?.returnSettings?.refundMethodPolicy || 'choice_at_counter'}
                onValueChange={(value) => handleReturnSettingsChange('refundMethodPolicy', value)}
                disabled={!isAdmin}
              >
                <SelectTrigger className="text-xs font-medium">
                  <SelectValue placeholder="Seleccionar método de reembolso..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="choice_at_counter">Elegible en Mostrador (Cajero decide Vale o Efectivo)</SelectItem>
                  <SelectItem value="voucher_only">Solo Vales de Descuento (No sale dinero de caja)</SelectItem>
                  <SelectItem value="cash_only">Siempre Reembolso en Efectivo (Salida de caja)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Determina si al haber saldo a favor del cliente se emite un Vale de Descuento (VALE-XXX) para futuras compras o si se egresa dinero de la caja.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Plazo Máximo para Devoluciones (Días tras Compra)</Label>
              <Input 
                type="number"
                min="1"
                max="365"
                value={settings?.returnSettings?.maxDaysForReturn ?? 30}
                onChange={(e) => handleReturnSettingsChange('maxDaysForReturn', parseInt(e.target.value) || 30)}
                disabled={!isAdmin}
                className="font-mono"
              />
              <p className="text-[11px] text-muted-foreground">Días calendario permitidos para aceptar cambios o devoluciones.</p>
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg bg-background">
              <div className="space-y-0.5">
                <Label className="text-xs font-semibold">Requerir Supervisor para Devolución en Efectivo</Label>
                <p className="text-[11px] text-muted-foreground">Exige PIN de autorización de supervisor para entregar dinero físico al cliente.</p>
              </div>
              <Switch 
                checked={settings?.returnSettings?.requireSupervisorForCashRefund ?? true}
                onCheckedChange={(checked) => handleReturnSettingsChange('requireSupervisorForCashRefund', checked)}
                disabled={!isAdmin}
              />
            </div>

            <div className="flex items-center justify-between p-3 border rounded-lg bg-background">
              <div className="space-y-0.5">
                <Label className="text-xs font-semibold">Exigir Factura de Compra Original</Label>
                <p className="text-[11px] text-muted-foreground">Requiere vincular la devolución a una factura registrada y pagada previamente.</p>
              </div>
              <Switch 
                checked={settings?.returnSettings?.requireOriginalInvoice ?? true}
                onCheckedChange={(checked) => handleReturnSettingsChange('requireOriginalInvoice', checked)}
                disabled={!isAdmin}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold">Comisión por Reabastecimiento / Deducción (%)</Label>
              <div className="flex items-center gap-2 max-w-xs">
                <Input 
                  type="number"
                  min="0"
                  max="50"
                  value={settings?.returnSettings?.restockFeePercentage ?? 0}
                  onChange={(e) => handleReturnSettingsChange('restockFeePercentage', parseFloat(e.target.value) || 0)}
                  disabled={!isAdmin}
                  className="font-mono"
                />
                <span className="text-xs font-bold text-muted-foreground">%</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Porcentaje deducible del reembolso en concepto de gastos administrativos o depreciación de empaque (0% = reembolso total).
              </p>
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 flex justify-between items-center bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Los cambios y devoluciones se operan en el módulo de <strong>Facturación (/invoicing)</strong> sobre cada factura emitida.
          </div>
          <Button onClick={handleSaveAllSettings} disabled={!isAdmin}>
            Guardar Políticas de Devolución
          </Button>
        </CardFooter>
      </Card>

      {/* Tarjeta de Políticas de Comisiones y Ventas Compartidas (Split Commission) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <HandCoins className="h-5 w-5 text-amber-600" />
                Políticas de Comisiones y Ventas Compartidas (Split Commission)
              </CardTitle>
              <CardDescription>
                Define cómo se atribuyen y dividen las comisiones cuando una venta es iniciada por un vendedor en mostrador y cerrada/cobrada por otro en caja, así como los parámetros laborales de ley en Guatemala.
              </CardDescription>
            </div>
            {!isAdmin && (
              <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-md border border-amber-200">
                <Lock className="h-3.5 w-3.5" />
                Solo lectura (Requiere rol Administrador)
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Bloque 1: Regla de Reparto en Ventas Compartidas */}
          <div className="p-4 rounded-xl border bg-muted/20 space-y-4">
            <div>
              <Label className="text-sm font-bold text-foreground flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-primary" />
                1. Regla de Reparto en Ventas Compartidas (Originador vs. Cerrador)
              </Label>
              <p className="text-xs text-muted-foreground mt-1">
                Aplica cuando un asesor técnico en sala de ventas atiende y prepara la orden/ticket aparcado, y luego un cajero u otro vendedor retoma la venta y efectúa el cobro:
              </p>
            </div>

            <RadioGroup
              value={settings?.commissionSettings?.sharedSaleRule || 'split_70_30'}
              onValueChange={(val) => handleCommissionSettingsChange('sharedSaleRule', val)}
              disabled={!isAdmin}
              className="grid grid-cols-1 md:grid-cols-2 gap-3"
            >
              <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background hover:bg-muted/40 transition-colors">
                <RadioGroupItem value="split_70_30" id="rule_split_70_30" className="mt-1" />
                <Label htmlFor="rule_split_70_30" className="font-normal cursor-pointer space-y-1">
                  <span className="font-semibold text-sm text-foreground flex items-center gap-1.5">
                    Reparto 70% / 30%
                    <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">Recomendado Ferretero</Badge>
                  </span>
                  <p className="text-xs text-muted-foreground">
                    70% de la comisión al Asesor Originador (por labor de venta y atención al cliente) y 30% al Cajero/Cerrador (por cobro y facturación).
                  </p>
                </Label>
              </div>

              <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background hover:bg-muted/40 transition-colors">
                <RadioGroupItem value="originator_100" id="rule_originator_100" className="mt-1" />
                <Label htmlFor="rule_originator_100" className="font-normal cursor-pointer space-y-1">
                  <span className="font-semibold text-sm text-foreground">100% al Asesor Originador</span>
                  <p className="text-xs text-muted-foreground">
                    Toda la comisión se le acredita al vendedor que cotizó y aparcó la venta. El personal de caja opera con salario ordinario fijo sin comisiones.
                  </p>
                </Label>
              </div>

              <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background hover:bg-muted/40 transition-colors">
                <RadioGroupItem value="equal_50_50" id="rule_equal_50_50" className="mt-1" />
                <Label htmlFor="rule_equal_50_50" className="font-normal cursor-pointer space-y-1">
                  <span className="font-semibold text-sm text-foreground">50% / 50% Equitativo</span>
                  <p className="text-xs text-muted-foreground">
                    La comisión se divide equitativamente a partes iguales (mitad para quien armó la cotización y mitad para quien cobró en caja).
                  </p>
                </Label>
              </div>

              <div className="flex items-start space-x-3 p-3 rounded-lg border bg-background hover:bg-muted/40 transition-colors">
                <RadioGroupItem value="closer_100" id="rule_closer_100" className="mt-1" />
                <Label htmlFor="rule_closer_100" className="font-normal cursor-pointer space-y-1">
                  <span className="font-semibold text-sm text-foreground">100% al Cajero / Cerrador</span>
                  <p className="text-xs text-muted-foreground">
                    Toda la comisión se le acredita a quien certifica y cobra el documento en caja (útil cuando el mostrador es solo toma de pedido sin comisión).
                  </p>
                </Label>
              </div>
            </RadioGroup>
          </div>

          {/* Bloque 2: Base de Cálculo y Liquidación */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl border bg-muted/20 space-y-2">
              <Label className="text-xs font-semibold">Base de Cálculo de Comisión</Label>
              <Select
                value={settings?.commissionSettings?.commissionBasis || 'total_sale'}
                onValueChange={(val) => handleCommissionSettingsChange('commissionBasis', val)}
                disabled={!isAdmin}
              >
                <SelectTrigger className="text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="total_sale">Sobre Venta Neta Total (sin IVA)</SelectItem>
                  <SelectItem value="gross_margin">Sobre Margen Bruto de Utilidad</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {settings?.commissionSettings?.commissionBasis === 'gross_margin'
                  ? 'Calcula la comisión sobre la ganancia real (Precio Venta - Costo Unitario), incentivando productos de alto margen.'
                  : 'Calcula el porcentaje directamente sobre el subtotal facturado sin impuestos.'}
              </p>
            </div>

            <div className="p-4 rounded-xl border bg-muted/20 space-y-2">
              <Label className="text-xs font-semibold">Ventas al Crédito ("Fiado")</Label>
              <Select
                value={settings?.commissionSettings?.creditSalesCommissionTiming || 'on_payment'}
                onValueChange={(val) => handleCommissionSettingsChange('creditSalesCommissionTiming', val)}
                disabled={!isAdmin}
              >
                <SelectTrigger className="text-xs font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="on_payment">Comisionar al Cobrar Abonos (Recomendado)</SelectItem>
                  <SelectItem value="on_invoice">Comisionar al Emitir Factura</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                {settings?.commissionSettings?.creditSalesCommissionTiming === 'on_payment'
                  ? 'Protege la liquidez: el vendedor recibe su comisión proporcional conforme el cliente abona su saldo en caja.'
                  : 'La comisión se liquida íntegra al momento de emitir la factura de crédito.'}
              </p>
            </div>

            <div className="p-4 rounded-xl border bg-muted/20 space-y-2">
              <Label className="text-xs font-semibold">% Comisión Estándar de Ventas</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="30"
                  value={settings?.commissionSettings?.defaultCommissionRate ?? 1.5}
                  onChange={(e) => handleCommissionSettingsChange('defaultCommissionRate', parseFloat(e.target.value) || 0)}
                  disabled={!isAdmin}
                  className="font-mono text-sm"
                />
                <span className="text-sm font-bold text-muted-foreground">%</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Porcentaje estándar aplicado a los vendedores si no disponen de una tasa personalizada en su ficha.
              </p>
            </div>
          </div>

          {/* Bloque 3: Parámetros de Prestaciones Laborales de Guatemala */}
          <div className="p-4 rounded-xl border bg-slate-50 dark:bg-slate-900/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-foreground flex items-center gap-2">
                <Banknote className="h-4 w-4 text-emerald-600" />
                Legislación Laboral y Prestaciones de Ley (Guatemala)
              </span>
              <Badge variant="outline" className="text-xs bg-muted">Código de Trabajo & Decretos de Ley</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Parámetros obligatorios vigentes en Guatemala aplicados sobre el Salario Ordinario + Comisiones devengadas:
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Bono Incentivo</span>
                <span className="text-sm font-bold text-foreground">Q250.00</span>
                <span className="text-[10px] text-muted-foreground block">Decreto 78-89</span>
              </div>
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">IGSS Laboral</span>
                <span className="text-sm font-bold text-destructive">4.83%</span>
                <span className="text-[10px] text-muted-foreground block">Retención Empleado</span>
              </div>
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">IGSS Patronal</span>
                <span className="text-sm font-bold text-amber-600">12.67%</span>
                <span className="text-[10px] text-muted-foreground block">IGSS+IRTRA+INTECAP</span>
              </div>
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Bono 14</span>
                <span className="text-sm font-bold text-primary">8.33%</span>
                <span className="text-[10px] text-muted-foreground block">Decreto 42-92</span>
              </div>
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Aguinaldo</span>
                <span className="text-sm font-bold text-primary">8.33%</span>
                <span className="text-[10px] text-muted-foreground block">Decreto 76-78</span>
              </div>
              <div className="p-2.5 rounded-lg border bg-background text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block">Indemnización</span>
                <span className="text-sm font-bold text-indigo-600">9.72%</span>
                <span className="text-[10px] text-muted-foreground block">Art. 82 C.Trabajo</span>
              </div>
            </div>
          </div>
        </CardContent>
        <CardFooter className="border-t px-6 py-4 flex justify-between items-center bg-muted/20">
          <div className="text-xs text-muted-foreground">
            Para asignar salarios base, bonos y comisiones individuales a cada empleado, ingresa a <a href="/settings/users" className="text-primary underline font-medium">Gestión de Usuarios y Vendedores (/settings/users)</a>.
          </div>
          <Button onClick={handleSaveAllSettings} disabled={!isAdmin}>
            Guardar Políticas de Comisiones
          </Button>
        </CardFooter>
      </Card>

       {/* Tarjeta para Gestión de Sucursales */}
       <Card>
        <CardHeader>
          <CardTitle>Gestión de Sucursales / Empresas</CardTitle>
          <CardDescription>Administra las diferentes empresas o sucursales de tu grupo.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            <Button onClick={handleAddNewBranch}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Añadir Sucursal
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Logo</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Dirección</TableHead>
                <TableHead className="text-center">No. Establecimiento SAT</TableHead>
                <TableHead className="text-center">Serie FEL</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.branches.map((branch) => {
                const estNum = branch.establishmentNumber ?? (branch.id === 2 ? 2 : 1);
                const series = branch.invoiceSeries || (branch.id === 2 ? 'FACB' : 'FACA');
                return (
                  <TableRow key={branch.id}>
                    <TableCell>
                      {branch.logoUrl ? (
                        <Image src={branch.logoUrl} alt={`Logo de ${branch.name}`} width={40} height={40} className="rounded-md object-contain bg-muted" />
                      ) : (
                        <div className="h-10 w-10 flex items-center justify-center bg-muted rounded-md text-muted-foreground">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{branch.name}</TableCell>
                    <TableCell>{branch.address}</TableCell>
                    <TableCell className="text-center">
                      <Badge className="bg-blue-600 hover:bg-blue-700 text-white font-mono text-xs">
                        Establecimiento #{estNum}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center font-mono font-semibold text-xs">
                      {series}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button variant="ghost" size="icon" onClick={() => handleEditBranch(branch)}>
                          <Pencil className="h-4 w-4" />
                      </Button>
                      <AlertDialog>
                          <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                              <AlertDialogHeader>
                                  <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                  <AlertDialogDescription>Esta acción no se puede deshacer. Se eliminará la sucursal "{branch.name}".</AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteItem('branches', branch.id, () => ({inUse: false, message: ''}))}>
                                      Eliminar
                                  </AlertDialogAction>
                              </AlertDialogFooter>
                          </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Tarjeta para Facturación Electrónica SAT (Digifact Guatemala) */}
      <Card className="border-emerald-300 dark:border-emerald-800 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-transparent to-transparent">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl flex items-center gap-2 text-emerald-800 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" /> Facturación Electrónica SAT (Digifact Guatemala)
              </CardTitle>
              <CardDescription>
                Certificación oficial DTE/NUC ante la SAT para cada sucursal con su propio número de establecimiento y serie fiscal.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="fel-enabled" className="text-sm font-medium">Habilitar FEL:</Label>
              <Switch 
                id="fel-enabled" 
                checked={digifactConfig.enabled} 
                onCheckedChange={(val) => setDigifactConfig(prev => ({ ...prev, enabled: val }))} 
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6 pt-4">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fel-env">Ambiente Digifact</Label>
              <Select 
                value={digifactConfig.environment} 
                onValueChange={(val: 'test' | 'production') => setDigifactConfig(prev => ({ ...prev, environment: val }))}
              >
                <SelectTrigger id="fel-env">
                  <SelectValue placeholder="Selecciona ambiente" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="test">Pruebas / Sandbox (testnucgt.digifact.com)</SelectItem>
                  <SelectItem value="production">Producción Oficial (nucgt.digifact.com)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fel-nit">NIT Emisor (sin guiones)</Label>
              <Input 
                id="fel-nit" 
                placeholder="54891191" 
                value={digifactConfig.taxId} 
                onChange={(e) => setDigifactConfig(prev => ({ ...prev, taxId: e.target.value }))} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fel-user">Usuario Digifact</Label>
              <Input 
                id="fel-user" 
                placeholder="USER_TEST" 
                value={digifactConfig.username} 
                onChange={(e) => setDigifactConfig(prev => ({ ...prev, username: e.target.value }))} 
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fel-pass">Contraseña API Digifact</Label>
              <Input 
                id="fel-pass" 
                type="password" 
                placeholder="********" 
                value={digifactConfig.password} 
                onChange={(e) => setDigifactConfig(prev => ({ ...prev, password: e.target.value }))} 
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="fel-tradename">Nombre Comercial Fiscal</Label>
              <Input 
                id="fel-tradename" 
                placeholder="FERRETERIA Y DISTRIBUIDORA DIFERACSA, S.A." 
                value={digifactConfig.tradeName} 
                onChange={(e) => setDigifactConfig(prev => ({ ...prev, tradeName: e.target.value }))} 
              />
            </div>
          </div>

          <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/40">
            <div>
              <p className="font-semibold text-sm">Certificar automáticamente al cobrar en Caja</p>
              <p className="text-xs text-muted-foreground">Emite y certifica el DTE ante SAT inmediatamente al procesar el pago de la factura en el módulo de caja.</p>
            </div>
            <Switch 
              checked={digifactConfig.autoCertifyOnPayment} 
              onCheckedChange={(val) => setDigifactConfig(prev => ({ ...prev, autoCertifyOnPayment: val }))} 
            />
          </div>

          <div>
            <h4 className="font-semibold text-sm mb-2">Asignación de Lugar / Número de Establecimiento SAT por Sucursal:</h4>
            <div className="grid md:grid-cols-2 gap-4">
              {settings.branches.map((b) => {
                const estNum = b.establishmentNumber ?? (b.id === 2 ? 2 : 1);
                const series = b.invoiceSeries || (b.id === 2 ? 'FACB' : 'FACA');
                return (
                  <div key={b.id} className="p-3 border rounded-md bg-background flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{b.name}</p>
                      <p className="text-xs text-muted-foreground">{b.address}</p>
                    </div>
                    <div className="text-right">
                      <Badge className="bg-blue-600 text-white font-mono text-xs">
                        Establecimiento SAT #{estNum}
                      </Badge>
                      <p className="text-xs font-mono text-muted-foreground mt-0.5">Serie: {series}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {testDigifactResult && (
            <div className={cn("p-3 rounded text-xs font-mono", testDigifactResult.startsWith('Error') ? "bg-rose-50 text-rose-800 border border-rose-200 dark:bg-rose-950/30 dark:text-rose-300" : "bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300")}>
              {testDigifactResult}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-between border-t py-3 bg-muted/20">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={handleTestDigifactConnection} 
            disabled={isTestingDigifact}
            className="gap-2"
          >
            {isTestingDigifact ? 'Verificando con SAT...' : 'Probar Conexión con Digifact SAT'}
          </Button>
          <Button 
            size="sm" 
            onClick={handleSaveDigifactConfig}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
          >
            Guardar Configuración FEL
          </Button>
        </CardFooter>
      </Card>

      {/* Tarjeta para Gestión de Almacenes */}
      <Card>
        <CardHeader>
          <CardTitle>Gestión de Almacenes</CardTitle>
          <CardDescription>Administra la información y el estado de tus almacenes por sucursal.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            <Button onClick={handleAddNewWarehouse}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Añadir Almacén
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Ubicación</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>Encargado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.warehouses.map((warehouse) => (
                <TableRow key={warehouse.id}>
                  <TableCell className="font-medium">{warehouse.name}</TableCell>
                  <TableCell>{warehouse.location}</TableCell>
                  <TableCell>{warehouse.branch}</TableCell>
                  <TableCell>{warehouse.manager}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEditWarehouse(warehouse)}>
                        <Pencil className="h-4 w-4" />
                    </Button>
                     <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                <AlertDialogDescription>Se eliminará el almacén "{warehouse.name}".</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteItem('warehouses', warehouse.id, () => ({inUse: false, message: ''}))}>
                                    Eliminar
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
       {/* Tarjeta para las Series de Documentos */}
       <Card>
        <CardHeader>
          <CardTitle>Numeración y Series de Documentos</CardTitle>
          <CardDescription>Configura los números de serie para tus facturas, presupuestos, etc., por cada sucursal.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            <Button onClick={handleAddNewSeries}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Añadir Nueva Serie
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tipo de Documento</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>Serie</TableHead>
                <TableHead>Número Actual</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.documentSeries.map((series) => (
                <TableRow key={series.id}>
                  <TableCell className="font-medium">{series.documentType}</TableCell>
                  <TableCell>{series.branch}</TableCell>
                  <TableCell>{series.series}</TableCell>
                  <TableCell>{series.currentNumber}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEditSeries(series)}>
                        <Pencil className="h-4 w-4" />
                    </Button>
                     <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                <AlertDialogDescription>Se eliminará la serie "{series.series}".</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteItem('documentSeries', series.id, () => ({inUse: false, message: ''}))}>
                                    Eliminar
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Columna Izquierda */}
        <div className="space-y-6">
           {/* Tarjeta para Tarifas de Precios */}
          <Card>
            <CardHeader>
              <CardTitle>Tarifas de Precios</CardTitle>
              <CardDescription>Gestiona las diferentes tarifas que asignas a tus clientes.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex justify-end mb-4">
                <Button onClick={handleAddNewTier}>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Añadir Tarifa
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre de la Tarifa</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {settings.priceTiers.map((tier) => (
                    <TableRow key={tier.id}>
                      <TableCell className="font-medium">{tier.name}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => handleEditTier(tier)}>
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                    <AlertDialogDescription>Se eliminará la tarifa "{tier.name}".</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteItem('priceTiers', tier.id, () => ({inUse: false, message: ''}))}>
                                        Eliminar
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Tarjeta para Impuestos */}
          <Card>
            <CardHeader>
              <CardTitle>Tipos de Impuestos</CardTitle>
              <CardDescription>Configura los impuestos aplicables a tus productos.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex justify-end mb-4">
                <Button onClick={handleAddNewTax}>
                  <PlusCircle className="mr-2 h-4 w-4" />
                  Añadir Impuesto
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Tasa (%)</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {settings.taxes.map((tax) => (
                    <TableRow key={tax.id}>
                      <TableCell className="font-medium">{tax.name}</TableCell>
                      <TableCell>{tax.rate}%</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="icon" onClick={() => handleEditTax(tax)}>
                            <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                    <AlertDialogDescription>Se eliminará el impuesto "{tax.name}".</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteItem('taxes', tax.id, () => ({inUse: false, message: ''}))}>
                                        Eliminar
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Columna Derecha */}
        <div className="space-y-6">
            {/* Tarjeta para Métodos de Pago */}
            <Card>
              <CardHeader>
                <CardTitle>Métodos de Pago</CardTitle>
                <CardDescription>Configura los métodos de pago aceptados en tu negocio.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-end mb-4">
                  <Button onClick={handleAddNewMethod}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Añadir Método
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre del Método</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {settings.paymentMethods.map((method) => (
                      <TableRow key={method.id}>
                        <TableCell className="font-medium">{method.name}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEditMethod(method)}>
                              <Pencil className="h-4 w-4" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                    <AlertDialogDescription>Se eliminará el método de pago "{method.name}".</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteItem('paymentMethods', method.id, () => ({inUse: false, message: ''}))}>
                                        Eliminar
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Tarjeta para Familias de Productos */}
            <Card>
              <CardHeader>
                <CardTitle>Familias de Productos</CardTitle>
                <CardDescription>
                  Clasifica tus productos en familias o categorías. Para crear sub-familias, usa el símbolo "&gt;" como separador (ej: Herramientas &gt; Eléctricas).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-end mb-4">
                  <Button onClick={handleAddNewFamily}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Añadir Familia
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nombre</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {settings.productFamilies.map((family) => (
                      <TableRow key={family.id}>
                        <TableCell className="font-medium">{family.name}</TableCell>
                        <TableCell className="text-right space-x-1">
                          <Button variant="ghost" size="icon" onClick={() => handleEditFamily(family)}>
                              <Pencil className="h-4 w-4" />
                          </Button>
                           <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                    <AlertDialogDescription>Se eliminará la familia "{family.name}".</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDeleteItem('productFamilies', family.id, () => ({inUse: false, message: ''}))}>
                                        Eliminar
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
        </div>
      </div>

       {/* Tarjeta para Gestión de Conductores */}
        <Card>
            <CardHeader>
                <CardTitle>Gestión de Conductores</CardTitle>
                <CardDescription>Administra los conductores para las rutas de entrega.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex justify-end mb-4">
                    <Button onClick={handleAddNewDriver}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Añadir Conductor
                    </Button>
                </div>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Nombre</TableHead>
                            <TableHead>No. Licencia</TableHead>
                            <TableHead className="text-right">Acciones</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {settings.drivers.map((driver) => (
                            <TableRow key={driver.id}>
                                <TableCell className="font-medium">{driver.name}</TableCell>
                                <TableCell>{driver.license}</TableCell>
                                <TableCell className="text-right space-x-1">
                                    <Button variant="ghost" size="icon" onClick={() => handleEditDriver(driver)}>
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <AlertDialog>
                                        <AlertDialogTrigger asChild>
                                            <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent>
                                            <AlertDialogHeader>
                                                <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                                <AlertDialogDescription>Se eliminará al conductor "{driver.name}".</AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                <AlertDialogAction onClick={() => handleDeleteItem('drivers', driver.id, () => ({inUse: false, message: ''}))}>
                                                    Eliminar
                                                </AlertDialogAction>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
      
      {/* Tarjeta de Asignación de este Equipo Físico (Puesto de Trabajo Local) */}
      {(() => {
        const assignedTerminal = (settings.posTerminals || []).find(t => t.id.toString() === workstation.terminalId) || null;
        return (
          <Card className={cn(
            "border-2 transition-all shadow-md",
            assignedTerminal 
              ? "border-primary/40 bg-gradient-to-br from-card to-primary/5" 
              : "border-destructive/50 bg-destructive/5"
          )}>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Laptop className="h-5 w-5 text-primary" />
                    Asignación de este Equipo Físico (Puesto de Trabajo)
                    {assignedTerminal ? (
                      <Badge variant="default" className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium">
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Equipo Vinculado
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="text-xs animate-pulse font-medium">
                        <AlertOctagon className="mr-1 h-3 w-3" />
                        Sin Asignación (Bloqueado)
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="mt-1 text-xs">
                    Define qué terminal y qué operación comercial o logística está autorizada para procesar este equipo físico. 
                    Si este dispositivo no tiene una terminal asignada, no podrá realizar ventas ni registros en el sistema.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="font-mono text-xs">
                    ID Dispositivo: {workstation.deviceId}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignedTerminal ? (
                <div className="p-4 rounded-xl border bg-card/80 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <span className="text-[11px] font-medium text-muted-foreground uppercase block">Terminal Asignada</span>
                      <span className="font-bold text-base text-foreground flex items-center gap-1.5 mt-0.5">
                        <Monitor className="h-4 w-4 text-primary shrink-0" />
                        {assignedTerminal.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-muted-foreground uppercase block">Operación Destinada</span>
                      <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-muted border text-foreground">
                        {assignedTerminal.terminalType || 'TPV'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-muted-foreground uppercase block">Sucursal de Operación</span>
                      <span className="font-medium text-sm text-foreground block mt-0.5">{assignedTerminal.branch}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">Serie: {assignedTerminal.invoiceSeries}</span>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-muted-foreground uppercase block">Emisión Comercial</span>
                      <span className={cn(
                        "inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium border",
                        assignedTerminal.canSell !== false 
                          ? "text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300" 
                          : "text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300"
                      )}>
                        {assignedTerminal.canSell !== false ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                        {assignedTerminal.canSell !== false ? 'Autorizada para Ventas' : 'Operativa / Sin Ventas'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t">
                    <div className="text-xs text-muted-foreground">
                      Vinculado: <span className="font-medium text-foreground">{workstation.assignedAt ? format(new Date(workstation.assignedAt), 'dd/MM/yyyy HH:mm') : 'Previamente'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select 
                        value={workstation.terminalId || ''} 
                        onValueChange={(newId) => handleAssignWorkstationTerminal(newId)}
                      >
                        <SelectTrigger className="h-8 text-xs w-48">
                          <SelectValue placeholder="Cambiar terminal..." />
                        </SelectTrigger>
                        <SelectContent>
                          {settings.posTerminals.map(t => (
                            <SelectItem key={t.id} value={t.id.toString()} className="text-xs">
                              {t.name} ({t.terminalType || 'TPV'})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-8 text-xs text-destructive hover:bg-destructive/10"
                        onClick={handleUnbindWorkstation}
                      >
                        Desvincular Equipo
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-destructive/40 bg-destructive/10 space-y-3">
                  <div className="flex items-start gap-3">
                    <AlertOctagon className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-destructive">Este equipo físico no tiene una terminal asignada</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Por seguridad y control de auditoría de sucursales, ningún equipo físico puede realizar registros, emitir ventas ni aparcar transacciones sin estar vinculado a una terminal autorizada.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <Select onValueChange={(newId) => handleAssignWorkstationTerminal(newId)}>
                      <SelectTrigger className="h-9 text-xs sm:w-64 bg-card">
                        <SelectValue placeholder="Seleccione terminal para este equipo..." />
                      </SelectTrigger>
                      <SelectContent>
                        {settings.posTerminals.map(t => (
                          <SelectItem key={t.id} value={t.id.toString()} className="text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span>{t.name}</span>
                              <span className="text-[10px] text-muted-foreground">({t.terminalType || 'TPV'} &bull; {t.branch})</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span className="text-[11px] text-muted-foreground">
                      Elija la terminal para habilitar operaciones en este dispositivo.
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}
      
      {/* Tarjeta para Terminales de Punto de Venta */}
      <Card>
        <CardHeader>
          <CardTitle>Terminales de Punto de Venta</CardTitle>
          <CardDescription>Configura las terminales que se usarán para procesar ventas en el TPV.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-end mb-4">
            <Button onClick={handleAddNewPosTerminal}>
              <PlusCircle className="mr-2 h-4 w-4" />
              Añadir Nueva Terminal
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre de la Terminal</TableHead>
                <TableHead>Tipo / Rol</TableHead>
                <TableHead>Sucursal</TableHead>
                <TableHead>Serie Factura</TableHead>
                <TableHead>Emisión de Ventas</TableHead>
                <TableHead>Asignación Física</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {settings.posTerminals.map((terminal) => (
                <TableRow key={terminal.id}>
                  <TableCell className="font-medium flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span>{terminal.name}</span>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-muted text-foreground border">
                      {terminal.terminalType || 'TPV'}
                    </span>
                  </TableCell>
                  <TableCell>{terminal.branch}</TableCell>
                  <TableCell>
                    <span className="font-mono text-xs font-bold bg-muted/60 px-1.5 py-0.5 rounded border">
                      {terminal.invoiceSeries || 'FACA'}
                    </span>
                  </TableCell>
                  <TableCell>
                    {terminal.canSell !== false ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="h-3 w-3" />
                        Autorizada para Ventas
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/60 px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                        <XCircle className="h-3 w-3 text-slate-500" />
                        Operativa / Sin Ventas
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {workstation.terminalId === terminal.id.toString() ? (
                      <Badge className="bg-primary text-primary-foreground text-[10px] gap-1 shadow-xs">
                        <Laptop className="h-3 w-3" /> Este Equipo
                      </Badge>
                    ) : (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-7 text-[11px] gap-1 hover:border-primary hover:text-primary"
                        onClick={() => handleAssignWorkstationTerminal(terminal.id.toString())}
                        title="Vincular este equipo físico a esta terminal"
                      >
                        <Check className="h-3 w-3" /> Asignar
                      </Button>
                    )}
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEditPosTerminal(terminal)}>
                        <Pencil className="h-4 w-4" />
                    </Button>
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>¿Confirmar eliminación?</AlertDialogTitle>
                                <AlertDialogDescription>Se eliminará la terminal "{terminal.name}".</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDeleteItem('posTerminals', terminal.id, () => ({inUse: false, message: ''}))}>
                                    Eliminar
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {/* --- DIALOGS --- */}

      {/* Dialog for adding/editing branches */}
      <Dialog open={isBranchDialogOpen} onOpenChange={setIsBranchDialogOpen}>
        <DialogContent className="sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>{editingBranch && settings.branches.some(b => b.id === editingBranch.id) ? 'Editar Sucursal' : 'Añadir Nueva Sucursal'}</DialogTitle>
                <DialogDescription>Completa la información de la sucursal y haz clic en guardar.</DialogDescription>
            </DialogHeader>
            {editingBranch && (
                <div className="grid md:grid-cols-3 gap-6 py-4">
                  <div className="md:col-span-2 grid gap-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">Nombre</Label>
                        <Input id="name" name="name" value={editingBranch.name} onChange={handleBranchInputChange} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="address" className="text-right">Dirección</Label>
                        <Input id="address" name="address" value={editingBranch.address} onChange={handleBranchInputChange} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="establishmentNumber" className="text-right font-medium text-blue-700 dark:text-blue-400">No. Establecimiento SAT</Label>
                        <div className="col-span-3">
                            <Input 
                              id="establishmentNumber" 
                              name="establishmentNumber" 
                              type="number"
                              value={editingBranch.establishmentNumber ?? (editingBranch.id === 2 ? 2 : 1)} 
                              onChange={handleBranchInputChange} 
                            />
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Número de establecimiento oficial asignado por SAT (ej. 1 para Casa Matriz, 2 para Sucursal 2).
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="invoiceSeries" className="text-right">Serie FEL (DTE)</Label>
                        <Input 
                          id="invoiceSeries" 
                          name="invoiceSeries" 
                          value={editingBranch.invoiceSeries || (editingBranch.establishmentNumber === 2 || editingBranch.id === 2 ? 'FACB' : 'FACA')} 
                          onChange={handleBranchInputChange} 
                          className="col-span-3" 
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="district" className="text-right">Municipio</Label>
                        <Input 
                          id="district" 
                          name="district" 
                          value={editingBranch.district || 'Tacaná'} 
                          onChange={handleBranchInputChange} 
                          className="col-span-3" 
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="state" className="text-right">Departamento</Label>
                        <Input 
                          id="state" 
                          name="state" 
                          value={editingBranch.state || 'San Marcos'} 
                          onChange={handleBranchInputChange} 
                          className="col-span-3" 
                        />
                    </div>
                  </div>
                   <div className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50" onClick={() => branchLogoInputRef.current?.click()}>
                    <Input ref={branchLogoInputRef} type="file" accept="image/*" className="hidden" onChange={handleBranchLogoChange} />
                    {editingBranch.logoUrl ? (
                        <Image src={editingBranch.logoUrl} alt="Logo de Sucursal" width={96} height={96} className="object-contain rounded-lg h-24 w-24" />
                    ) : (
                        <div className="flex flex-col items-center justify-center text-muted-foreground text-center">
                            <UploadCloud className="w-10 h-10" />
                            <span className="mt-2 text-xs">Subir Logotipo</span>
                        </div>
                    )}
                     <Button variant="outline" size="sm" type="button">Seleccionar Archivo</Button>
                  </div>
                </div>
            )}
            <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setIsBranchDialogOpen(false)}>Cancelar</Button>
                <Button type="button" onClick={handleSaveBranch}>Guardar Cambios</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing warehouses */}
      <Dialog open={isWarehouseDialogOpen} onOpenChange={setIsWarehouseDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{editingWarehouse && settings.warehouses.some(w => w.id === editingWarehouse.id) ? 'Editar Almacén' : 'Añadir Nuevo Almacén'}</DialogTitle>
                <DialogDescription>Completa la información del almacén y haz clic en guardar.</DialogDescription>
            </DialogHeader>
            {editingWarehouse && (
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="name" className="text-right">Nombre</Label>
                      <Input id="name" name="name" value={editingWarehouse.name} onChange={handleWarehouseInputChange} className="col-span-3" />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="location" className="text-right">Ubicación</Label>
                      <Input id="location" name="location" value={editingWarehouse.location} onChange={handleWarehouseInputChange} className="col-span-3" />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="branch" className="text-right">Sucursal</Label>
                      <Select value={editingWarehouse.branch} onValueChange={handleWarehouseSelectChange}>
                          <SelectTrigger id="branch" className="col-span-3"><SelectValue placeholder="Selecciona una sucursal" /></SelectTrigger>
                          <SelectContent>
                              {settings.branches.map((branch) => (<SelectItem key={branch.id} value={branch.name}>{branch.name}</SelectItem>))}
                          </SelectContent>
                      </Select>
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="capacity" className="text-right">Capacidad</Label>
                      <Input id="capacity" name="capacity" value={editingWarehouse.capacity} onChange={handleWarehouseInputChange} className="col-span-3" />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="manager" className="text-right">Encargado</Label>
                      <Input id="manager" name="manager" value={editingWarehouse.manager} onChange={handleWarehouseInputChange} className="col-span-3" />
                  </div>
                </div>
            )}
            <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setIsWarehouseDialogOpen(false)}>Cancelar</Button>
                <Button type="button" onClick={handleSaveWarehouse}>Guardar Cambios</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing document series */}
      <Dialog open={isSeriesDialogOpen} onOpenChange={setIsSeriesDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{editingSeries && settings.documentSeries.some(s => s.id === editingSeries.id) ? 'Editar Serie' : 'Añadir Nueva Serie'}</DialogTitle>
                <DialogDescription>Configura los detalles de la serie de documentos.</DialogDescription>
            </DialogHeader>
            {editingSeries && (
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="documentType" className="text-right">Tipo</Label>
                        <Select value={editingSeries.documentType} onValueChange={(value) => handleSeriesSelectChange('documentType', value)}>
                          <SelectTrigger id="documentType" className="col-span-3"><SelectValue placeholder="Tipo de documento" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Factura">Factura</SelectItem>
                            <SelectItem value="Presupuesto">Presupuesto</SelectItem>
                            <SelectItem value="Nota de Crédito">Nota de Crédito</SelectItem>
                            <SelectItem value="Pedido">Pedido</SelectItem>
                          </SelectContent>
                        </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="branch" className="text-right">Sucursal</Label>
                      <Select value={editingSeries.branch} onValueChange={(value) => handleSeriesSelectChange('branch', value)}>
                        <SelectTrigger id="branch" className="col-span-3"><SelectValue placeholder="Selecciona una sucursal" /></SelectTrigger>
                        <SelectContent>
                          {settings.branches.map((branch) => (<SelectItem key={branch.id} value={branch.name}>{branch.name}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="series" className="text-right">Serie</Label>
                        <Input id="series" name="series" value={editingSeries.series} onChange={handleSeriesInputChange} className="col-span-3" />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="currentNumber" className="text-right">Número Actual</Label>
                        <Input id="currentNumber" name="currentNumber" type="number" value={editingSeries.currentNumber} onChange={handleSeriesInputChange} className="col-span-3" />
                    </div>
                </div>
            )}
            <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setIsSeriesDialogOpen(false)}>Cancelar</Button>
                <Button type="button" onClick={handleSaveSeries}>Guardar Cambios</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      
       {/* Dialog for adding/editing price tiers */}
       <Dialog open={isTierDialogOpen} onOpenChange={setIsTierDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>{editingTier && settings.priceTiers.some(t => t.id === editingTier.id) ? 'Editar Tarifa' : 'Añadir Nueva Tarifa'}</DialogTitle>
              </DialogHeader>
              {editingTier && (
                  <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="name" className="text-right">Nombre</Label>
                          <Input id="name" name="name" value={editingTier.name} onChange={handleTierInputChange} className="col-span-3" />
                      </div>
                  </div>
              )}
              <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setIsTierDialogOpen(false)}>Cancelar</Button>
                  <Button type="button" onClick={handleSaveTier}>Guardar</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing payment methods */}
      <Dialog open={isMethodDialogOpen} onOpenChange={setIsMethodDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>{editingMethod && settings.paymentMethods.some(m => m.id === editingMethod.id) ? 'Editar Método de Pago' : 'Añadir Nuevo Método de Pago'}</DialogTitle>
              </DialogHeader>
              {editingMethod && (
                  <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="name" className="text-right">Nombre</Label>
                          <Input id="name" name="name" value={editingMethod.name} onChange={handleMethodInputChange} className="col-span-3" />
                      </div>
                  </div>
              )}
              <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setIsMethodDialogOpen(false)}>Cancelar</Button>
                  <Button type="button" onClick={handleSaveMethod}>Guardar</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing POS Terminals */}
      <Dialog open={isPosTerminalDialogOpen} onOpenChange={setIsPosTerminalDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>{editingPosTerminal && settings.posTerminals.some(t => t.id === editingPosTerminal.id) ? 'Editar Terminal' : 'Añadir Nueva Terminal'}</DialogTitle>
                  <DialogDescription>Completa la información de la terminal y haz clic en guardar.</DialogDescription>
              </DialogHeader>
              {editingPosTerminal && (
                  <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="name" className="text-right">Nombre</Label>
                          <Input id="name" name="name" value={editingPosTerminal.name} onChange={handlePosTerminalInputChange} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="branch" className="text-right">Sucursal</Label>
                          <Select value={editingPosTerminal.branch} onValueChange={(value) => handlePosTerminalSelectChange('branch', value)}>
                              <SelectTrigger id="branch" className="col-span-3"><SelectValue placeholder="Selecciona una sucursal" /></SelectTrigger>
                              <SelectContent>
                                  {settings.branches.map((branch) => (<SelectItem key={branch.id} value={branch.name}>{branch.name}</SelectItem>))}
                              </SelectContent>
                          </Select>
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="terminalType" className="text-right">Tipo / Destino</Label>
                          <Select 
                              value={editingPosTerminal.terminalType || 'TPV'} 
                              onValueChange={(value) => handlePosTerminalTypeChange(value as TerminalType)}
                          >
                              <SelectTrigger id="terminalType" className="col-span-3">
                                <SelectValue placeholder="Selecciona el tipo de terminal" />
                              </SelectTrigger>
                              <SelectContent>
                                  {allTerminalTypes.map((type) => (
                                      <SelectItem key={type} value={type}>
                                          {type} {terminalTypesCanSellDefault[type] ? '(Permite Ventas)' : '(Operativa / Sin Ventas)'}
                                      </SelectItem>
                                  ))}
                              </SelectContent>
                          </Select>
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="canSell" className="text-right">Permite Vender</Label>
                          <div className="col-span-3 flex items-center justify-between p-2.5 rounded-lg border bg-muted/20">
                              <div className="space-y-0.5">
                                  <span className="text-xs font-semibold block">Habilitada para Facturar y Vender en Mostrador</span>
                                  <span className="text-[11px] text-muted-foreground block leading-tight">
                                      Si se desactiva, los usuarios en esta terminal no podrán procesar ventas directas (ej: Picking, Almacén, RRHH).
                                  </span>
                              </div>
                              <Switch 
                                  id="canSell"
                                  checked={editingPosTerminal.canSell !== false}
                                  onCheckedChange={(checked) => setEditingPosTerminal({ ...editingPosTerminal, canSell: checked })}
                              />
                          </div>
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="invoiceSeries" className="text-right">Serie Factura</Label>
                          <Select 
                              value={editingPosTerminal.invoiceSeries} 
                              onValueChange={(value) => handlePosTerminalSelectChange('invoiceSeries', value)}
                              disabled={!editingPosTerminal.branch}
                          >
                              <SelectTrigger id="invoiceSeries" className="col-span-3">
                                <SelectValue placeholder="Selecciona una serie" />
                              </SelectTrigger>
                              <SelectContent>
                                  {availableSeriesForTerminal.map((series) => (
                                      <SelectItem key={series.id} value={series.series}>
                                          {series.series}
                                      </SelectItem>
                                  ))}
                              </SelectContent>
                          </Select>
                      </div>
                  </div>
              )}
              <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setIsPosTerminalDialogOpen(false)}>Cancelar</Button>
                  <Button type="button" onClick={handleSavePosTerminal}>Guardar Cambios</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
      
       {/* Dialog for adding/editing Taxes */}
       <Dialog open={isTaxDialogOpen} onOpenChange={setIsTaxDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>{editingTax?.id ? 'Editar Impuesto' : 'Añadir Nuevo Impuesto'}</DialogTitle>
            </DialogHeader>
            {editingTax && (
                <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="tax-name" className="text-right">Nombre</Label>
                        <Input id="tax-name" name="name" value={editingTax.name} onChange={handleTaxInputChange} className="col-span-3" />
                    </div>
                     <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="tax-rate" className="text-right">Tasa (%)</Label>
                        <Input id="tax-rate" name="rate" type="number" value={editingTax.rate} onChange={handleTaxInputChange} className="col-span-3" />
                    </div>
                </div>
            )}
            <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setIsTaxDialogOpen(false)}>Cancelar</Button>
                <Button type="button" onClick={handleSaveTax}>Guardar</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing Product Families */}
      <Dialog open={isFamilyDialogOpen} onOpenChange={setIsFamilyDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>{editingFamily?.id ? 'Editar Familia' : 'Añadir Nueva Familia'}</DialogTitle>
              </DialogHeader>
              {editingFamily && (
                  <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="family-name" className="text-right">Nombre</Label>
                          <Input id="family-name" name="name" value={editingFamily.name} onChange={handleFamilyInputChange} className="col-span-3" />
                      </div>
                  </div>
              )}
              <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setIsFamilyDialogOpen(false)}>Cancelar</Button>
                  <Button type="button" onClick={handleSaveFamily}>Guardar</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>

      {/* Dialog for adding/editing Drivers */}
      <Dialog open={isDriverDialogOpen} onOpenChange={setIsDriverDialogOpen}>
          <DialogContent>
              <DialogHeader>
                  <DialogTitle>{editingDriver?.id && settings.drivers.some(d => d.id === editingDriver.id) ? 'Editar Conductor' : 'Añadir Nuevo Conductor'}</DialogTitle>
              </DialogHeader>
              {editingDriver && (
                  <div className="grid gap-4 py-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="driver-name" className="text-right">Nombre</Label>
                          <Input id="driver-name" name="name" value={editingDriver.name} onChange={handleDriverInputChange} className="col-span-3" />
                      </div>
                      <div className="grid grid-cols-4 items-center gap-4">
                          <Label htmlFor="driver-license" className="text-right">Licencia</Label>
                          <Input id="driver-license" name="license" value={editingDriver.license} onChange={handleDriverInputChange} className="col-span-3" />
                      </div>
                  </div>
              )}
              <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => setIsDriverDialogOpen(false)}>Cancelar</Button>
                  <Button type="button" onClick={handleSaveDriver}>Guardar</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>

      {/* Diálogo de Muestra de Recibo de Caja */}
      <Dialog open={isPreviewReceiptSampleOpen} onOpenChange={setIsPreviewReceiptSampleOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                      <Printer className="h-5 w-5 text-primary" />
                      Muestra del Formato de Recibo de Cobro
                  </DialogTitle>
                  <DialogDescription>
                      Previsualización en tiempo real del recibo según el formato seleccionado en la configuración.
                  </DialogDescription>
              </DialogHeader>

              <div className="flex justify-center p-4 bg-muted/40 rounded-xl border overflow-auto my-2">
                  <PrintablePaymentReceipt
                      type="customerPayment"
                      payment={{
                          amount: 1250.0,
                          method: "Efectivo",
                          date: new Date().toISOString(),
                          documentNumber: "REC-SAMPLE-01",
                      }}
                      entity={{
                          id: "cli-1",
                          name: "Constructora GIGA, S.A.",
                          nit: "5489119-1",
                          address: "Tacaná, San Marcos",
                          phone: "77703362",
                      } as any}
                      companyInfo={settings?.companyInfo || {
                          name: "Diferacsa - Ferretería González",
                          nit: "5489119-1",
                          address: "Tacaná, San Marcos",
                          phone: "77703362",
                          logoUrl: "",
                      }}
                      branchInfo={settings?.branches?.[0]}
                      appliedTo={[
                          { id: "FACA-1251", amount: 1250.0 },
                      ]}
                      balance={{
                          previous: 1250.0,
                          new: 0.0,
                      }}
                      format={settings?.posSettings?.receiptPrinterFormat || 'ticket_80mm'}
                      cashierName={user?.name || "Cajero Principal"}
                      terminalName="Terminal 1"
                  />
              </div>

              <DialogFooter className="flex justify-between sm:justify-between w-full">
                  <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      Formato activo: <span className="font-semibold text-foreground">{settings?.posSettings?.receiptPrinterFormat === 'standard_pdf' ? 'Comprobante Estándar (Carta / A4)' : 'Ticket Térmico (80mm)'}</span>
                  </div>
                  <Button variant="secondary" onClick={() => setIsPreviewReceiptSampleOpen(false)}>
                      Cerrar
                  </Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
    </div>
  );
}
