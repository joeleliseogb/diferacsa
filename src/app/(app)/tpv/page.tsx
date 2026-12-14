

'use client'

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardFooter, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calculator, Users, Trash2, Save, PackagePlus, FilePlus, UserPlus, Wallet, Pencil, Check, ChevronsUpDown, History, Printer, HardHat, Info, Image as ImageIcon, LayoutGrid, List, FolderClock, Tag, CreditCard, Home, MapPin, Truck, Banknote, Building, Warehouse, HelpCircle, Terminal, ClipboardCheck, Loader2, ShoppingCart, Package, Flame, Copy, Store, Boxes, Search, Filter, FileText, Barcode, ShieldCheck, Hash, Bookmark, Clock, Lock, ShieldAlert, ArrowRight, Shuffle, Eye, EyeOff, Scale, Cloud, Sparkles, Zap, MoreVertical, ChevronDown, AlertTriangle, KeyRound, CheckCircle2, ArrowRightLeft, Unlock, Receipt, RotateCcw, ArrowDownToLine, RefreshCw, FileSpreadsheet, Monitor, AlertOctagon, Laptop, ExternalLink } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import type { Customer, Order, Quote, Purchase, OrderProduct, QuoteProduct, Address, PaymentMethod, PriceTier, PurchaseProduct, ProductFamily, Tax, Reservation } from "@/lib/servicios";
import type { QuoteWithCustomer, InvoiceWithCustomerAndBalance, OrderWithCustomer } from "@/lib/customer-service";
import type { Product } from "@/lib/product-data";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipProvider, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import type { PosTerminal, CompanyInfo, PosSettings, Branch, Settings, Warehouse as WarehouseType } from "@/lib/settings-service";
import { Skeleton } from "@/components/ui/skeleton";
import { AdvancedCalculator } from '@/components/advanced-calculator';
import Image from 'next/image';
import { Badge } from "@/components/ui/badge";
import { WarehouseBadge, BranchBadge, getWarehouseConfig, getBranchConfig } from "@/components/location-badge";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { 
  getParkedSales, 
  saveParkedSale, 
  deleteParkedSale, 
  type ParkedSale, 
  getAllQuotes,
  getAllInvoices,
  getAllOrders,
  getWorkstationBinding,
  type WorkstationBinding,
  addCashRegisterMovement, 
  sellStock, 
  saveProduct, 
  generateNewProductId, 
  saveReservation, 
  getProducts,
  transferStock,
  generateNewTransferId,
  getSuppliers,
  savePurchaseOrder,
  generateNewPurchaseOrderId
} from '@/lib/servicios';
import { evaluateCreditTransaction, type CreditEvaluationResult } from "@/lib/credit-scoring-service";
import type { StockTransfer } from '@/lib/product-service';
import type { Supplier, PurchaseOrder } from '@/lib/supplier-data';
import { isPast, parseISO, format, addDays } from "date-fns";
import NewProductForm from "./new-product-form";
import { PrintableReceipt, type ReceiptData } from "@/components/printable-receipt";
import { PrintableReservationReceipt, type ReservationReceiptData } from "@/components/printable-reservation-receipt";
import { executePrintJob, getChannelPrintProfile, loadWorkstationPrintConfig } from '@/lib/print-service';
import { useAuth } from '@/context/auth-context';
import { usePermissions } from '@/hooks/use-permissions';
import { predictiveCatalog, type PredictiveSubstituteResult } from '@/lib/vector-store';


type CartItem = OrderProduct & { 
  warehouseId: string; 
  warehouseName: string;
  prices?: { tierId?: number; tierName: string; price: number }[];
  appliedTier?: 'Normal' | 'Mayorista' | 'Especial';
  isNegativeStockAuthorized?: boolean;
};
type ProductView = 'grid' | 'list';

/**
 * Normaliza nombres de tarifas ("Normal", "Mayorista", "Especial")
 * Tolera formatos antiguos como "Tarifa General", "Tarifa Mayorista", "Tarifa Profesional".
 */
function normalizeTierName(tier?: string): 'Normal' | 'Mayorista' | 'Especial' {
  const t = (tier || '').toLowerCase().trim();
  if (t.includes('mayor')) return 'Mayorista';
  if (t.includes('especial') || t.includes('profes')) return 'Especial';
  return 'Normal';
}

function getProductPriceForTier(product: Product, tierName?: string): number {
  if (!product.prices || product.prices.length === 0) return 0;
  const target = normalizeTierName(tierName);
  
  const exact = product.prices.find(p => p.tierName.toLowerCase() === (tierName || '').toLowerCase());
  if (exact) return exact.price;

  const normalized = product.prices.find(p => normalizeTierName(p.tierName) === target);
  if (normalized) return normalized.price;

  return product.prices[0]?.price || 0;
}

function getPriceFromPricesList(prices?: { tierId?: number; tierName: string; price: number }[], tierName?: string): number | null {
  if (!prices || prices.length === 0) return null;
  const target = normalizeTierName(tierName);

  const exact = prices.find(p => p.tierName.toLowerCase() === (tierName || '').toLowerCase());
  if (exact) return exact.price;

  const normalized = prices.find(p => normalizeTierName(p.tierName) === target);
  if (normalized) return normalized.price;

  return prices[0]?.price || null;
}

const defaultCustomer: Customer = {
  id: "0", name: "Cliente General", email: "", phones: [], type: "Particular", avatar: "CG", nit: "CF", fiscalName: "Consumidor Final",
  totalSpent: "Q0.00", lastPurchase: "N/A", priceTier: "Normal", creditLimit: "Q0.00", creditTerms: "0",
  currentBalance: "Q0.00", usualPaymentMethod: "Efectivo", maxSalesDiscount: "0%", addresses: [], purchaseHistory: [], notes: '',
};

type CalculatorContext = {
    itemSku: string;
    itemWarehouseId: string;
    field: 'qty' | 'price';
    initialValue: number;
} | null;

type SaleOptions = {
    isElectronic: boolean;
};

type ReservationState = {
    product: Product | null;
    type: 'apartado' | 'encargo';
    quantity: number;
    price: number;
    advancePayment: number;
};

function TPVContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  
  // Data states
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [terminals, setTerminals] = useState<PosTerminal[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseType[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [priceTiers, setPriceTiers] = useState<PriceTier[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [parkedSales, setParkedSales] = useState<ParkedSale[]>([]);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [posSettings, setPosSettings] = useState<PosSettings | null>(null);
  const [currentUser, setCurrentUser] = useState({ name: 'Usuario Admin' }); // Mocked current user
  const [settings, setSettings] = useState<Settings | null>(null);
  const [nextInvoiceId, setNextInvoiceId] = useState('');


  // TPV states
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(defaultCustomer.id);
  const [activePriceTier, setActivePriceTier] = useState<string>('Normal');
  const [selectedTerminalId, setSelectedTerminalId] = useState<string>('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [workstationBinding, setWorkstationBinding] = useState<WorkstationBinding>(() => getWorkstationBinding());

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<WorkstationBinding>;
      setWorkstationBinding(custom.detail || getWorkstationBinding());
    };
    window.addEventListener('diferacsa:workstation-changed', handler);
    return () => window.removeEventListener('diferacsa:workstation-changed', handler);
  }, []);
  const [searchTerm, setSearchTerm] = useState('');
  const [productViewMode, setProductViewMode] = useState<ProductView>('grid');
  const [mobileTab, setMobileTab] = useState<'products' | 'cart'>('products');
  const [isCompactScreen, setIsCompactScreen] = useState(false);
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalNode(document.getElementById('tpv-top-actions'));
  }, []);

  useEffect(() => {
    const checkScreen = () => {
      setIsCompactScreen(window.innerWidth < 1024);
    };
    checkScreen();
    window.addEventListener('resize', checkScreen);
    return () => window.removeEventListener('resize', checkScreen);
  }, []);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [priceTierDialogOpen, setPriceTierDialogOpen] = useState(false);
  const [parkedSalesDialogOpen, setParkedSalesDialogOpen] = useState(false);
  const [quotesList, setQuotesList] = useState<QuoteWithCustomer[]>([]);
  const [salesTraceabilityList, setSalesTraceabilityList] = useState<InvoiceWithCustomerAndBalance[]>([]);
  const [ordersList, setOrdersList] = useState<OrderWithCustomer[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
  const [transactionsActiveTab, setTransactionsActiveTab] = useState<'parked' | 'quotes' | 'sales' | 'orders'>('parked');
  const [transactionsSearch, setTransactionsSearch] = useState('');
  const [transactionsStatusFilter, setTransactionsStatusFilter] = useState('all');
  const [selectedDetailTransaction, setSelectedDetailTransaction] = useState<{
    type: 'parked' | 'quote' | 'invoice' | 'order';
    data: any;
  } | null>(null);
  const [customerPopoverOpen, setCustomerPopoverOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [totalCustomerCount, setTotalCustomerCount] = useState<number>(28773);
  const [isSearchingCustomer, setIsSearchingCustomer] = useState(false);
  const [customerOffset, setCustomerOffset] = useState<number>(100);
  const [isLoadingMoreCustomers, setIsLoadingMoreCustomers] = useState(false);
  const [customerPurchases, setCustomerPurchases] = useState<Purchase[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [addingHistoricalSku, setAddingHistoricalSku] = useState<string | null>(null);
  const [calculatorContext, setCalculatorContext] = useState<CalculatorContext>(null);
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);
  const [productDetailModalOpen, setProductDetailModalOpen] = useState(false);
  const [selectedProductForDetail, setSelectedProductForDetail] = useState<Product | null>(null);
  const [selectedDetailImageIndex, setSelectedDetailImageIndex] = useState(0);
  const [stockModalFilterText, setStockModalFilterText] = useState('');
  const [stockModalOnlyAvailable, setStockModalOnlyAvailable] = useState(false);
  const [sellerViewMode, setSellerViewMode] = useState(false);
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const canCreateReservation = hasPermission('crear-apartados-encargos');
  const canAdjustStockTpv = hasPermission('ajustar-stock-tpv');
  const canTransferStockTpv = hasPermission('solicitar-traslado-tpv');
  const canDirectCheckout = hasPermission('cobro-directo-tpv');
  const canChangeTierPerItem = hasPermission('cambiar-tarifa-individual-tpv');
  const canAuthorizeNegativeStock = hasPermission('autorizar-venta-sin-stock');
  const userRole = user?.role || 'Admin';
  const hasPurchasingRole = 
    userRole === 'Admin' ||
    userRole === 'Gerente General' ||
    userRole === 'Gerente de Compras' ||
    userRole === 'Digitador de Compras' ||
    userRole === 'Gerente de Almacen' ||
    userRole === 'Contable';
  const canViewCommercialCost = hasPurchasingRole && !sellerViewMode;

  // Inicialización única de catálogo predictivo (incremental y en segundo plano)
  useEffect(() => {
    if (products.length > 0) {
      predictiveCatalog.initialize(products);
    }
  }, [products]);

  const substituteRecommendations = useMemo(() => {
    if (!selectedProductForDetail || !products.length) return [];
    return predictiveCatalog.findSubstitutes(selectedProductForDetail, selectedWarehouseId || '1', 4);
  }, [selectedProductForDetail, products, selectedWarehouseId]);

  const substituteProducts = useMemo(() => {
    return substituteRecommendations.map(r => r.product);
  }, [substituteRecommendations]);

  const [isFinishSaleDialogOpen, setIsFinishSaleDialogOpen] = useState(false);
  
  // Credit Evaluation & Blocking Modal State
  const [creditBlockModal, setCreditBlockModal] = useState<{
    isOpen: boolean;
    evaluation: CreditEvaluationResult | null;
    attemptedType: 'credit' | 'delivery_payment' | 'pending';
  }>({
    isOpen: false,
    evaluation: null,
    attemptedType: 'credit',
  });
  
  // New Product Modal State
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  
  // Generic Line Modal State
  const [isGenericLineModalOpen, setIsGenericLineModalOpen] = useState(false);
  const [genericLineData, setGenericLineData] = useState({
      description: '',
      qty: '1',
      price: ''
  });

  // Delivery Address Modal State
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [selectedDeliveryAddressId, setSelectedDeliveryAddressId] = useState<string>('');
  const [isAddingNewAddress, setIsAddingNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({ street: '', city: '' });
  
  // Reservation/Special Order Modal State
  const [isReservationModalOpen, setIsReservationModalOpen] = useState(false);
  const [reservationState, setReservationState] = useState<ReservationState | null>(null);

  // Customer Reservations Modal State
  const [isCustomerReservationsOpen, setIsCustomerReservationsOpen] = useState(false);

  // Suppliers state for PO generation from POS
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Resolution modal state for out-of-stock items (Reglas de negocio Diferacsa)
  const [stockResolutionState, setStockResolutionState] = useState<{
    isOpen: boolean;
    product: Product | null;
    sku: string;
    requestedQty: number;
    availableStock: number;
    warehouseId: string;
    warehouseName: string;
    source: 'add_to_cart' | 'update_qty';
    pinInput: string;
    isPinVerified: boolean;
    pinError: string | null;
    physicalStockInput: number;
    selectedOriginWarehouseId: string;
    transferQtyInput: number;
    selectedSupplierId: string;
    poQtyInput: number;
    activeTab: 'transfers' | 'supervisor';
  }>({
    isOpen: false,
    product: null,
    sku: '',
    requestedQty: 1,
    availableStock: 0,
    warehouseId: '1',
    warehouseName: 'Bodega Central',
    source: 'add_to_cart',
    pinInput: '',
    isPinVerified: false,
    pinError: null,
    physicalStockInput: 1,
    selectedOriginWarehouseId: '',
    transferQtyInput: 1,
    selectedSupplierId: '1',
    poQtyInput: 1,
    activeTab: 'transfers',
  });


  // Receipt Printing State
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [reservationReceiptData, setReservationReceiptData] = useState<ReservationReceiptData | null>(null);
  const printableReceiptRef = useRef<HTMLDivElement>(null);
  const printableReservationReceiptRef = useRef<HTMLDivElement>(null);


  const productSearchRef = useRef<HTMLInputElement>(null);
  const cartItemRefs = useRef<Map<string, HTMLInputElement | null>>(new Map());
  


  async function loadTransactionsData() {
    setIsLoadingTransactions(true);
    try {
      const { getParkedSales, getPosSettings, getAllQuotes, getAllInvoices, getAllOrders } = await import('@/lib/servicios');
      const settingsData = await getPosSettings();
      setPosSettings(settingsData);

      const branchFilter = selectedBranchId || '1';
      const sales = await getParkedSales({ branchId: branchFilter });
      setParkedSales(sales);

      const quotes = await getAllQuotes();
      setQuotesList(quotes);

      const invoices = await getAllInvoices();
      setSalesTraceabilityList(invoices);

      const orders = await getAllOrders();
      setOrdersList(orders);
    } catch (err) {
      console.error("Error cargando transacciones y trazabilidad:", err);
    } finally {
      setIsLoadingTransactions(false);
    }
  }

  async function loadParkedSales() {
    await loadTransactionsData();
  }

  useEffect(() => {
    if (parkedSalesDialogOpen) {
      loadTransactionsData();
    }
  }, [parkedSalesDialogOpen, selectedBranchId]);

  const filteredParkedSales = useMemo(() => {
    if (!transactionsSearch) return parkedSales;
    const q = transactionsSearch.toLowerCase();
    return parkedSales.filter(s => 
      s.customerName.toLowerCase().includes(q) ||
      (s.salespersonName || '').toLowerCase().includes(q) ||
      (s.terminalName || '').toLowerCase().includes(q)
    );
  }, [parkedSales, transactionsSearch]);

  const filteredQuotes = useMemo(() => {
    if (!transactionsSearch) return quotesList;
    const q = transactionsSearch.toLowerCase();
    return quotesList.filter(quote =>
      quote.id.toLowerCase().includes(q) ||
      (quote.customerName || '').toLowerCase().includes(q) ||
      (quote.status || '').toLowerCase().includes(q)
    );
  }, [quotesList, transactionsSearch]);

  const filteredInvoices = useMemo(() => {
    if (!transactionsSearch) return salesTraceabilityList;
    const q = transactionsSearch.toLowerCase();
    return salesTraceabilityList.filter(inv =>
      inv.invoice.toLowerCase().includes(q) ||
      (inv.customerName || '').toLowerCase().includes(q) ||
      (inv.sellerName || '').toLowerCase().includes(q) ||
      (inv.terminalId || '').toLowerCase().includes(q) ||
      (inv.status || '').toLowerCase().includes(q)
    );
  }, [salesTraceabilityList, transactionsSearch]);

  const filteredOrders = useMemo(() => {
    if (!transactionsSearch) return ordersList;
    const q = transactionsSearch.toLowerCase();
    return ordersList.filter(o =>
      o.id.toLowerCase().includes(q) ||
      (o.customerName || '').toLowerCase().includes(q) ||
      (o.invoiceId || '').toLowerCase().includes(q) ||
      (o.status || '').toLowerCase().includes(q)
    );
  }, [ordersList, transactionsSearch]);

  useEffect(() => {
    async function loadInitialData() {
      const { 
        getProducts, 
        getCustomers, 
        getPosTerminals, 
        getWarehouses,
        getBranches, 
        getPriceTiers,
        getPaymentMethods,
        getCompanyInfo,
        getPosSettings,
        getSettings,
      } = await import('@/lib/servicios');

      setCompanyInfo(await getCompanyInfo());
      setPosSettings(await getPosSettings());
      const branchesData = await getBranches();
      setBranches(branchesData);
      if(branchesData.length > 0) setSelectedBranchId(branchesData[0].id.toString());
      const settingsData = await getSettings();
      setSettings(settingsData);

      const productsData = await getProducts();
      setProducts(productsData);

      try {
        const res = await fetch('/api/customers?limit=100&offset=0');
        if (res.ok) {
          const json = await res.json();
          setCustomers([defaultCustomer, ...(json.items || [])]);
          if (json.total !== undefined) setTotalCustomerCount(json.total);
        } else {
          const customersData = await getCustomers();
          setCustomers([defaultCustomer, ...customersData]);
        }
      } catch {
        const customersData = await getCustomers();
        setCustomers([defaultCustomer, ...customersData]);
      }

      const terminalsData = await getPosTerminals();
      setTerminals(terminalsData);
      
      const warehousesData = await getWarehouses();
      setWarehouses(warehousesData);
      
      const priceTiersData = await getPriceTiers();
      setPriceTiers(priceTiersData);
      
      const paymentMethodsData = await getPaymentMethods();
      setPaymentMethods(paymentMethodsData);

      const suppliersData = await getSuppliers();
      setSuppliers(suppliersData);

      const savedView = localStorage.getItem('tpvProductView') as ProductView;
      if (savedView) {
        setProductViewMode(savedView);
      }
      await loadParkedSales();
    }

    loadInitialData();
  }, [currentUser.name]);
  
  useEffect(() => {
    if (settings && selectedTerminalId) {
        const terminal = settings.posTerminals.find(t => t.id.toString() === selectedTerminalId);
        if (terminal) {
            const series = settings.documentSeries.find(s => s.series === terminal.invoiceSeries);
            if (series) {
                setNextInvoiceId(`${series.series}-${(series.currentNumber + 1).toString().padStart(3, '0')}`);
            } else {
                 setNextInvoiceId('');
            }
        }
    }
  }, [selectedTerminalId, settings]);
  
  // Terminal vinculada al equipo físico actual
  const currentTerminal = useMemo(() => {
    if (!workstationBinding.terminalId) return null;
    return terminals.find(t => t.id.toString() === workstationBinding.terminalId) || null;
  }, [terminals, workstationBinding.terminalId]);

  const hasAssignedWorkstation = useMemo(() => {
    return !!currentTerminal && !!workstationBinding.terminalId;
  }, [currentTerminal, workstationBinding.terminalId]);

  const canTerminalSell = useMemo(() => {
    if (!hasAssignedWorkstation || !currentTerminal) return false;
    return currentTerminal.canSell !== false;
  }, [hasAssignedWorkstation, currentTerminal]);

  const filteredTerminals = useMemo(() => {
    if (!selectedBranchId) return terminals;
    const selectedBranch = branches.find(b => b.id.toString() === selectedBranchId);
    if (!selectedBranch) return terminals;
    return terminals.filter(t => t.branch === selectedBranch.name);
  }, [selectedBranchId, branches, terminals]);

  const filteredWarehouses = useMemo(() => {
    if (!selectedBranchId) return warehouses;
    const selectedBranchName = branches.find(b => b.id.toString() === selectedBranchId)?.name;
    return warehouses.filter(w => w.branch === selectedBranchName);
  }, [selectedBranchId, branches, warehouses]);
  
  // Sincronización automática de terminal y sucursal desde el enlace físico de la estación
  useEffect(() => {
    if (workstationBinding.terminalId) {
      setSelectedTerminalId(workstationBinding.terminalId);
      const term = terminals.find(t => t.id.toString() === workstationBinding.terminalId);
      if (term && term.branch) {
        const matchingBranch = branches.find(b => b.name === term.branch);
        if (matchingBranch && (!selectedBranchId || selectedBranchId !== matchingBranch.id.toString())) {
          setSelectedBranchId(matchingBranch.id.toString());
        }
      }
    } else {
      setSelectedTerminalId('');
    }
  }, [workstationBinding.terminalId, terminals, branches]);

  useEffect(() => {
    if (filteredWarehouses.length > 0) {
        setSelectedWarehouseId(filteredWarehouses[0].id.toString());
    } else {
        setSelectedWarehouseId('');
    }
  }, [filteredWarehouses]);

  useEffect(() => {
    if (selectedWarehouseId) {
      getProducts('', selectedWarehouseId).then((newProducts: Product[]) => {
        if (newProducts && newProducts.length > 0) {
          setProducts(prev => {
            const map = new Map(prev.map(p => [p.id, p]));
            newProducts.forEach((p: Product) => map.set(p.id, p));
            return Array.from(map.values());
          });
        }
      }).catch((err: unknown) => console.error("Error cargando productos para bodega:", err));
    }
  }, [selectedWarehouseId]);
  
  const handleSetProductViewMode = (mode: ProductView) => {
    setProductViewMode(mode);
    localStorage.setItem('tpvProductView', mode);
  };

  useEffect(() => {
    const customerId = searchParams.get('customerId');
    if (customerId) {
      if (customers.some(c => c.id === customerId)) {
        setSelectedCustomerId(customerId);
      } else {
        fetch(`/api/customers/${encodeURIComponent(customerId)}`)
          .then(res => res.ok ? res.json() : null)
          .then((c: Customer | null) => {
            if (c) {
              setCustomers(prev => prev.some(item => item.id === c.id) ? prev : [...prev, c]);
              setSelectedCustomerId(c.id);
            }
          })
          .catch(err => console.error("Error loading customer from query:", err));
      }
    }
  }, [searchParams, customers]);

  const selectedCustomer = useMemo(() => customers.find(c => c.id === selectedCustomerId) || defaultCustomer, [customers, selectedCustomerId]);

  const parsedCustomerCreditDays = useMemo(() => {
    if (!selectedCustomer?.creditTerms) return 0;
    const match = String(selectedCustomer.creditTerms).match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }, [selectedCustomer]);

  const parsedCustomerCreditLimit = useMemo(() => {
    if (!selectedCustomer?.creditLimit) return 0;
    return parseFloat(String(selectedCustomer.creditLimit).replace(/Q|,/g, '')) || 0;
  }, [selectedCustomer]);

  const hasCredit = useMemo(() => {
    if (selectedCustomer.id === '0') return false;
    return parsedCustomerCreditDays > 0 || parsedCustomerCreditLimit > 0;
  }, [selectedCustomer.id, parsedCustomerCreditDays, parsedCustomerCreditLimit]);

  const [branchCashBalance, setBranchCashBalance] = useState<number>(86000);
  const [branchReceivablesTotal, setBranchReceivablesTotal] = useState<number>(12500);

  useEffect(() => {
    async function loadBranchFinance() {
      try {
        const { getCashRegisterMovements } = await import('@/lib/cash-register-service');
        const movements = await getCashRegisterMovements();
        const cash = movements
          .filter(m => m.branchId === selectedBranchId || m.branchId === '1')
          .reduce((sum, m) => sum + (m.ingreso - m.egreso), 0);
        setBranchCashBalance(cash);

        const { getAllInvoices } = await import('@/lib/customer-service');
        const invoices = await getAllInvoices();
        const rec = invoices
          .filter((inv: any) => (inv.remaining || 0) > 0 && inv.status !== 'Pagado' && inv.status !== 'Anulado')
          .reduce((sum: number, inv: any) => sum + (inv.remaining || 0), 0);
        setBranchReceivablesTotal(rec);
      } catch {
        // fallback to state
      }
    }
    loadBranchFinance();
  }, [selectedBranchId]);

  const customerReservations = useMemo(() => {
    return (selectedCustomer?.reservations || []).filter(r => r.status === 'Pendiente' || r.status === 'Listo para Recoger');
  }, [selectedCustomer]);

  useEffect(() => {
    if (selectedCustomer) {
        handlePriceTierChange(selectedCustomer.priceTier || 'Normal', true); // Update prices silently
        // Pre-select primary address when opening the modal
        const primaryAddress = selectedCustomer.addresses.find(a => a.isPrimary);
        if (primaryAddress) {
            setSelectedDeliveryAddressId(primaryAddress.id.toString());
        } else if (selectedCustomer.addresses.length > 0) {
            setSelectedDeliveryAddressId(selectedCustomer.addresses[0].id.toString());
        } else {
            setSelectedDeliveryAddressId('');
        }
    }
  }, [selectedCustomer]);

  const handleIndividualItemPriceTierChange = (sku: string, warehouseId: string, newTier: 'Normal' | 'Mayorista' | 'Especial') => {
    if (posSettings?.allowIndividualItemPriceTierChange === false) {
      toast({
        title: "Función Restringida",
        description: "El cambio de tarifa por producto individual está desactivado en la configuración.",
        variant: "destructive"
      });
      return;
    }

    setCart(prevCart => prevCart.map(item => {
      if (item.sku === sku && item.warehouseId === warehouseId) {
        let newPrice: number | null = getPriceFromPricesList(item.prices, newTier);
        if (newPrice === null) {
          const prod = products.find(p => p.codes.some(c => c.value === item.sku));
          if (prod) {
            newPrice = getProductPriceForTier(prod, newTier);
          }
        }
        if (newPrice !== null && newPrice > 0) {
          return {
            ...item,
            price: newPrice,
            appliedTier: newTier,
          };
        }
      }
      return item;
    }));

    toast({
      title: `Tarifa ${newTier} Aplicada`,
      description: `Se actualizó la tarifa solo para este producto individual.`,
    });
  };

  const handlePriceTierChange = (newTier: string, silent = false) => {
    const normalized = normalizeTierName(newTier);
    setActivePriceTier(normalized);
    if (cart.length > 0) {
      const updatedCart = cart.map(item => {
        const fromItemPrices = getPriceFromPricesList(item.prices, normalized);
        if (fromItemPrices !== null) {
          return { ...item, price: fromItemPrices, appliedTier: undefined };
        }
        const product = products.find(p => p.codes.some(c => c.value === item.sku));
        if (product) {
          const newPrice = getProductPriceForTier(product, normalized);
          return { ...item, price: newPrice, prices: product.prices, appliedTier: undefined };
        }
        return item;
      });
      setCart(updatedCart);
      if (!silent) {
        toast({
            title: "Tarifas Actualizadas",
            description: `Los precios del carrito se han actualizado a la tarifa '${normalized}'.`,
        });
      }
    }
    setPriceTierDialogOpen(false);
  };

  // Búsqueda en tiempo real contra la base de datos completa (9,479 productos)
  useEffect(() => {
    const handler = setTimeout(async () => {
      if (searchTerm.trim().length >= 1) {
        const { getProducts } = await import('@/lib/servicios');
        const searchResults = await getProducts(searchTerm.trim());
        setProducts(prev => {
          const map = new Map(prev.map(p => [p.id, p]));
          searchResults.forEach(p => map.set(p.id, p));
          return Array.from(map.values());
        });
      }
    }, 180);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Búsqueda en tiempo real contra la base de datos completa (28,773 clientes)
  useEffect(() => {
    const query = customerSearch.trim();
    if (!query) {
      setIsSearchingCustomer(false);
      return;
    }

    setIsSearchingCustomer(true);
    const handler = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers?search=${encodeURIComponent(query)}&limit=100`);
        if (res.ok) {
          const json = await res.json();
          const searchResults: Customer[] = json.items || [];
          setCustomers(prev => {
            const map = new Map<string, Customer>();
            map.set(defaultCustomer.id, defaultCustomer);
            if (selectedCustomerId && selectedCustomerId !== defaultCustomer.id) {
              const current = prev.find(c => c.id === selectedCustomerId);
              if (current) map.set(current.id, current);
            }
            searchResults.forEach(c => map.set(c.id, c));
            return Array.from(map.values());
          });
          if (json.total !== undefined) {
            setTotalCustomerCount(json.total);
          }
        }
      } catch (err) {
        console.error('Error al buscar clientes:', err);
      } finally {
        setIsSearchingCustomer(false);
      }
    }, 150);

    return () => clearTimeout(handler);
  }, [customerSearch, selectedCustomerId]);

  const handleLoadMoreCustomers = async () => {
    if (isLoadingMoreCustomers) return;
    setIsLoadingMoreCustomers(true);
    try {
      const nextOffset = customerOffset;
      const res = await fetch(`/api/customers?search=${encodeURIComponent(customerSearch.trim())}&limit=100&offset=${nextOffset}`);
      if (res.ok) {
        const json = await res.json();
        const newItems: Customer[] = json.items || [];
        setCustomers(prev => {
          const map = new Map(prev.map(c => [c.id, c]));
          newItems.forEach(c => map.set(c.id, c));
          return Array.from(map.values());
        });
        setCustomerOffset(nextOffset + 100);
        if (json.total !== undefined) setTotalCustomerCount(json.total);
      }
    } catch (err) {
      console.error('Error al cargar más clientes:', err);
    } finally {
      setIsLoadingMoreCustomers(false);
    }
  };

  useEffect(() => {
    async function loadCustomerHistory() {
      if (historyDialogOpen && selectedCustomerId && selectedCustomerId !== '0') {
        setLoadingHistory(true);
        try {
          const res = await fetch(`/api/customers/${encodeURIComponent(selectedCustomerId)}`);
          if (res.ok) {
            const customerDetail: Customer = await res.json();
            setCustomerPurchases(customerDetail.purchaseHistory || []);
            setCustomers(prev => prev.map(c => c.id === selectedCustomerId ? { ...c, ...customerDetail } : c));
          }
        } catch (err) {
          console.error('Error loading customer history:', err);
        } finally {
          setLoadingHistory(false);
        }
      }
    }
    loadCustomerHistory();
  }, [historyDialogOpen, selectedCustomerId]);

  const filteredProducts = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    // Clasificar en los 3 niveles de prioridad solicitados:
    // 1. Primero: Productos que tienen existencia en la sucursal/bodega seleccionada actual
    // 2. Segundo: Productos con existencia en otras sucursales/bodegas
    // 3. Por último: Productos sin existencia en ninguna bodega (ordenados por más vendidos)
    const getStockTier = (p: Product): number => {
      if (p.isService) return 1;

      const currentWhStock = (p.stock.find(s => s.warehouseId.toString() === selectedWarehouseId)?.quantity || 0) - (p.reservedStock || 0);
      if (currentWhStock > 0) return 1;

      const otherWhStock = p.stock
        .filter(s => s.warehouseId.toString() !== selectedWarehouseId)
        .reduce((sum, s) => sum + s.quantity, 0);
      if (otherWhStock > 0) return 2;

      return 3;
    };

    let baseList = products;
    if (term) {
      const tokens = term.split(/\s+/).filter(Boolean);
      baseList = products.filter(p => {
        const name = p.name.toLowerCase();
        const sku = (p.codes.find(c => c.type === 'SKU')?.value || '').toLowerCase();
        const barcode = (p.codes.find(c => c.type === 'EAN')?.value || '').toLowerCase();
        const text = `${name} ${sku} ${barcode}`;
        return tokens.every(token => text.includes(token));
      });
    }

    return [...baseList].sort((a, b) => {
      const tierA = getStockTier(a);
      const tierB = getStockTier(b);
      if (tierA !== tierB) {
        return tierA - tierB; // 1 antes que 2, y 2 antes que 3
      }

      // Dentro del mismo nivel de existencia, los más vendidos primero:
      const salesDiff = (b.salesCount || 0) - (a.salesCount || 0);
      if (salesDiff !== 0) return salesDiff;

      return a.name.localeCompare(b.name);
    });
  }, [products, searchTerm, selectedWarehouseId]);

  const filteredCustomersForSearch = useMemo(() => {
    return customers.filter(c => c.id !== '0');
  }, [customers]);

  const cartTotal = useMemo(() => cart.reduce((total, item) => total + item.price * item.qty, 0), [cart]);

  const currentCreditEvaluation = useMemo(() => {
    if (selectedCustomer.id === '0') return null;
    return evaluateCreditTransaction({
      customer: selectedCustomer,
      cartTotal: cartTotal,
      branchCashBalance: branchCashBalance,
      branchReceivablesTotal: branchReceivablesTotal,
      settings: settings?.creditSettings,
    });
  }, [selectedCustomer, cartTotal, branchCashBalance, branchReceivablesTotal, settings?.creditSettings]);

  // Helper para añadir directamente al carrito ignorando límites cuando hay sobreventa autorizada o ajuste
  const applyDirectAddToCart = (
    product: Product,
    quantity: number,
    warehouseId: string,
    allowNegative: boolean = false
  ) => {
    const warehouse = warehouses.find(w => w.id.toString() === warehouseId || (w as any).dbId === warehouseId) || warehouses[0];
    if (!warehouse) return;

    const sku = product.codes.find(c => c.type === 'SKU')?.value || product.codes?.[0]?.value || '';
    const existingItemInCart = cart.find(item => item.sku === sku && item.warehouseId === warehouseId);
    const price = getProductPriceForTier(product, activePriceTier);

    if (existingItemInCart) {
      setCart(cart.map(item =>
        item.sku === sku && item.warehouseId === warehouseId
          ? {
              ...item,
              qty: quantity,
              price,
              prices: product.prices,
              isNegativeStockAuthorized: allowNegative || item.isNegativeStockAuthorized,
            }
          : item
      ));
    } else {
      const newItem: CartItem = {
        sku,
        name: product.name,
        qty: quantity,
        qtyDelivered: 0,
        price,
        warehouseId,
        warehouseName: warehouse.name,
        prices: product.prices,
        isNegativeStockAuthorized: allowNegative,
      };
      setCart(prevCart => [...prevCart, newItem]);
    }
  };

  // Otras sucursales con stock para el producto actualmente en resolución
  const otherWarehousesWithStock = useMemo(() => {
    if (!stockResolutionState.product) return [];
    const p = stockResolutionState.product;
    return p.stock
      .filter(s => s.warehouseId.toString() !== stockResolutionState.warehouseId && s.quantity > 0)
      .map(s => {
        const wh = warehouses.find(w => w.id.toString() === s.warehouseId.toString() || (w as any).dbId === s.warehouseId.toString());
        return {
          warehouseId: s.warehouseId.toString(),
          warehouseName: wh?.name || s.warehouseName || `Almacén ${s.warehouseId}`,
          quantity: s.quantity,
        };
      });
  }, [stockResolutionState.product, stockResolutionState.warehouseId, warehouses]);

  // Verificación de rol administrativo o de encargado
  const isSupervisorOrAdmin = useMemo(() => {
    const role = (user?.role || 'Admin').toLowerCase();
    const isAdminUser = role.includes('admin') || role.includes('gerente general');
    const isManagerUser = role.includes('gerente') || role.includes('encargado') || role.includes('jefe');

    const authConfig = settings?.stockSettings?.negativeStockAuthorizationRole ?? 'manager_and_admin';
    if (canAuthorizeNegativeStock) return true;
    if (authConfig === 'admin_only') return isAdminUser;
    if (authConfig === 'manager_and_admin') return isAdminUser || isManagerUser;
    return false;
  }, [user?.role, settings?.stockSettings?.negativeStockAuthorizationRole, canAuthorizeNegativeStock]);

  // Si no se exige PIN y el usuario ya tiene rol de supervisor/admin, o si el PIN fue validado
  const isSupervisorAuthorized = useMemo(() => {
    const requirePin = settings?.stockSettings?.requireSupervisorPinForOverride ?? true;
    if (stockResolutionState.isPinVerified) return true;
    if (!requirePin && isSupervisorOrAdmin) return true;
    return false;
  }, [settings?.stockSettings?.requireSupervisorPinForOverride, stockResolutionState.isPinVerified, isSupervisorOrAdmin]);

  const handleVerifySupervisorPin = () => {
    const configuredPin = (settings?.stockSettings?.supervisorPin || '1234').trim();
    if (stockResolutionState.pinInput.trim() === configuredPin) {
      setStockResolutionState(prev => ({
        ...prev,
        isPinVerified: true,
        pinError: null,
      }));
      toast({
        title: "PIN Validado",
        description: "Acciones de supervisor desbloqueadas.",
      });
    } else {
      setStockResolutionState(prev => ({
        ...prev,
        pinError: "El PIN ingresado no es válido. Verifique en Ajustes > Control de Stock.",
      }));
    }
  };

  const handleQuickAuthorizeRole = () => {
    if (isSupervisorOrAdmin) {
      setStockResolutionState(prev => ({
        ...prev,
        isPinVerified: true,
        pinError: null,
      }));
      toast({
        title: "Sesión Autorizada",
        description: `Autorizado por rol de usuario: ${user?.role || 'Administrador'}`,
      });
    }
  };

  const handleOpenStockResolutionModal = (
    product: Product,
    sku: string,
    requestedQty: number,
    availableStock: number,
    warehouseId: string,
    source: 'add_to_cart' | 'update_qty'
  ) => {
    const wh = warehouses.find(w => w.id.toString() === warehouseId);
    const missingQty = Math.max(1, requestedQty - Math.max(0, availableStock));
    const otherWh = product.stock.filter(s => s.warehouseId.toString() !== warehouseId && s.quantity > 0);
    const firstOtherWh = otherWh[0];

    const initialOriginWhId = firstOtherWh ? firstOtherWh.warehouseId.toString() : '';
    const initialTransferQty = firstOtherWh ? Math.min(firstOtherWh.quantity, missingQty) : missingQty;
    const initialTab = otherWh.length > 0 ? 'transfers' : 'supervisor';

    setStockResolutionState({
      isOpen: true,
      product,
      sku,
      requestedQty,
      availableStock: Math.max(0, availableStock),
      warehouseId,
      warehouseName: wh?.name || `Almacén ${warehouseId}`,
      source,
      pinInput: '',
      isPinVerified: false,
      pinError: null,
      physicalStockInput: requestedQty,
      selectedOriginWarehouseId: initialOriginWhId,
      transferQtyInput: initialTransferQty,
      selectedSupplierId: product.suppliers?.[0]?.id?.toString() || (suppliers[0]?.id || '1'),
      poQtyInput: missingQty,
      activeTab: initialTab,
    });
  };

  const handleConfirmPhysicalStockAdjustment = async () => {
    if (!stockResolutionState.product) return;
    const prod = stockResolutionState.product;
    const whId = stockResolutionState.warehouseId;
    const confirmedQty = Math.max(1, Number(stockResolutionState.physicalStockInput) || 0);

    const updatedStock = [...prod.stock];
    const idx = updatedStock.findIndex(s => s.warehouseId.toString() === whId);
    if (idx >= 0) {
      updatedStock[idx] = { ...updatedStock[idx], quantity: confirmedQty };
    } else {
      const whInfo = warehouses.find(w => w.id.toString() === whId);
      updatedStock.push({ warehouseId: Number(whId) || 1, warehouseName: whInfo?.name || 'Almacén', quantity: confirmedQty });
    }

    const updatedProduct: Product = { ...prod, stock: updatedStock };
    await saveProduct(updatedProduct);

    setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    applyDirectAddToCart(updatedProduct, stockResolutionState.requestedQty, whId);

    toast({
      title: "Inventario Físico Actualizado",
      description: `Se constató stock real de ${confirmedQty} unidades en bodega para ${prod.name}. Se añadieron ${stockResolutionState.requestedQty} uds al carrito.`,
    });

    setStockResolutionState(prev => ({ ...prev, isOpen: false }));
  };

  const handleAuthorizeNegativeSale = () => {
    if (!stockResolutionState.product) return;
    const prod = stockResolutionState.product;
    const whId = stockResolutionState.warehouseId;
    const qty = stockResolutionState.requestedQty;

    applyDirectAddToCart(prod, qty, whId, true /* allowNegative */);

    toast({
      title: "Venta sin Stock Autorizada",
      description: `Autorizada la venta de ${qty} unidades de ${prod.name} con saldo negativo temporal.`,
    });

    setStockResolutionState(prev => ({ ...prev, isOpen: false }));
  };

  const handleCoordinateTransfer = async () => {
    if (!stockResolutionState.product) return;
    const prod = stockResolutionState.product;
    const originWhId = stockResolutionState.selectedOriginWarehouseId;
    const destWhId = stockResolutionState.warehouseId;
    const qty = stockResolutionState.transferQtyInput;

    if (!originWhId || originWhId === destWhId) {
      toast({ title: "Error", description: "Selecciona una sucursal de origen distinta.", variant: "destructive" });
      return;
    }

    const transferMode = settings?.stockSettings?.interBranchTransferMode || 'auto_reserve_transfer';

    if (transferMode === 'auto_reserve_transfer') {
      try {
        // Asegurar que el producto activo esté registrado en la memoria de inventario
        if (prod) {
          await saveProduct(prod);
        }

        const transferId = await generateNewTransferId();
        const transferPayload: StockTransfer = {
          id: transferId,
          date: format(new Date(), 'yyyy-MM-dd'),
          originWarehouseId: originWhId,
          destinationWarehouseId: destWhId,
          items: [{
            sku: stockResolutionState.sku || prod.codes?.find(c => c.type === 'SKU')?.value || prod.id,
            name: prod.name,
            quantity: qty,
          }],
          status: 'Completado',
          notes: `Traslado automático desde TPV para venta inmediata (Solicitado: ${stockResolutionState.requestedQty} uds)`,
        };

        await transferStock(transferPayload);
        const updatedProducts = await getProducts();
        setProducts(updatedProducts);

        const updatedProd = updatedProducts.find(p => p.id === prod.id) || prod;
        applyDirectAddToCart(updatedProd, stockResolutionState.requestedQty, destWhId, true);

        toast({
          title: "Traslado entre Tiendas Registrado",
          description: `Comprobante ${transferId}: Trasladadas ${qty} unidades hacia este almacén. Producto añadido al carrito.`,
        });

        setStockResolutionState(prev => ({ ...prev, isOpen: false }));
      } catch (err: any) {
        toast({ title: "Error en Traslado", description: err.message || "No se pudo realizar el traslado.", variant: "destructive" });
      }
    } else if (transferMode === 'cross_docking_delivery') {
      applyDirectAddToCart(prod, stockResolutionState.requestedQty, originWhId);
      toast({
        title: "Despacho Cruzado Asignado",
        description: `El producto se despachará directamente desde la sucursal de origen para entrega al cliente.`,
      });
      setStockResolutionState(prev => ({ ...prev, isOpen: false }));
    } else {
      try {
        const transferId = await generateNewTransferId();
        const transferPayload: StockTransfer = {
          id: transferId,
          date: format(new Date(), 'yyyy-MM-dd'),
          originWarehouseId: originWhId,
          destinationWarehouseId: destWhId,
          items: [{
            sku: stockResolutionState.sku,
            name: prod.name,
            quantity: qty,
          }],
          status: 'Pendiente',
          notes: `Solicitud de traslado pendiente de aprobación desde TPV`,
        };
        await transferStock(transferPayload);
        toast({
          title: "Solicitud de Traslado Creada",
          description: `Solicitud ${transferId} generada. Pendiente de aprobación por encargado de bodega.`,
        });
        setStockResolutionState(prev => ({ ...prev, isOpen: false }));
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    }
  };

  const handleGeneratePurchaseOrderToSupplier = async () => {
    if (!stockResolutionState.product) return;
    const prod = stockResolutionState.product;
    const supplierId = stockResolutionState.selectedSupplierId || '1';
    const supplier = suppliers.find(s => s.id === supplierId) || suppliers[0];
    const orderQty = Math.max(1, stockResolutionState.poQtyInput);

    try {
      const orderId = await generateNewPurchaseOrderId();
      const primarySupplier = prod.suppliers?.find(s => s.isPrimary) || prod.suppliers?.[0];
      const cost = primarySupplier?.cost || 0;
      const total = (cost * orderQty).toFixed(2);

      const newOrder: PurchaseOrder = {
        order: orderId,
        date: format(new Date(), 'yyyy-MM-dd'),
        total: `Q${total}`,
        status: 'Pendiente',
        products: [{
          sku: stockResolutionState.sku,
          name: prod.name,
          qty: orderQty,
          cost,
        }],
      };

      await savePurchaseOrder(supplier?.id || '1', newOrder);

      toast({
        title: "Orden de Compra Generada",
        description: `Orden ${orderId} creada exitosamente para el proveedor ${supplier?.name || 'Proveedor'} (${orderQty} unidades).`,
      });

      setStockResolutionState(prev => ({ ...prev, isOpen: false }));
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "No se pudo generar la orden de compra.", variant: "destructive" });
    }
  };

  const handleOpenReservationFromStock = () => {
    if (!stockResolutionState.product) return;
    const prod = stockResolutionState.product;
    setStockResolutionState(prev => ({ ...prev, isOpen: false }));
    handleOpenReservationModal(prod, { stopPropagation: () => {} } as React.MouseEvent);
  };

  const handleAddToCart = (product: Product, quantityToAdd = 1) => {
    const sku = product.codes.find(c => c.type === 'SKU')?.value;
    if (!sku) {
        toast({ title: "Error", description: "El producto no tiene SKU.", variant: "destructive" });
        return;
    }

    const warehouse = warehouses.find(w => w.id.toString() === selectedWarehouseId);
    if (!warehouse) {
        toast({ title: "Error", description: "Selecciona un almacén válido.", variant: "destructive" });
        return;
    }

    const stockInSelectedWarehouse = product.stock.find(s => s.warehouseId.toString() === selectedWarehouseId)?.quantity || 0;
    const availableForSale = stockInSelectedWarehouse - (product.reservedStock || 0);

    const existingItemInCart = cart.find(item => item.sku === sku && item.warehouseId === selectedWarehouseId);
    const currentQtyInCart = existingItemInCart?.qty || 0;
    const requestedTotalQty = currentQtyInCart + quantityToAdd;

    // Si excede el stock disponible en esta tienda y no es servicio ni venta negativa pre-autorizada:
    if (!product.isService && requestedTotalQty > availableForSale && !existingItemInCart?.isNegativeStockAuthorized) {
        handleOpenStockResolutionModal(product, sku, requestedTotalQty, availableForSale, selectedWarehouseId, 'add_to_cart');
        return;
    }

    const finalQuantity = requestedTotalQty;
    const addedQty = quantityToAdd;

    const price = getProductPriceForTier(product, activePriceTier);

    if (existingItemInCart) {
        setCart(cart.map(item => item.sku === sku && item.warehouseId === selectedWarehouseId ? { ...item, qty: finalQuantity, price, prices: product.prices } : item));
    } else {
        const newItem: CartItem = { 
            sku, 
            name: product.name, 
            qty: addedQty,
            qtyDelivered: 0, 
            price, 
            warehouseId: selectedWarehouseId,
            warehouseName: warehouse.name,
            prices: product.prices,
        };
        setCart(prevCart => [...prevCart, newItem]);
    }

    setTimeout(() => {
        const inputRef = cartItemRefs.current.get(`${sku}-${selectedWarehouseId}`);
        inputRef?.select();
    }, 0);
  };

  /**
   * Envía un producto al carrito directamente desde una línea del historial / factura.
   * Si hay stock en la bodega/sucursal actual seleccionada, se añade directamente.
   * Si no hay stock libre en la bodega actual, revisa las otras sucursales/bodegas y avisa
   * con notificación clara que se requerirá un vale de traslado entre sucursales.
   * Si está agotado en todas las bodegas, emite alerta de agotado.
   */
  const handleAddHistoricalProductToCart = async (
    historicalItem: { sku: string; name: string; qty: number; price?: number },
    options: { silent?: boolean; batch?: boolean } = {}
  ): Promise<{ success: boolean; isTransfer?: boolean; reason?: string }> => {
    try {
      if (!options.batch) {
        setAddingHistoricalSku(historicalItem.sku);
      }

      // 1. Buscar en estado local de productos
      let product = products.find(
        p => p.codes.some(c => c.value?.trim().toUpperCase() === historicalItem.sku?.trim().toUpperCase()) ||
             p.id?.toLowerCase() === historicalItem.sku?.toLowerCase() ||
             p.name.trim().toLowerCase() === historicalItem.name.trim().toLowerCase()
      );

      // 2. Si no está en memoria, consultar la base de datos completa vía API
      if (!product) {
        try {
          let res = await fetch(`/api/products?search=${encodeURIComponent(historicalItem.sku)}&limit=5`);
          if (res.ok) {
            const data = await res.json();
            const items: Product[] = data.items || [];
            product = items.find(
              p => p.codes.some(c => c.value?.trim().toUpperCase() === historicalItem.sku?.trim().toUpperCase()) ||
                   p.id?.toLowerCase() === historicalItem.sku?.toLowerCase()
            ) || items[0];
          }

          if (!product && historicalItem.name) {
            res = await fetch(`/api/products?search=${encodeURIComponent(historicalItem.name.slice(0, 35))}&limit=5`);
            if (res.ok) {
              const data = await res.json();
              const items: Product[] = data.items || [];
              product = items.find(
                p => p.name.trim().toLowerCase() === historicalItem.name.trim().toLowerCase()
              ) || items[0];
            }
          }

          if (product) {
            setProducts(prev => prev.some(p => p.id === product!.id) ? prev : [...prev, product!]);
          }
        } catch (fetchErr) {
          console.error("Error consultando producto histórico:", fetchErr);
        }
      }

      if (!product) {
        if (!options.silent) {
          toast({
            title: "Producto no encontrado",
            description: `No se localizó "${historicalItem.name}" (${historicalItem.sku}) en el catálogo activo.`,
            variant: "destructive",
          });
        }
        return { success: false, reason: "not_found" };
      }

      const targetQty = Number(historicalItem.qty) > 0 ? Number(historicalItem.qty) : 1;
      const sku = product.codes.find(c => c.type === 'SKU')?.value || historicalItem.sku;
      const currentWh = warehouses.find(w => w.id.toString() === selectedWarehouseId.toString()) || warehouses[0];
      const currentWhId = currentWh ? currentWh.id.toString() : (selectedWarehouseId || '1');
      const currentWhName = currentWh?.name || 'Bodega Principal';

      // 3. Revisión de existencias multi-bodega / multi-sucursal
      const isService = Boolean(product.isService);
      const stockInCurrentWh = (product.stock.find(s => s.warehouseId.toString() === currentWhId)?.quantity || 0) - (product.reservedStock || 0);

      let targetWarehouseId = currentWhId;
      let targetWarehouseName = currentWhName;
      let isTransfer = false;
      let originWarehouseName = '';

      if (isService || stockInCurrentWh >= targetQty) {
        // Stock suficiente en la bodega actualmente activa
        targetWarehouseId = currentWhId;
        targetWarehouseName = currentWhName;
      } else if (stockInCurrentWh > 0) {
        // Hay stock parcial en bodega actual, pero verificamos si otra sucursal/bodega tiene la cantidad completa
        const otherWarehouses = product.stock
          .filter(s => s.warehouseId.toString() !== currentWhId && s.quantity > 0)
          .sort((a, b) => b.quantity - a.quantity);

        if (otherWarehouses.length > 0 && otherWarehouses[0].quantity >= targetQty) {
          // La otra sucursal/bodega tiene existencia completa
          const bestWh = otherWarehouses[0];
          targetWarehouseId = bestWh.warehouseId.toString();
          targetWarehouseName = bestWh.warehouseName || `Bodega #${bestWh.warehouseId}`;
          isTransfer = true;
          originWarehouseName = targetWarehouseName;
        } else {
          // Despachar desde la bodega actual con lo que hay disponible
          targetWarehouseId = currentWhId;
          targetWarehouseName = currentWhName;
        }
      } else {
        // CERO existencias en la bodega actual: buscar en otras bodegas / sucursales
        const otherWarehouses = product.stock
          .filter(s => s.warehouseId.toString() !== currentWhId && s.quantity > 0)
          .sort((a, b) => b.quantity - a.quantity);

        if (otherWarehouses.length > 0) {
          const bestWh = otherWarehouses[0];
          targetWarehouseId = bestWh.warehouseId.toString();
          targetWarehouseName = bestWh.warehouseName || `Bodega #${bestWh.warehouseId}`;
          isTransfer = true;
          originWarehouseName = targetWarehouseName;
        } else {
          // Agotado en todas las bodegas de la empresa
          if (!options.silent) {
            toast({
              title: "Producto Agotado en Todas las Sucursales",
              description: `"${product.name}" (${sku}) no tiene existencias en ${currentWhName} ni en las demás bodegas de la empresa.`,
              variant: "destructive",
            });
          }
          return { success: false, reason: "out_of_stock" };
        }
      }

      // 4. Determinar precio según tarifa del cliente o precio histórico
      const price = getProductPriceForTier(product, activePriceTier) || Number(historicalItem.price) || 0;

      // 5. Añadir al carrito
      setCart(prevCart => {
        const existingIndex = prevCart.findIndex(
          it => it.sku === sku && it.warehouseId.toString() === targetWarehouseId.toString()
        );
        if (existingIndex >= 0) {
          const updated = [...prevCart];
          const curr = updated[existingIndex];
          updated[existingIndex] = {
            ...curr,
            qty: curr.qty + targetQty,
            price: price || curr.price,
            prices: product!.prices,
          };
          return updated;
        } else {
          const newItem: CartItem = {
            sku,
            name: product!.name,
            qty: targetQty,
            qtyDelivered: 0,
            price,
            warehouseId: targetWarehouseId,
            warehouseName: targetWarehouseName,
            prices: product!.prices,
          };
          return [...prevCart, newItem];
        }
      });

      // 6. Alerta interactiva clara para el cajero
      if (!options.silent) {
        if (isTransfer) {
          toast({
            title: "🚚 Traslado Requerido entre Sucursales",
            description: `Sin existencias en ${currentWhName}. Se cargó "${product.name}" (${targetQty} ud.) desde ${originWarehouseName}. Se requerirá vale de traslado/entrega.`,
            className: "border-amber-500 bg-amber-50/95 text-amber-950 dark:bg-amber-950/80 dark:text-amber-100",
          });
        } else {
          toast({
            title: "Producto cargado al carrito",
            description: `"${product.name}" (${targetQty} ud.) agregado desde ${targetWarehouseName}.`,
          });
        }
      }

      return { success: true, isTransfer };
    } finally {
      if (!options.batch) {
        setAddingHistoricalSku(null);
      }
    }
  };

  // Integración de Búsqueda Global / Deep Linking para ventas directas
  const processedParamRef = useRef<string | null>(null);
  useEffect(() => {
    const addProdId = searchParams.get('addProdId');
    const urlSearch = searchParams.get('search');

    if (urlSearch && !searchTerm) {
      setSearchTerm(urlSearch);
    }

    if (addProdId && products.length > 0 && processedParamRef.current !== addProdId) {
      processedParamRef.current = addProdId;
      const targetProd = products.find(
        p => p.id === addProdId || p.codes.some(c => c.value === addProdId)
      );
      if (targetProd) {
        handleAddToCart(targetProd, 1);
        toast({
          title: "⚡ Producto cargado desde Búsqueda Global",
          description: `"${targetProd.name}" se agregó a la orden activa.`,
        });
      }
    }
  }, [searchParams, products]);

  /**
   * Carga una factura histórica completa al carrito con validación multi-bodega y aviso de traslados.
   */
  const handleAddWholeInvoiceToCart = async (purchase: Purchase) => {
    if (!purchase.products || purchase.products.length === 0) {
      toast({
        title: "Factura sin productos",
        description: "Esta factura no contiene líneas registradas.",
        variant: "destructive",
      });
      return;
    }

    setAddingHistoricalSku(`invoice-${purchase.invoice}`);
    try {
      let added = 0;
      let transfers = 0;
      let outOfStock = 0;
      let notFound = 0;

      for (const item of purchase.products) {
        const res = await handleAddHistoricalProductToCart(item, { silent: true, batch: true });
        if (res.success) {
          added++;
          if (res.isTransfer) transfers++;
        } else if (res.reason === "out_of_stock") {
          outOfStock++;
        } else {
          notFound++;
        }
      }

      setHistoryDialogOpen(false);

      if (added > 0) {
        let message = `Se cargaron ${added} producto(s) de la Factura #${purchase.invoice} al carrito.`;
        if (transfers > 0) {
          message += ` ⚠️ ${transfers} producto(s) requieren traslado entre sucursales.`;
        }
        if (outOfStock > 0) {
          message += ` (${outOfStock} sin stock en ninguna sucursal).`;
        }
        toast({
          title: transfers > 0 ? "🚚 Factura cargada con traslados" : "Factura cargada al carrito",
          description: message,
          className: transfers > 0 ? "border-amber-500 bg-amber-50/95 text-amber-950 dark:bg-amber-950/80 dark:text-amber-100" : undefined,
        });
      } else {
        toast({
          title: "No se pudieron agregar productos",
          description: "Los artículos de esta factura están agotados en todas las sucursales o no están disponibles.",
          variant: "destructive",
        });
      }
    } finally {
      setAddingHistoricalSku(null);
    }
  };
    
  const handleRemoveCartItem = (sku: string, warehouseId: string) => {
    setCart(prev => prev.filter(item => !(item.sku === sku && item.warehouseId === warehouseId)));
    toast({
      title: "Producto Eliminado",
      description: "El artículo ha sido removido del carrito de venta.",
    });
  };

  const handleUpdateCartItem = (sku: string, warehouseId: string, field: 'qty' | 'price', value: number) => {
    const product = products.find(p => p.codes.some(c => c.value === sku));
    if (!product && !sku.startsWith('GEN-')) return;
    
    if (field === 'qty') {
        if (value <= 0 || isNaN(value)) {
            setCart(prev => prev.filter(item => !(item.sku === sku && item.warehouseId === warehouseId)));
            toast({
              title: "Producto Eliminado",
              description: "El artículo ha sido removido del carrito de venta.",
            });
            return;
        }

        let newQuantity = Math.max(1, Math.floor(value));

        if (product && !product.isService) {
            const stockAtWarehouse = (product.stock.find(s => s.warehouseId.toString() === warehouseId)?.quantity || 0) - (product.reservedStock || 0);
            const cartItem = cart.find(item => item.sku === sku && item.warehouseId === warehouseId);
            if (newQuantity > stockAtWarehouse && !cartItem?.isNegativeStockAuthorized) {
                handleOpenStockResolutionModal(product, sku, newQuantity, stockAtWarehouse, warehouseId, 'update_qty');
                return;
            }
        }
        setCart(cart.map(item => (item.sku === sku && item.warehouseId === warehouseId) ? { ...item, qty: newQuantity } : item));
    } else { // 'price'
        if (product) {
          const primarySupplier = product.suppliers.find(s => s.isPrimary);
          const cost = primarySupplier?.cost || 0;
          const taxRate = (product.tax?.rate || 0) / 100;
          const minPrice = cost * (1 + taxRate);
          
          if (value < minPrice) {
              toast({ title: 'Precio no permitido', description: `El precio no puede ser inferior al costo más impuestos (Mínimo: Q${minPrice.toFixed(2)}).`, variant: 'destructive' });
              setCart(cart.map(item => (item.sku === sku && item.warehouseId === warehouseId) ? { ...item, price: minPrice } : item));
          } else {
              setCart(cart.map(item => (item.sku === sku && item.warehouseId === warehouseId) ? { ...item, price: value } : item));
          }
        } else {
             setCart(cart.map(item => (item.sku === sku && item.warehouseId === warehouseId) ? { ...item, price: value } : item));
        }
    }
  };

  const handleCartQtyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
          productSearchRef.current?.focus();
          productSearchRef.current?.select();
      }
  };

  const handleClearCart = () => {
    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
    toast({
        title: "Carrito Vaciado",
        description: "La venta ha sido cancelada y el carrito está listo para un nuevo cliente.",
    });
  };
  
  const handleOpenCalculator = (itemSku: string, itemWarehouseId: string, field: 'qty' | 'price', initialValue: number) => {
      setCalculatorContext({ itemSku, itemWarehouseId, field, initialValue });
      setIsCalculatorOpen(true);
  };

  const handleCalculatorResult = (result: number) => {
      if (calculatorContext) {
          handleUpdateCartItem(calculatorContext.itemSku, calculatorContext.itemWarehouseId, calculatorContext.field, result);
      }
      setIsCalculatorOpen(false);
      setCalculatorContext(null);
  };

  const triggerPrint = async (type: 'sale' | 'reservation') => {
      const ref = type === 'sale' ? printableReceiptRef : printableReservationReceiptRef;
      const targetElement = ref.current;
      const profile = getChannelPrintProfile('ticket_tpv');

      if (!profile.enabled) {
          if (type === 'sale') setReceiptData(null);
          if (type === 'reservation') setReservationReceiptData(null);
          return;
      }

      if (targetElement || (type === 'sale' && receiptData)) {
          try {
              const result = await executePrintJob({
                  channel: 'ticket_tpv',
                  element: targetElement,
                  receiptData: type === 'sale' ? receiptData : null,
              });
              if (result.fallbackUsed) {
                  toast({
                      title: 'Impresión con método de respaldo',
                      description: result.message,
                  });
              } else if (!result.ok) {
                  toast({
                      title: 'Error de impresión',
                      description: result.message,
                      variant: 'destructive',
                  });
              }
          } catch (err) {
              toast({
                  title: 'No se pudo imprimir el comprobante',
                  description: err instanceof Error ? err.message : 'Verifica la configuración de impresora en Ajustes de Terminal.',
                  variant: 'destructive',
              });
          } finally {
              if (type === 'sale') setReceiptData(null);
              if (type === 'reservation') setReservationReceiptData(null);
          }
      }
  };
  
  const handleSaveSale = async (type: 'credit' | 'delivery_payment' | 'pending') => {
    const { generateNewInvoiceId, sellStock, addPurchaseToHistory, saveOrder, generateNewOrderId } = await import('@/lib/servicios');
    if (!hasAssignedWorkstation) {
      toast({
        title: "Equipo sin terminal asignada",
        description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para registrar ventas.",
        variant: "destructive"
      });
      return;
    }

    if (cart.length === 0) {
        toast({ title: "Carrito vacío", description: "Añade productos para guardar la venta.", variant: "destructive" });
        return;
    }

    if (!canTerminalSell) {
      toast({
        title: "Terminal no autorizada para ventas",
        description: `La terminal '${currentTerminal?.name || 'Actual'}' está clasificada como '${currentTerminal?.terminalType || 'Operativa'}' y no tiene autorización para emitir ventas. Seleccione una terminal TPV o Caja en la cabecera.`,
        variant: "destructive"
      });
      return;
    }

    let saleStatus: Purchase['status'] = 'Pendiente de Pago';
    let notes = '';

    // 1. Evaluación Estricta de Crédito y Liquidez de Sucursal
    const { getCashRegisterMovements } = await import('@/lib/cash-register-service');
    const branchMovements = await getCashRegisterMovements();
    const branchCash = branchMovements
      .filter(m => m.branchId === selectedBranchId || m.branchId === '1')
      .reduce((sum, m) => sum + (m.ingreso - m.egreso), 0);

    const { getAllInvoices } = await import('@/lib/customer-service');
    const allInvoices = await getAllInvoices();
    const branchReceivables = allInvoices
      .filter((inv: any) => (inv.remaining || 0) > 0 && inv.status !== 'Pagado' && inv.status !== 'Anulado')
      .reduce((sum: number, inv: any) => sum + (inv.remaining || 0), 0);

    const creditEval = evaluateCreditTransaction({
      customer: selectedCustomer,
      cartTotal: cartTotal,
      branchCashBalance: branchCash,
      branchReceivablesTotal: branchReceivables,
      settings: settings?.creditSettings,
    });

    const policy = settings?.creditSettings?.policyOnLimitOrOverdue || 'allow_cash_only';

    if (type === 'credit') {
      if (!creditEval.canGrantCredit) {
        setIsFinishSaleDialogOpen(false);
        setCreditBlockModal({
          isOpen: true,
          evaluation: creditEval,
          attemptedType: type,
        });
        return;
      }
      notes = 'Venta al crédito.';
      saleStatus = 'Pendiente de Pago';
    } else if (policy === 'block_all_sales' && (creditEval.status === 'blocked_overdue' || creditEval.status === 'blocked_limit_exceeded')) {
      // Bloqueo total configurado por el administrador
      setIsFinishSaleDialogOpen(false);
      setCreditBlockModal({
        isOpen: true,
        evaluation: creditEval,
        attemptedType: type,
      });
      return;
    } else if (type === 'delivery_payment') {
      notes = 'Pago en obra.';
      saleStatus = 'Pago en Obra';
    } else { // 'pending'
      notes = 'Venta pendiente de cobro en caja.';
      saleStatus = 'Pendiente de Pago';
    }
    
    const invoiceId = await generateNewInvoiceId(selectedTerminalId);
    
    const itemsByWarehouse: Record<string, OrderProduct[]> = {};
    for (const item of cart) {
        if (!itemsByWarehouse[item.warehouseId]) itemsByWarehouse[item.warehouseId] = [];
        itemsByWarehouse[item.warehouseId].push(item);
    }

    for (const warehouseId in itemsByWarehouse) {
        if(warehouseId === 'N/A') continue;
        await sellStock(itemsByWarehouse[warehouseId], invoiceId, parseInt(warehouseId));
    }
    
    const purchase: Omit<Purchase, 'products'> & { products: PurchaseProduct[] } = {
        invoice: invoiceId,
        date: new Date().toISOString().split('T')[0],
        total: `Q${cartTotal.toFixed(2)}`,
        status: saleStatus,
        notes: notes,
        products: cart.map(item => ({ sku: item.sku, name: item.name, qty: item.qty, price: item.price })),
        dueDate: hasCredit ? new Date(Date.now() + (parseInt(selectedCustomer.creditTerms) || 0) * 24 * 60 * 60 * 1000).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        branchId: selectedBranchId,
        terminalId: selectedTerminalId,
        sellerName: user?.name || currentUser.name || 'Joel Eliseo',
    };
    
    await addPurchaseToHistory(selectedCustomer.id, purchase);

    if (type === 'delivery_payment') {
        const newOrder: Order = {
            id: await generateNewOrderId(),
            date: new Date().toISOString().split('T')[0],
            status: 'Listo para Entrega',
            total: `Q${cartTotal.toFixed(2)}`,
            products: cart,
            invoiceId: invoiceId,
            notes: `Proviene de la venta TPV ${invoiceId} (Pago en obra).`
        };
        await saveOrder(selectedCustomer.id, newOrder);
        toast({ title: "Venta y Pedido Creados", description: `Se generó la factura ${invoiceId} y el pedido ${newOrder.id}.`});
    } else {
        toast({ title: "Venta Guardada", description: `La venta ${invoiceId} ha sido registrada.`});
    }

    const branchInfo = branches.find(b => b.id.toString() === selectedBranchId);
    setReceiptData({
        cart: cart, total: cartTotal, customer: selectedCustomer, companyInfo: companyInfo!, branchInfo: branchInfo,
        invoiceId: invoiceId, paymentMethod: type === 'credit' ? 'Crédito' : 'Pendiente',
    });
    
    setTimeout(() => triggerPrint('sale'), 100);

    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
    setIsFinishSaleDialogOpen(false);
  };
  
  const handleCashSale = async () => {
    const { generateNewInvoiceId, sellStock, addPurchaseToHistory } = await import('@/lib/servicios');
    if (!hasAssignedWorkstation) {
      toast({
        title: "Equipo sin terminal asignada",
        description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para cobrar.",
        variant: "destructive"
      });
      return;
    }

    if (cart.length === 0) {
        toast({ title: "Carrito vacío", description: "Añade productos para cobrar.", variant: "destructive" });
        return;
    }

    if (!canTerminalSell) {
      toast({
        title: "Terminal no autorizada para ventas",
        description: `La terminal '${currentTerminal?.name || 'Actual'}' está clasificada como '${currentTerminal?.terminalType || 'Operativa'}' y no tiene autorización para emitir ventas. Seleccione una terminal TPV o Caja en la cabecera.`,
        variant: "destructive"
      });
      return;
    }

    const policy = settings?.creditSettings?.policyOnLimitOrOverdue || 'allow_cash_only';
    if (policy === 'block_all_sales' && selectedCustomerId !== '0') {
      const { getCashRegisterMovements } = await import('@/lib/cash-register-service');
      const branchMovements = await getCashRegisterMovements();
      const branchCash = branchMovements
        .filter(m => m.branchId === selectedBranchId || m.branchId === '1')
        .reduce((sum, m) => sum + (m.ingreso - m.egreso), 0);
      const { getAllInvoices } = await import('@/lib/customer-service');
      const allInvoices = await getAllInvoices();
      const branchReceivables = allInvoices
        .filter((inv: any) => (inv.remaining || 0) > 0 && inv.status !== 'Pagado' && inv.status !== 'Anulado')
        .reduce((sum: number, inv: any) => sum + (inv.remaining || 0), 0);
      const evalDirect = evaluateCreditTransaction({
        customer: selectedCustomer,
        cartTotal: cartTotal,
        branchCashBalance: branchCash,
        branchReceivablesTotal: branchReceivables,
        settings: settings?.creditSettings,
      });
      if (evalDirect.status === 'blocked_overdue' || evalDirect.status === 'blocked_limit_exceeded') {
        setIsFinishSaleDialogOpen(false);
        setCreditBlockModal({
          isOpen: true,
          evaluation: evalDirect,
          attemptedType: 'pending',
        });
        return;
      }
    }

    const invoiceId = await generateNewInvoiceId(selectedTerminalId);

    const itemsByWarehouse: Record<string, OrderProduct[]> = {};
    for (const item of cart) {
        if (!itemsByWarehouse[item.warehouseId]) itemsByWarehouse[item.warehouseId] = [];
        itemsByWarehouse[item.warehouseId].push(item);
    }
    
    for (const warehouseId in itemsByWarehouse) {
        if(warehouseId === 'N/A') continue;
        await sellStock(itemsByWarehouse[warehouseId], invoiceId, parseInt(warehouseId));
    }
    
    const purchase: Omit<Purchase, 'products'> & { products: PurchaseProduct[] } = {
        invoice: invoiceId,
        date: new Date().toISOString().split('T')[0],
        total: `Q${cartTotal.toFixed(2)}`,
        status: 'Pagado',
        notes: 'Venta cobrada en terminal.',
        products: cart.map(item => ({ sku: item.sku, name: item.name, qty: item.qty, price: item.price })),
        branchId: selectedBranchId,
        terminalId: selectedTerminalId,
        sellerName: user?.name || currentUser.name || 'Joel Eliseo',
    };
    
    await addPurchaseToHistory(selectedCustomer.id, purchase);

    const branchInfo = branches.find(b => b.id.toString() === selectedBranchId);
    setReceiptData({
        cart: cart, total: cartTotal, customer: selectedCustomer, companyInfo: companyInfo!, branchInfo: branchInfo,
        invoiceId: invoiceId, paymentMethod: 'Efectivo',
    });
    
    setTimeout(() => triggerPrint('sale'), 100);

    await addCashRegisterMovement({
        id: Date.now(),
        fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
        tipo: 'Venta',
        concepto: `Venta TPV - Factura ${invoiceId} a ${selectedCustomer.name}`,
        ingreso: cartTotal,
        egreso: 0,
        branchId: selectedBranchId,
        terminalId: selectedTerminalId,
        paymentMethod: "Efectivo"
    });

    toast({ title: "Venta Cobrada", description: `La venta ${invoiceId} ha sido registrada y el pago ingresado en caja.`});
    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
    setIsFinishSaleDialogOpen(false);
  };


  const handleCreateOrder = () => {
     if (!hasAssignedWorkstation) {
        toast({
          title: "Equipo sin terminal asignada",
          description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para crear pedidos.",
          variant: "destructive"
        });
        return;
     }
     if (cart.length === 0 || selectedCustomer.id === "0") {
        toast({ title: "Error", description: "Selecciona un cliente y añade productos para crear un pedido.", variant: "destructive" });
        return;
    }
    setIsAddressModalOpen(true);
  };

  const confirmSaveOrder = async () => {
    const { saveOrder, generateNewOrderId, saveCustomer } = await import('@/lib/servicios');

    let deliveryAddress: Address | undefined;
    let finalCustomer = selectedCustomer;
    
    if (isAddingNewAddress) {
        if (!newAddress.street || !newAddress.city) {
            toast({ title: "Error", description: "Completa la nueva dirección.", variant: "destructive" });
            return;
        }
        const newAddressObject: Address = {
            id: Date.now(),
            ...newAddress,
            isPrimary: finalCustomer.addresses.length === 0,
        };
        finalCustomer.addresses.push(newAddressObject);
        deliveryAddress = newAddressObject;
        await saveCustomer(finalCustomer);
    } else {
        deliveryAddress = finalCustomer.addresses.find(a => a.id.toString() === selectedDeliveryAddressId);
    }

    if (!deliveryAddress) {
        toast({ title: "Error", description: "Por favor, selecciona o añade una dirección de entrega.", variant: "destructive" });
        return;
    }

    const newOrder: Order = {
      id: await generateNewOrderId(),
      date: new Date().toISOString().split('T')[0],
      status: 'En Preparación',
      total: `Q${cartTotal.toFixed(2)}`,
      products: cart,
      deliveryAddress,
    };

    await saveOrder(selectedCustomer.id, newOrder);
    toast({ title: "Pedido Guardado", description: `Se ha creado el pedido ${newOrder.id}.`});
    
    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
    setIsAddressModalOpen(false);
    setIsAddingNewAddress(false);
    setNewAddress({ street: '', city: '' });
  };


  const handleSaveAsQuote = async () => {
     const { saveQuote, generateNewQuoteId } = await import('@/lib/servicios');
     if (!hasAssignedWorkstation) {
        toast({
          title: "Equipo sin terminal asignada",
          description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para generar presupuestos.",
          variant: "destructive"
        });
        return;
     }
     if (cart.length === 0 || selectedCustomer.id === "0") {
        toast({ title: "Error", description: "Selecciona un cliente y añade productos para crear un presupuesto.", variant: "destructive" });
        return;
    }
     const newQuote: Quote = {
      id: await generateNewQuoteId(),
      date: new Date().toISOString().split('T')[0],
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days expiry
      status: 'Borrador',
      total: `Q${cartTotal.toFixed(2)}`,
      products: cart as QuoteProduct[],
    };
    await saveQuote(selectedCustomer.id, newQuote);
    toast({ title: "Presupuesto Guardado", description: `Se ha creado el presupuesto ${newQuote.id}.`});
    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
  }

  const canResumeSale = (sale: ParkedSale): boolean => {
    const policy = posSettings?.parkedSalesResumePolicy || 'all_sellers';
    if (policy === 'all_sellers') return true;
    const isSupervisorUser = userRole === 'Admin' || userRole === 'Gerente General' || userRole === 'Gerente de Ventas';
    if (isSupervisorUser) return true;
    const currentName = user?.name || '';
    const currentId = user?.id || '';
    if (sale.salespersonId && currentId && sale.salespersonId === currentId) return true;
    if (sale.salespersonName && currentName && sale.salespersonName.toLowerCase() === currentName.toLowerCase()) return true;
    return false;
  };

  const handleParkSale = async () => {
    if (!hasAssignedWorkstation) {
      toast({
        title: "Equipo sin terminal asignada",
        description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para aparcar ventas.",
        variant: "destructive"
      });
      return;
    }

    if (cart.length === 0) {
      toast({ title: "Carrito vacío", description: "Añade productos para aparcar la venta.", variant: "destructive" });
      return;
    }

    const currentBranch = branches.find(b => b.id.toString() === selectedBranchId);
    const currentTerminal = filteredTerminals.find(t => t.id.toString() === selectedTerminalId);
    const salespersonName = user?.name || 'Joel Eliseo';

    const saleToPark: Omit<ParkedSale, 'id' | 'timestamp'> = {
        customerId: selectedCustomerId,
        customerName: selectedCustomer.name,
        salespersonName: salespersonName,
        salespersonId: user?.id,
        branchId: selectedBranchId,
        branchName: currentBranch?.name || 'Casa Matriz',
        terminalId: selectedTerminalId,
        terminalName: currentTerminal?.name || 'Terminal Principal',
        cart: cart,
        total: cartTotal,
    };

    await saveParkedSale(saleToPark);
    toast({ 
      title: "Venta Aparcada", 
      description: `La venta para ${selectedCustomer.name} ha sido guardada por ${salespersonName}.`
    });
    setCart([]);
    setSelectedCustomerId(defaultCustomer.id);
    await loadParkedSales();
  };
  
  const handleResumeSale = async (sale: ParkedSale) => {
    if (!canResumeSale(sale)) {
      toast({
        title: "Venta Restringida",
        description: `Esta venta fue aparcada por "${sale.salespersonName}". La configuración actual de la empresa solo permite que el autor o un supervisor retome la venta.`,
        variant: "destructive"
      });
      return;
    }
    if (cart.length > 0) {
        const confirm = window.confirm("Tienes una venta en curso. ¿Estás seguro que quieres descartarla y retomar la venta aparcada?");
        if (!confirm) return;
    }
    setSelectedCustomerId(sale.customerId);
    const resumedCart: CartItem[] = (sale.cart || []).map((item: any) => ({
        ...item,
        warehouseId: item.warehouseId || selectedWarehouseId,
        warehouseName: item.warehouseName || (warehouses.find(w => w.id.toString() === (item.warehouseId || selectedWarehouseId))?.name || 'Almacén'),
    }));
    setCart(resumedCart);
    await deleteParkedSale(sale.id);
    toast({ title: "Venta Retomada", description: `Se ha cargado la venta de ${sale.customerName} aparcada por ${sale.salespersonName}.` });
    setParkedSalesDialogOpen(false);
    await loadParkedSales();
  };

  const handleResumeQuote = (quote: QuoteWithCustomer) => {
    if (cart.length > 0) {
      const confirm = window.confirm("Tienes una venta en curso. ¿Deseas descartarla y cargar este presupuesto al carrito?");
      if (!confirm) return;
    }
    const targetCust = customers.find(c => c.id === quote.customerId);
    if (targetCust) {
      setSelectedCustomerId(targetCust.id);
    }
    const defaultWhId = filteredWarehouses[0]?.id?.toString() || selectedWarehouseId || '1';
    const resumedCart: CartItem[] = (quote.products || []).map((p: any) => {
      const qty = typeof p.qty === 'number' ? p.qty : (typeof p.quantity === 'number' ? p.quantity : 1);
      const price = typeof p.price === 'number' ? p.price : (parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0);
      const whId = p.warehouseId ? p.warehouseId.toString() : defaultWhId;
      const whName = warehouses.find(w => w.id.toString() === whId)?.name || 'Sala de Ventas';
      return {
        sku: p.sku || p.id || '',
        name: p.name || 'Producto cotizado',
        qty: qty,
        qtyDelivered: 0,
        price: price,
        warehouseId: whId,
        warehouseName: whName,
        taxRate: 0.12,
        cost: p.cost || 0,
        total: price * qty,
      };
    });
    setCart(resumedCart);
    setParkedSalesDialogOpen(false);
    toast({
      title: "Presupuesto Recuperado",
      description: `Se cargó el presupuesto ${quote.id} (${quote.customerName}) con ${resumedCart.length} productos al carrito.`,
    });
  };

  const handleResumeInvoiceToCart = (invoice: InvoiceWithCustomerAndBalance) => {
    if (cart.length > 0) {
      const confirm = window.confirm("Tienes una venta en curso. ¿Deseas descartarla y clonar esta factura al carrito para una nueva emisión?");
      if (!confirm) return;
    }
    const targetCust = customers.find(c => c.id === invoice.customerId);
    if (targetCust) {
      setSelectedCustomerId(targetCust.id);
    }
    const defaultWhId = filteredWarehouses[0]?.id?.toString() || selectedWarehouseId || '1';
    const resumedCart: CartItem[] = (invoice.products || []).map((p: any) => {
      const qty = typeof p.qty === 'number' ? p.qty : 1;
      const price = typeof p.price === 'number' ? p.price : (parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0);
      const whId = defaultWhId;
      const whName = warehouses.find(w => w.id.toString() === whId)?.name || 'Sala de Ventas';
      return {
        sku: p.sku || '',
        name: p.name || 'Producto',
        qty: qty,
        qtyDelivered: 0,
        price: price,
        warehouseId: whId,
        warehouseName: whName,
        taxRate: 0.12,
        cost: 0,
        total: price * qty,
      };
    });
    setCart(resumedCart);
    setParkedSalesDialogOpen(false);
    toast({
      title: "Venta Recuperada al Carrito",
      description: `Se cargaron ${resumedCart.length} productos de la factura ${invoice.invoice} para nueva venta.`,
    });
  };

  const handleReprintInvoice = (invoice: InvoiceWithCustomerAndBalance) => {
    const currentBranch = branches.find(b => b.id.toString() === selectedBranchId) || branches[0];
    const customer = customers.find(c => c.id === invoice.customerId) || {
      id: invoice.customerId || '0',
      name: invoice.customerName || 'Cliente General',
      nit: 'C/F',
      address: 'Ciudad',
      phone: '',
      type: 'Individual' as const,
      email: '',
      contactPerson: '',
      balance: 0,
      creditLimit: 0,
      creditTerms: '0',
      notes: '',
      priceTierId: 1,
    };
    const invProducts: OrderProduct[] = (invoice.products || []).map((p: any) => ({
      sku: p.sku || '',
      name: p.name || 'Producto',
      qty: typeof p.qty === 'number' ? p.qty : 1,
      qtyDelivered: typeof p.qtyDelivered === 'number' ? p.qtyDelivered : (typeof p.qty === 'number' ? p.qty : 1),
      price: typeof p.price === 'number' ? p.price : (parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0),
      warehouseId: 1,
    }));
    const totalNum = typeof invoice.total === 'number' 
      ? invoice.total 
      : (parseFloat(String(invoice.total).replace(/[^0-9.]/g, '')) || 0);

    setReceiptData({
      cart: invProducts,
      total: totalNum,
      customer: customer as any,
      companyInfo: companyInfo!,
      branchInfo: currentBranch,
      invoiceId: invoice.invoice,
      paymentMethod: invoice.status === 'Pagado' ? 'Efectivo' : invoice.status === 'Pendiente de Pago' ? 'Pendiente' : 'Crédito',
    });

    setTimeout(() => triggerPrint('sale'), 150);
    toast({
      title: "Reimprimiendo Comprobante",
      description: `Generando ticket para la factura ${invoice.invoice}...`,
    });
  };

  const handleResumeOrderToCart = (order: OrderWithCustomer) => {
    if (cart.length > 0) {
      const confirm = window.confirm("Tienes una venta en curso. ¿Deseas descartarla y cargar este pedido al carrito?");
      if (!confirm) return;
    }
    const targetCust = customers.find(c => c.id === order.customerId);
    if (targetCust) {
      setSelectedCustomerId(targetCust.id);
    }
    const defaultWhId = filteredWarehouses[0]?.id?.toString() || selectedWarehouseId || '1';
    const resumedCart: CartItem[] = (order.products || []).map((p: any) => ({
      sku: p.sku || '',
      name: p.name || 'Producto',
      qty: p.qty || 1,
      qtyDelivered: p.qtyDelivered || 0,
      price: typeof p.price === 'number' ? p.price : (parseFloat(String(p.price).replace(/[^0-9.]/g, '')) || 0),
      warehouseId: p.warehouseId ? p.warehouseId.toString() : defaultWhId,
      warehouseName: warehouses.find(w => w.id.toString() === (p.warehouseId ? p.warehouseId.toString() : defaultWhId))?.name || 'Sala de Ventas',
      taxRate: 0.12,
      cost: 0,
      total: (typeof p.price === 'number' ? p.price : 0) * (p.qty || 1),
    }));
    setCart(resumedCart);
    setParkedSalesDialogOpen(false);
    toast({
      title: "Pedido Cargado al Carrito",
      description: `Se cargó el pedido ${order.id} (${order.customerName}) con ${resumedCart.length} ítems.`,
    });
  };

  const handleUpdateQuoteStatus = async (quote: QuoteWithCustomer, newStatus: string) => {
    try {
      const { saveQuote } = await import('@/lib/servicios');
      const updatedQuote = { ...quote, status: newStatus as any };
      await saveQuote(quote.customerId, updatedQuote);
      setSelectedDetailTransaction(prev => prev ? { ...prev, data: { ...prev.data, status: newStatus } } : null);
      setQuotesList(prev => prev.map(q => q.id === quote.id ? { ...q, status: newStatus as any } : q));
      toast({
        title: "Estado de Presupuesto Actualizado",
        description: `El presupuesto ${quote.id} cambió a "${newStatus}".`,
      });
    } catch (err) {
      console.error("Error actualizando estado del presupuesto:", err);
      toast({ title: "Error", description: "No se pudo actualizar el estado del presupuesto.", variant: "destructive" });
    }
  };

  const handleUpdateOrderStatus = async (order: OrderWithCustomer, newStatus: string) => {
    try {
      const { saveOrder } = await import('@/lib/servicios');
      const updatedOrder = { ...order, status: newStatus as any };
      await saveOrder(order.customerId, updatedOrder);
      setSelectedDetailTransaction(prev => prev ? { ...prev, data: { ...prev.data, status: newStatus } } : null);
      setOrdersList(prev => prev.map(o => o.id === order.id ? { ...o, status: newStatus as any } : o));
      toast({
        title: "Estado de Pedido Actualizado",
        description: `El pedido ${order.id} cambió a "${newStatus}".`,
      });
    } catch (err) {
      console.error("Error actualizando estado del pedido:", err);
      toast({ title: "Error", description: "No se pudo actualizar el estado del pedido.", variant: "destructive" });
    }
  };

  const handleDeleteParkedSale = async (saleId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const confirm = window.confirm("¿Estás seguro de que deseas eliminar esta venta aparcada?");
    if (!confirm) return;
    await deleteParkedSale(saleId);
    toast({ title: "Venta Aparcada Eliminada", description: "La venta ha sido removida." });
    await loadTransactionsData();
  };

  const handleShowProductDetail = (product: Product, e: React.MouseEvent) => {
    e.stopPropagation(); // Evita que se añada al carrito
    setSelectedProductForDetail(product);
    setSelectedDetailImageIndex(0);
    setStockModalFilterText('');
    const hasAvailable = (product.stock || []).some(s => s.quantity > 0);
    setStockModalOnlyAvailable(hasAvailable);
    setProductDetailModalOpen(true);
  }
  
  const handleProductCreated = (newProduct: Product) => {
    setProducts(prev => [...prev, newProduct]); // Update local state
    handleAddToCart(newProduct);
    setIsNewProductModalOpen(false);
  };
  
  const handleConfirmGenericLine = () => {
    const { description, qty, price } = genericLineData;
    if (!description || !qty || parseInt(qty) <= 0 || !price || parseFloat(price) < 0) {
        toast({ title: "Datos incompletos o inválidos", description: "Todos los campos son requeridos y los números deben ser positivos.", variant: "destructive" });
        return;
    }

    const newItem: CartItem = {
        sku: `GEN-${Date.now()}`,
        name: description,
        qty: parseInt(qty, 10),
        price: parseFloat(price),
        qtyDelivered: 0,
        warehouseId: 'N/A',
        warehouseName: 'Genérico'
    };

    setCart(prev => [...prev, newItem]);
    setIsGenericLineModalOpen(false);
    setGenericLineData({ description: '', qty: '1', price: '' });
  };
  
  const handleOpenReservationModal = (product: Product, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canCreateReservation) {
        toast({ title: "Sin Permiso", description: "Tu rol no tiene permiso para crear apartados o encargos.", variant: "destructive" });
        return;
    }
    if(selectedCustomerId === '0') {
        toast({ title: "Seleccione un Cliente", description: "Debe seleccionar un cliente antes de crear un apartado o encargo.", variant: "destructive" });
        return;
    }
    
    const stockInSelectedWarehouse = product.stock.find(s => s.warehouseId.toString() === selectedWarehouseId)?.quantity || 0;
    const price = getProductPriceForTier(product, activePriceTier);
    const initialType = stockInSelectedWarehouse > 0 ? 'apartado' : 'encargo';

    const minAdvancePct = initialType === 'apartado'
        ? (settings?.reservationSettings?.apartadoMinAdvancePercentage ?? 20)
        : (settings?.reservationSettings?.encargoMinAdvancePercentage ?? 50);
    const suggestedAdvance = ((1 * price) * minAdvancePct) / 100;

    setReservationState({
        product,
        type: initialType,
        quantity: 1,
        price,
        advancePayment: Math.round(suggestedAdvance * 100) / 100
    });
    setIsReservationModalOpen(true);
  };

  const handleConfirmReservation = async () => {
    if (!hasAssignedWorkstation) {
      toast({
        title: "Equipo sin terminal asignada",
        description: "Este equipo físico no tiene una terminal asignada. Configure la terminal de este equipo en Ajustes para registrar apartados o encargos.",
        variant: "destructive"
      });
      return;
    }

    if (!reservationState || !reservationState.product) return;
    const { product, type, quantity, price, advancePayment } = reservationState;

    if (quantity <= 0) {
        toast({ title: "Cantidad inválida", variant: "destructive" });
        return;
    }

    const totalAmount = quantity * price;
    const minAdvancePct = type === 'apartado'
        ? (settings?.reservationSettings?.apartadoMinAdvancePercentage ?? 20)
        : (settings?.reservationSettings?.encargoMinAdvancePercentage ?? 50);
    const minRequiredAdvance = (totalAmount * minAdvancePct) / 100;

    if (advancePayment < minRequiredAdvance) {
        toast({
            title: "Anticipo Insuficiente",
            description: `El ${type === 'apartado' ? 'apartado' : 'encargo'} requiere un anticipo mínimo del ${minAdvancePct}% (Q${minRequiredAdvance.toFixed(2)}).`,
            variant: "destructive"
        });
        return;
    }
    
    const sku = product.codes.find(c => c.type === 'SKU')?.value || `prod-${product.id}`;
    const holdDays = settings?.reservationSettings?.apartadoMaxHoldDays ?? 30;
    const leadDays = settings?.reservationSettings?.encargoDefaultLeadDays ?? 7;

    const newReservation: Omit<Reservation, 'id'> = {
        type: type,
        customerId: selectedCustomerId,
        date: new Date().toISOString().split('T')[0],
        expiryDate: type === 'apartado' ? addDays(new Date(), holdDays).toISOString().split('T')[0] : undefined,
        status: type === 'apartado' ? 'Pendiente' : 'Esperando Surtido',
        products: [{ sku, name: product.name, qty: quantity, price }],
        totalAmount,
        advancePayment,
        remainingBalance: totalAmount - advancePayment,
        warehouseId: selectedWarehouseId,
        notes: type === 'apartado'
            ? `Apartado con reserva física en bodega por ${holdDays} días (hasta ${format(addDays(new Date(), holdDays), 'dd/MM/yyyy')})`
            : `Encargo bajo pedido con promesa de entrega en ${leadDays} días (estimado ${format(addDays(new Date(), leadDays), 'dd/MM/yyyy')}). Solicitud de compra generada.`
    };
    
    const savedReservation = await saveReservation(selectedCustomerId, newReservation);

    let isPaid = false;
    if (advancePayment > 0 && settings?.posSettings.allowTerminalCharging) {
        await addCashRegisterMovement({
            id: Date.now(),
            fecha: new Date().toISOString().replace('T', ' ').substring(0, 16),
            tipo: 'Pago Factura',
            concepto: `Anticipo ${type} #${savedReservation.id}`,
            ingreso: advancePayment,
            egreso: 0,
            branchId: selectedBranchId,
            terminalId: selectedTerminalId,
            paymentMethod: 'Efectivo'
        });
        isPaid = true;
    }
    
    setReservationReceiptData({
        reservation: savedReservation,
        customer: selectedCustomer,
        companyInfo: companyInfo!,
        branchInfo: branches.find(b => b.id.toString() === selectedBranchId),
        isPaid
    });

    setTimeout(() => triggerPrint('reservation'), 100);

    toast({ title: `${type.charAt(0).toUpperCase() + type.slice(1)} Creado`, description: `Se ha guardado el ${type} para ${selectedCustomer.name}` });
    setIsReservationModalOpen(false);
    setReservationState(null);
  };

  const addReservationToCart = (reservation: Reservation) => {
    const productsToAdd = reservation.products.map(p => {
        const productData = products.find(prod => prod.codes.some(c => c.value === p.sku));
        return {
            sku: p.sku,
            name: p.name,
            qty: p.qty,
            price: p.price,
            qtyDelivered: 0,
            warehouseId: reservation.warehouseId,
            warehouseName: warehouses.find(w => w.id.toString() === reservation.warehouseId)?.name || 'Desconocido',
        }
    });

    const advanceLine: CartItem = {
      sku: `ADV-${reservation.id}`,
      name: `Anticipo ${reservation.type} #${reservation.id}`,
      qty: 1,
      price: -reservation.advancePayment, // Negative price for discount
      qtyDelivered: 0,
      warehouseId: 'N/A',
      warehouseName: 'Abono'
    };

    setCart([...productsToAdd, advanceLine]);
    setIsCustomerReservationsOpen(false);
  }
  const catalogCard = (
    <Card className="flex flex-col h-full m-0 rounded-xl lg:rounded-r-none border border-border/60 lg:border-0 lg:border-r">
              <div className="p-3 sm:p-4 border-b">
                 <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <Input ref={productSearchRef} placeholder="Buscar producto por nombre o SKU..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full sm:flex-grow min-w-0 h-9 text-xs sm:text-sm"/>
                     <div className="flex items-center gap-1.5 shrink-0 justify-between sm:justify-end">
                        <Dialog open={isNewProductModalOpen} onOpenChange={setIsNewProductModalOpen}>
                            <DialogTrigger asChild>
                                <Button variant="outline" size="sm" className="h-8 text-xs px-2.5"><PackagePlus className="mr-1.5 h-3.5 w-3.5" /> <span className="hidden sm:inline">Añadir </span>Producto</Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-6xl h-[90vh] flex flex-col">
                                <DialogHeader>
                                    <DialogTitle>Añadir Nuevo Producto</DialogTitle>
                                    <DialogDescription>Completa la ficha para crear un nuevo artículo en el inventario.</DialogDescription>
                                </DialogHeader>
                                <ScrollArea className="flex-grow">
                                  <div className="p-1">
                                    <NewProductForm 
                                      onProductCreated={handleProductCreated}
                                      warehouses={warehouses}
                                      priceTiers={priceTiers}
                                    />
                                  </div>
                                </ScrollArea>
                            </DialogContent>
                        </Dialog>
                        <Dialog open={isGenericLineModalOpen} onOpenChange={setIsGenericLineModalOpen}>
                            <DialogTrigger asChild>
                                <Button variant="outline" size="sm" className="h-8 text-xs px-2.5"><FilePlus className="mr-1.5 h-3.5 w-3.5" /> <span className="hidden sm:inline">Añadir </span>Línea</Button>
                            </DialogTrigger>
                             <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Añadir Línea Genérica</DialogTitle>
                                    <DialogDescription>Añade un artículo o servicio no catalogado a la venta actual.</DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <Input placeholder="Descripción del artículo o servicio" value={genericLineData.description} onChange={e => setGenericLineData({...genericLineData, description: e.target.value})}/>
                                    <Input type="number" min="1" placeholder="Cantidad" value={genericLineData.qty} onChange={e => setGenericLineData({...genericLineData, qty: e.target.value})}/>
                                    <Input type="number" min="0" placeholder="Precio Unitario (Q)" value={genericLineData.price} onChange={e => setGenericLineData({...genericLineData, price: e.target.value})}/>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setIsGenericLineModalOpen(false)}>Cancelar</Button>
                                    <Button onClick={handleConfirmGenericLine}>Añadir al Carrito</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                        <div className="flex items-center gap-1 rounded-md bg-muted p-0.5">
                            <Button variant={productViewMode === 'grid' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => handleSetProductViewMode('grid')}>
                                <LayoutGrid className="h-3.5 w-3.5"/>
                            </Button>
                             <Button variant={productViewMode === 'list' ? 'secondary' : 'ghost'} size="icon" className="h-7 w-7" onClick={() => handleSetProductViewMode('list')}>
                                <List className="h-3.5 w-3.5"/>
                            </Button>
                        </div>
                    </div>
                 </div>
              </div>
              {productViewMode === 'grid' ? (
                <ScrollArea className="flex-grow">
                  <div className="p-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                      {filteredProducts.map(product => {
                        const stockInSelectedWarehouse = product.stock.find(s => s.warehouseId.toString() === selectedWarehouseId)?.quantity || 0;
                        const availableForSale = stockInSelectedWarehouse - (product.reservedStock || 0);
                        const stockInOtherWarehouses = product.stock.filter(s => s.warehouseId.toString() !== selectedWarehouseId).reduce((sum, s) => sum + s.quantity, 0);
                        const hasStock = product.isService || availableForSale > 0;

                        return (
                          <Card
                            key={product.id} 
                            onClick={() => handleAddToCart(product)} 
                            className={cn(
                              "p-3 flex flex-col justify-between transition-all group rounded-2xl border-border/70 shadow-[0_2px_8px_rgba(0,0,0,0.02)]",
                              "cursor-pointer hover:shadow-md hover:border-primary",
                              !hasStock && (stockInOtherWarehouses > 0 ? "opacity-80 border-amber-500/30" : "opacity-45")
                            )}
                          >
                            <div className="flex justify-between items-start mb-2">
                              <p className="text-sm font-semibold leading-tight flex-grow pr-2">{product.name}</p>
                              <div className="flex-shrink-0 flex items-center">
                                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => handleOpenReservationModal(product, e)}>
                                  <HardHat className="h-4 w-4"/>
                                </Button>
                                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={(e) => handleShowProductDetail(product, e)}>
                                  <Info className="h-4 w-4"/>
                                </Button>
                              </div>
                            </div>
                            <div className="mt-auto pt-2 border-t space-y-1.5">
                              <div className="flex justify-between items-end">
                                <div className="text-xs">
                                  <div className="font-mono text-muted-foreground">{product.codes.find(c => c.type === 'SKU')?.value}</div>
                                  {product.isService ? (
                                    <div className="font-semibold text-sky-600">Servicio</div>
                                  ) : availableForSale > 0 ? (
                                    <>
                                      <div className="font-semibold flex items-center gap-1.5 text-foreground">
                                        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", getWarehouseConfig(selectedWarehouseId).dot)} />
                                        <span>Disp: {availableForSale}</span>
                                      </div>
                                      {(product.reservedStock || 0) > 0 && <div className="text-amber-600">Res: {product.reservedStock}</div>}
                                    </>
                                  ) : stockInOtherWarehouses > 0 ? (
                                    <div className="font-medium flex items-center gap-1 text-amber-600 dark:text-amber-400 text-[10.5px]" title={`Sin existencia en esta bodega. Disponible en otras sucursales: ${stockInOtherWarehouses}`}>
                                      <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-amber-500" />
                                      <span>Otras suc: {stockInOtherWarehouses}</span>
                                    </div>
                                  ) : (
                                    <div className="font-semibold flex items-center gap-1 text-destructive text-[10.5px]">
                                      <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-destructive" />
                                      <span>Agotado</span>
                                    </div>
                                  )}
                                </div>
                                <div className="text-right">
                                  <span className="text-sm font-bold text-primary">Q{getProductPriceForTier(product, activePriceTier).toFixed(2)}</span>
                                </div>
                              </div>
                              {product.prices && product.prices.length > 0 && (
                                <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-border/40 text-center" title="Precios por tarifa: Normal / Mayorista / Especial">
                                  {[
                                    { key: 'Normal', label: 'Normal' },
                                    { key: 'Mayorista', label: 'Mayorista' },
                                    { key: 'Especial', label: 'Especial' },
                                  ].map(({ key, label }) => {
                                    const val = getProductPriceForTier(product, key);
                                    const isActive = normalizeTierName(activePriceTier) === key;
                                    return (
                                      <div
                                        key={key}
                                        className={cn(
                                          "py-0.5 px-0.5 rounded transition-all flex flex-col items-center justify-center leading-none",
                                          isActive 
                                            ? "font-bold text-primary bg-primary/10 border border-primary/30 dark:bg-primary/20 shadow-xs" 
                                            : "text-muted-foreground/80 bg-muted/40"
                                        )}
                                      >
                                        <span className="text-[7.5px] uppercase tracking-wider opacity-70 font-semibold mb-0.5">
                                          {label === 'Normal' ? 'Norm' : label === 'Mayorista' ? 'Mayo' : 'Esp'}
                                        </span>
                                        <span className="text-[9.5px] font-mono font-semibold whitespace-nowrap">
                                          Q{val.toFixed(2)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                </ScrollArea>
              ) : (
                <div className="flex-grow overflow-y-auto min-h-0">
                  <Table containerClassName="overflow-visible">
                    <TableHeader className="sticky top-0 z-20 bg-card">
                      <TableRow className="hover:bg-transparent border-b">
                        <TableHead className="sticky top-0 z-20 bg-card font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))]">Producto</TableHead>
                        <TableHead className="sticky top-0 z-20 bg-card font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))]">SKU</TableHead>
                        <TableHead className="sticky top-0 z-20 bg-card font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))]">Disp.</TableHead>
                        <TableHead className="sticky top-0 z-20 bg-card font-semibold text-foreground shadow-[0_1px_0_0_hsl(var(--border))]">Otras Suc.</TableHead>
                        <TableHead className="sticky top-0 z-20 bg-card font-semibold text-foreground text-right shadow-[0_1px_0_0_hsl(var(--border))]">Precio ({normalizeTierName(activePriceTier)})</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProducts.map(product => {
                        const stockInSelectedWarehouse = product.stock.find(s => s.warehouseId.toString() === selectedWarehouseId)?.quantity || 0;
                        const availableForSale = stockInSelectedWarehouse - (product.reservedStock || 0);
                        const price = getProductPriceForTier(product, activePriceTier);
                        const stockInOtherWarehouses = product.stock
                          .filter(s => s.warehouseId.toString() !== selectedWarehouseId)
                          .reduce((sum, s) => sum + s.quantity, 0);
                        const otherWarehousesStockDetails = product.stock
                          .filter(s => s.warehouseId.toString() !== selectedWarehouseId && s.quantity > 0)
                          .map(s => `${s.warehouseName}: ${s.quantity}`)
                          .join('\n');

                        return (
                          <TableRow key={product.id} onClick={() => handleAddToCart(product)} className={cn("cursor-pointer")}>
                            <TableCell className="font-medium">{product.name}</TableCell>
                            <TableCell className="font-mono text-xs">{product.codes.find(c => c.type === 'SKU')?.value}</TableCell>
                            <TableCell className="font-semibold">{product.isService ? 'N/A' : availableForSale}</TableCell>
                            <TableCell>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className={cn("inline-flex items-center gap-1 font-semibold", stockInOtherWarehouses > 0 ? "text-primary cursor-help" : "text-muted-foreground")}>
                                      {stockInOtherWarehouses > 0 && <span className="w-1.5 h-1.5 rounded-full bg-primary/70 shrink-0" />}
                                      <span>{product.isService ? 'N/A' : stockInOtherWarehouses}</span>
                                    </span>
                                  </TooltipTrigger>
                                  {product.stock.filter(s => s.warehouseId.toString() !== selectedWarehouseId && s.quantity > 0).length > 0 && (
                                    <TooltipContent className="p-2 space-y-1.5 min-w-[190px]">
                                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                                        Existencias en otras bodegas:
                                      </p>
                                      {product.stock
                                        .filter(s => s.warehouseId.toString() !== selectedWarehouseId && s.quantity > 0)
                                        .map(s => {
                                          const conf = getWarehouseConfig(s.warehouseId || s.warehouseName);
                                          const SIcon = conf.Icon;
                                          return (
                                            <div key={s.warehouseId} className="flex items-center justify-between gap-3 text-xs">
                                              <div className="flex items-center gap-1.5">
                                                <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", conf.dot)} />
                                                <SIcon className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                                                <span className="font-medium">{conf.shortName}:</span>
                                              </div>
                                              <span className="font-bold text-foreground">{s.quantity}</span>
                                            </div>
                                          );
                                        })}
                                    </TooltipContent>
                                  )}
                                </Tooltip>
                              </TooltipProvider>
                            </TableCell>
                            <TableCell className="text-right">
                              <span className="font-bold text-primary text-sm">Q{price.toFixed(2)}</span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
    </Card>
  );

  const cartCard = (
    <Card className="h-full flex flex-col rounded-xl lg:rounded-l-none border border-border/60 lg:border-0">
              <CardHeader className="p-2 sm:p-2.5 pb-1 sm:pb-1.5 space-y-1">
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-grow min-w-0">
                        <Users className="h-4 w-4 shrink-0 text-muted-foreground"/>
                        <Popover open={customerPopoverOpen} onOpenChange={setCustomerPopoverOpen}>
                            <PopoverTrigger asChild>
                                <Button variant="outline" role="combobox" aria-expanded={customerPopoverOpen} className="w-full justify-between min-w-0 h-8 sm:h-9 px-2">
                                    <span className="truncate text-left font-medium text-xs sm:text-sm max-w-[110px] sm:max-w-none">{selectedCustomer.name}</span>
                                    <ChevronsUpDown className="ml-1 h-3.5 w-3.5 shrink-0 opacity-50" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[92vw] sm:w-[380px] p-0" align="end">
                                <Command shouldFilter={false}>
                                    <CommandInput 
                                        placeholder="Buscar por nombre, NIT, teléfono..." 
                                        value={customerSearch}
                                        onValueChange={setCustomerSearch} 
                                    />
                                    <div className="px-3 py-1.5 bg-muted/40 border-b flex items-center justify-between text-[11px] text-muted-foreground font-medium">
                                        <span>
                                            {customerSearch.trim()
                                                ? (isSearchingCustomer ? "Buscando en 28,773 clientes..." : `${filteredCustomersForSearch.length} coincidencias`)
                                                : `Mostrando ${filteredCustomersForSearch.length} de ${totalCustomerCount.toLocaleString()} clientes`}
                                        </span>
                                        {isSearchingCustomer ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                        ) : (
                                            <span className="text-[10px] text-slate-400 font-mono">Total: {totalCustomerCount.toLocaleString()}</span>
                                        )}
                                    </div>
                                    <CommandList className="max-h-[340px] overflow-y-auto">
                                        <CommandEmpty>
                                            {isSearchingCustomer ? (
                                                <div className="py-6 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                                                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                                    Buscando en la base de datos...
                                                </div>
                                            ) : (
                                                <div className="py-6 text-center text-xs text-muted-foreground">
                                                    No se encontró ningún cliente con ese criterio.
                                                </div>
                                            )}
                                        </CommandEmpty>
                                        <CommandGroup>
                                            <CommandItem 
                                                key={defaultCustomer.id} 
                                                onSelect={() => { setSelectedCustomerId(defaultCustomer.id); setCustomerPopoverOpen(false); }}
                                                className="border-b mb-1 pb-2 cursor-pointer"
                                            >
                                                <div className="flex items-center w-full">
                                                    <Check className={cn("mr-2 h-4 w-4", selectedCustomerId === defaultCustomer.id ? "opacity-100" : "opacity-0")} />
                                                    <div className="flex-grow">
                                                        <span className="font-semibold text-primary">{defaultCustomer.name}</span>
                                                        <p className="text-[10px] text-muted-foreground">Venta rápida al mostrador</p>
                                                    </div>
                                                </div>
                                            </CommandItem>
                                            {filteredCustomersForSearch.map((c) => {
                                                const primaryPhone = c.phones.find(p => p.isPrimary)?.number || (c.phones.length > 0 ? c.phones[0].number : null);
                                                return (
                                                <CommandItem 
                                                    key={c.id} 
                                                    value={c.id} 
                                                    onSelect={() => { setSelectedCustomerId(c.id); setCustomerPopoverOpen(false); }}
                                                    className="cursor-pointer"
                                                >
                                                    <div className="flex items-start w-full">
                                                        <Check className={cn("mr-2 h-4 w-4 mt-1 shrink-0", selectedCustomerId === c.id ? "opacity-100" : "opacity-0")} />
                                                        <div className="flex-grow min-w-0">
                                                            <p className="font-medium text-sm truncate">{c.name}</p>
                                                            <p className="text-xs text-muted-foreground">
                                                                {primaryPhone ? `Tel: ${primaryPhone}` : 'Sin teléfono'} • NIT: <span className="font-mono">{c.nit || 'C/F'}</span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                </CommandItem>
                                                )
                                            })}

                                            {!customerSearch.trim() && filteredCustomersForSearch.length < totalCustomerCount && (
                                                <div className="p-2 border-t mt-1">
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        disabled={isLoadingMoreCustomers}
                                                        onClick={handleLoadMoreCustomers}
                                                        className="w-full text-xs font-semibold gap-1.5 h-8"
                                                    >
                                                        {isLoadingMoreCustomers ? (
                                                            <>
                                                                <Loader2 className="h-3 w-3 animate-spin" /> Cargando más clientes...
                                                            </>
                                                        ) : (
                                                            <>Cargar 100 clientes más ({filteredCustomersForSearch.length} de {totalCustomerCount.toLocaleString()})</>
                                                        )}
                                                    </Button>
                                                </div>
                                            )}
                                        </CommandGroup>
                                    </CommandList>
                                    <div className="p-2 border-t bg-muted/20 text-center">
                                        <p className="text-[10px] text-muted-foreground">
                                            Escribe en el buscador para localizar al instante a cualquiera de los <strong className="text-foreground">{totalCustomerCount.toLocaleString()}</strong> clientes por nombre, NIT o teléfono.
                                        </p>
                                    </div>
                                </Command>
                            </PopoverContent>
                        </Popover>
                    </div>
                    <div className="flex items-center shrink-0 gap-0.5">
                        <TooltipProvider>
                            <Dialog open={isCustomerReservationsOpen} onOpenChange={setIsCustomerReservationsOpen}>
                                <Tooltip>
                                <TooltipTrigger asChild>
                                    <DialogTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={selectedCustomerId === '0' || customerReservations.length === 0} className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 relative">
                                            <ClipboardCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4"/>
                                            {customerReservations.length > 0 && (
                                                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[9px] font-bold">{customerReservations.length}</span>
                                            )}
                                        </Button>
                                    </DialogTrigger>
                                </TooltipTrigger>
                                <TooltipContent><p>Ver Apartados/Encargos del Cliente</p></TooltipContent>
                                </Tooltip>
                                <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Apartados y Encargos de {selectedCustomer.name}</DialogTitle>
                                </DialogHeader>
                                <div className="py-4">
                                    {customerReservations.map(res => (
                                        <div key={res.id} className="p-2 border-b flex justify-between items-center">
                                            <div>
                                                <p className="font-semibold">{res.products[0].name} <span className="font-normal">({res.products[0].qty} uds)</span></p>
                                                <p className="text-xs text-muted-foreground">{res.id} - {res.type}</p>
                                            </div>
                                            <Button size="sm" onClick={() => addReservationToCart(res)}>Añadir al Carrito</Button>
                                        </div>
                                    ))}
                                </div>
                                </DialogContent>
                            </Dialog>
                        </TooltipProvider>
                         <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" asChild>
                                        <Link href={`/customers/new?redirect=/tpv`}><UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4"/></Link>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Añadir nuevo cliente</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" asChild disabled={selectedCustomerId === '0'}>
                                        <Link href={`/customers/${selectedCustomerId}/edit?redirect=/tpv`}><Pencil className="h-3.5 w-3.5 sm:h-4 sm:w-4"/></Link>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Editar cliente</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-7 w-7 sm:h-8 sm:w-8 shrink-0" onClick={() => setHistoryDialogOpen(true)} disabled={selectedCustomerId === '0'}>
                                        <History className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent><p>Ver historial del cliente</p></TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                </div>
                 <div className="text-xs mt-1 flex justify-between items-center px-1.5 py-0.5 rounded-md bg-muted/30 border border-border/40">
                     <Dialog open={priceTierDialogOpen} onOpenChange={setPriceTierDialogOpen}>
                        <DialogTrigger asChild>
                             <div className="flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity py-0.5">
                                 <span className="text-muted-foreground font-medium text-xs">Tarifa: <strong className="text-primary font-bold">{normalizeTierName(activePriceTier)}</strong></span>
                                <Tag className="h-3.5 w-3.5 text-primary" />
                            </div>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>Seleccionar Tarifa de Venta</DialogTitle>
                                <DialogDescription>Elige la tarifa de precios que se aplicará a todos los productos en el carrito actual.</DialogDescription>
                            </DialogHeader>
                            <Command className="rounded-lg border shadow-md mt-4">
                                <CommandList>
                                    <CommandGroup>
                                        {[
                                            { name: "Normal", title: "Tarifa Normal", desc: "Precio regular de mostrador (consumidor final)" },
                                            { name: "Mayorista", title: "Tarifa Mayorista", desc: "Precio con descuento para ventas al por mayor" },
                                            { name: "Especial", title: "Tarifa Especial", desc: "Tarifa preferencial para clientes frecuentes y proyectos" },
                                        ].map(tier => {
                                            const isSelected = normalizeTierName(activePriceTier) === tier.name;
                                            return (
                                                <CommandItem 
                                                    key={tier.name} 
                                                    onSelect={() => handlePriceTierChange(tier.name)}
                                                    className={cn("cursor-pointer py-2.5 px-3 flex items-center justify-between", isSelected && "bg-primary/5")}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <Check className={cn("h-4 w-4 text-primary", isSelected ? "opacity-100" : "opacity-0")} />
                                                        <div className="flex flex-col text-left">
                                                            <span className={cn("text-sm font-semibold", isSelected && "text-primary font-bold")}>{tier.title}</span>
                                                            <span className="text-xs text-muted-foreground">{tier.desc}</span>
                                                        </div>
                                                    </div>
                                                    {cart.length > 0 && (
                                                        <span className="text-xs font-mono font-bold text-muted-foreground">
                                                            Total: Q{cart.reduce((sum, item) => {
                                                                const pVal = getPriceFromPricesList(item.prices, tier.name) || item.price;
                                                                return sum + (pVal * item.qty);
                                                            }, 0).toFixed(2)}
                                                        </span>
                                                    )}
                                                </CommandItem>
                                            );
                                        })}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button type="button" variant="secondary">Cerrar</Button>
                                </DialogClose>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                    <TooltipProvider>
                        <Tooltip>
                            <AlertDialog>
                                <TooltipTrigger asChild>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={cart.length === 0}>
                                            <Trash2 className="h-4 w-4 text-destructive"/>
                                        </Button>
                                    </AlertDialogTrigger>
                                </TooltipTrigger>
                                <TooltipContent><p>Vaciar Carrito</p></TooltipContent>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>¿Vaciar el carrito?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Esta acción eliminará todos los productos del carrito actual. No se puede deshacer.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction onClick={handleClearCart}>Sí, Vaciar Carrito</AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </Tooltip>
                    </TooltipProvider>
                </div>

                {/* Indicador de Crédito y Alerta de Riesgo del Cliente */}
                {selectedCustomerId !== '0' && currentCreditEvaluation && (
                  <div className="mt-1.5">
                    {!currentCreditEvaluation.canGrantCredit ? (
                      <div 
                        onClick={() => setCreditBlockModal({ isOpen: true, evaluation: currentCreditEvaluation, attemptedType: 'credit' })}
                        className="p-2 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between cursor-pointer transition-colors"
                        title="Haga clic para ver el cálculo de abono mínimo indispensable"
                      >
                        <div className="flex items-center gap-1.5 truncate">
                          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="font-semibold truncate">
                            {currentCreditEvaluation.status === 'blocked_overdue' ? 'Facturas en mora' :
                             currentCreditEvaluation.status === 'blocked_limit_exceeded' ? 'Límite excedido' :
                             currentCreditEvaluation.status === 'blocked_low_liquidity' ? 'Liquidez sucursal baja' : 'Crédito restringido'}
                          </span>
                        </div>
                        <Badge variant="outline" className="border-amber-600/50 bg-amber-100/50 dark:bg-amber-900/40 text-[10px] font-bold shrink-0 ml-1">
                          Abono req: Q{currentCreditEvaluation.minPaymentRequiredToUnlock.toFixed(0)}
                        </Badge>
                      </div>
                    ) : (
                      <div className="text-[11px] flex items-center justify-between px-2 py-1 rounded bg-muted/30 border border-border/40 text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          Crédito Disp:
                        </span>
                        <span className="font-semibold text-foreground">
                          Q{(currentCreditEvaluation.creditLimit - currentCreditEvaluation.currentBalance).toFixed(2)} (Plazo: {parsedCustomerCreditDays || 30}d)
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </CardHeader>
              <CardContent className="flex-grow overflow-y-auto px-1 sm:px-2 pt-0 pb-1">
                 <Table>
                    <TableHeader>
                        <TableRow className="border-b">
                            <TableHead className="py-1 px-1 sm:px-2 text-xs font-semibold">Producto</TableHead>
                            <TableHead className="w-[75px] sm:w-[90px] py-1 px-1 text-center text-xs font-semibold">Cant.</TableHead>
                            <TableHead className="w-[70px] sm:w-[85px] py-1 px-1 text-right text-xs font-semibold">Subtotal</TableHead>
                            <TableHead className="w-[28px] py-1 px-1 text-center"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {cart.length > 0 ? cart.map(item => {
                            const itemProduct = products.find(p => p.codes.some(c => c.value === item.sku));
                            const pNormal = getPriceFromPricesList(item.prices, 'Normal') || (itemProduct ? getProductPriceForTier(itemProduct, 'Normal') : item.price);
                            const pMayorista = getPriceFromPricesList(item.prices, 'Mayorista') || (itemProduct ? getProductPriceForTier(itemProduct, 'Mayorista') : item.price);
                            const pEspecial = getPriceFromPricesList(item.prices, 'Especial') || (itemProduct ? getProductPriceForTier(itemProduct, 'Especial') : item.price);
                            const isIndividualTierEnabled = posSettings?.allowIndividualItemPriceTierChange !== false;
                            const currentTierLabel = item.appliedTier || normalizeTierName(activePriceTier);

                            return (
                            <TableRow key={`${item.sku}-${item.warehouseId}`}>
                                <TableCell className="font-medium text-xs leading-tight py-1.5 px-1 sm:px-2 min-w-0">
                                    <span className="line-clamp-2">{item.name}</span>
                                    <div className="text-muted-foreground flex items-center gap-1.5 text-[11px] mt-0.5 flex-wrap">
                                        <span className="font-bold text-foreground font-mono">Q{item.price.toFixed(2)}</span>

                                        {/* Botón para cambiar tarifa exclusivamente a este producto */}
                                        {isIndividualTierEnabled ? (
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button 
                                                        variant="outline" 
                                                        size="sm" 
                                                        className={cn(
                                                            "h-5 px-1.5 py-0 text-[10px] gap-1 font-medium rounded hover:bg-muted shrink-0 transition-all border",
                                                            item.appliedTier 
                                                                ? "bg-primary/10 text-primary border-primary/30 font-bold shadow-xs" 
                                                                : "text-muted-foreground hover:text-foreground border-border/50 bg-background/80"
                                                        )}
                                                        title="Cambiar tarifa solo a este producto"
                                                    >
                                                        <Tag className="h-2.5 w-2.5 text-primary shrink-0" />
                                                        <span className="font-semibold">{currentTierLabel}</span>
                                                        <ChevronsUpDown className="h-2.5 w-2.5 opacity-50 shrink-0" />
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-56 p-2 shadow-xl" align="start" side="bottom">
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center justify-between pb-1 border-b">
                                                            <span className="text-[11px] font-bold text-foreground">Tarifa para este producto</span>
                                                            <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 font-normal">Individual</Badge>
                                                        </div>
                                                        <div className="space-y-1 pt-0.5">
                                                            {[
                                                                { key: 'Normal' as const, label: 'Tarifa Normal', price: pNormal },
                                                                { key: 'Mayorista' as const, label: 'Tarifa Mayorista', price: pMayorista },
                                                                { key: 'Especial' as const, label: 'Tarifa Especial', price: pEspecial },
                                                            ].map(({ key, label, price: tierPrice }) => {
                                                                const isSelected = (item.appliedTier || normalizeTierName(activePriceTier)) === key;
                                                                return (
                                                                    <Button
                                                                        key={key}
                                                                        type="button"
                                                                        variant={isSelected ? "secondary" : "ghost"}
                                                                        size="sm"
                                                                        className={cn(
                                                                            "w-full justify-between h-7 px-2 text-xs",
                                                                            isSelected && "font-bold text-primary bg-primary/10 border border-primary/20"
                                                                        )}
                                                                        onClick={() => handleIndividualItemPriceTierChange(item.sku, item.warehouseId, key)}
                                                                    >
                                                                        <span className="flex items-center gap-1.5">
                                                                            <Check className={cn("h-3 w-3 text-primary", isSelected ? "opacity-100" : "opacity-0")} />
                                                                            {label}
                                                                        </span>
                                                                        <span className="font-mono font-semibold">Q{tierPrice.toFixed(2)}</span>
                                                                    </Button>
                                                                );
                                                            })}
                                                        </div>
                                                        <div className="border-t pt-1 mt-1">
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="sm"
                                                                className="w-full justify-start h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                                                                onClick={() => handleOpenCalculator(item.sku, item.warehouseId, 'price', item.price)}
                                                            >
                                                                <Calculator className="h-3 w-3 text-primary" />
                                                                <span>Calculadora / Precio manual</span>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </PopoverContent>
                                            </Popover>
                                        ) : (
                                            <Button 
                                                variant="ghost" 
                                                size="icon" 
                                                className="h-4 w-4 shrink-0 text-muted-foreground hover:text-foreground" 
                                                onClick={() => handleOpenCalculator(item.sku, item.warehouseId, 'price', item.price)}
                                                title="Calcular precio"
                                            >
                                                <Calculator className="h-2.5 w-2.5" />
                                            </Button>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                        <WarehouseBadge warehouseId={item.warehouseId} warehouseName={item.warehouseName} />
                                        {item.warehouseId.toString() !== selectedWarehouseId.toString() && (
                                            <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 flex items-center gap-1 font-semibold" title={`Requiere traslado desde ${item.warehouseName}`}>
                                                <Truck className="h-2.5 w-2.5" />
                                                Traslado requerido
                                            </Badge>
                                        )}
                                    </div>
                                </TableCell>
                                <TableCell className="py-2 px-1 text-center">
                                    <div className="flex items-center justify-center gap-0.5">
                                    <Input
                                        ref={el => { cartItemRefs.current.set(`${item.sku}-${item.warehouseId}`, el); }} 
                                        type="number"
                                        min="1"
                                        value={item.qty} 
                                        onChange={e => handleUpdateCartItem(item.sku, item.warehouseId, 'qty', parseInt(e.target.value, 10))} 
                                        onKeyDown={handleCartQtyKeyDown}
                                        className="h-7 w-11 sm:w-14 text-center text-xs px-0.5"/>
                                     <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={() => handleOpenCalculator(item.sku, item.warehouseId, 'qty', item.qty)}>
                                        <Calculator className="h-2.5 w-2.5" />
                                    </Button>
                                    </div>
                                </TableCell>
                                <TableCell className="text-right font-mono text-xs py-2 px-1 whitespace-nowrap">Q{(item.price * item.qty).toFixed(2)}</TableCell>
                                <TableCell className="py-2 px-1 text-center">
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0 cursor-pointer" 
                                      title="Quitar línea del carrito"
                                      onClick={() => handleRemoveCartItem(item.sku, item.warehouseId)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5"/>
                                    </Button>
                                </TableCell>
                            </TableRow>
                          );
                        }) : (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                                <div className="flex flex-col items-center justify-center gap-2">
                                  <span>Carrito vacío</span>
                                  <Button variant="outline" size="sm" onClick={() => setMobileTab('products')} className="text-xs h-8 gap-1.5 lg:hidden">
                                    <Package className="h-3.5 w-3.5" /> Ir al Catálogo
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
              </CardContent>
              <CardFooter className="flex flex-col gap-2 border-t pt-3 p-3 sm:p-4">
                 <div className="w-full flex justify-between items-center text-lg font-bold">
                    <span>TOTAL</span>
                    <span className="font-mono">Q{cartTotal.toFixed(2)}</span>
                 </div>
                 <div className="w-full flex flex-col gap-2 pt-1">
                    {!hasAssignedWorkstation ? (
                      <div className="w-full p-2.5 rounded-xl border border-destructive/50 bg-destructive/10 text-destructive text-xs flex items-start gap-2 animate-in fade-in duration-200">
                        <AlertOctagon className="h-4 w-4 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <span className="font-bold block">Equipo físico sin terminal asignada</span>
                          <span className="text-[11px] opacity-90 leading-tight block mt-0.5">
                            Este dispositivo no tiene un puesto de trabajo asignado en el sistema. Los registros de venta, cobro y pedidos están bloqueados.
                          </span>
                          <Link href="/settings" className="inline-flex items-center gap-1 font-bold underline mt-1.5 text-[11px] hover:text-foreground">
                            Ir a Ajustes para vincular este equipo físico &rarr;
                          </Link>
                        </div>
                      </div>
                    ) : !canTerminalSell ? (
                      <div className="w-full p-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2 animate-in fade-in duration-200">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                        <div className="flex-1">
                          <span className="font-semibold block">Terminal no autorizada para emitir ventas</span>
                          <span className="text-[11px] opacity-90 leading-tight block mt-0.5">
                            La terminal activa <strong className="font-medium underline">{currentTerminal?.name || 'Seleccionada'}</strong> ({currentTerminal?.terminalType || 'Operativa'}) no está habilitada para facturar ni cobrar. Cambie en Ajustes la terminal asignada a este equipo a una de <span className="font-semibold">Caja</span> o <span className="font-semibold">TPV</span>.
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {/* Boton principal de cobro/finalizacion segun configuracion del administrador */}
                    {posSettings?.checkoutWorkflow === 'direct_cash' ? (
                      <div className="flex gap-1.5 w-full">
                        <Button 
                          onClick={handleCashSale} 
                          disabled={!hasAssignedWorkstation || !canTerminalSell || cart.length === 0}
                          className="flex-1 h-10 font-bold text-sm shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                        >
                          <Banknote className="mr-2 h-4 w-4" />
                          Cobrar en Efectivo (Q{cartTotal.toFixed(2)})
                        </Button>
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="h-10 w-10 shrink-0" 
                          disabled={!hasAssignedWorkstation}
                          onClick={() => {
                            if (!canTerminalSell) {
                              toast({
                                title: "Terminal no autorizada",
                                description: `La terminal "${currentTerminal?.name}" no está destinada a ventas. Cambie a una terminal autorizada (Caja o TPV) en Ajustes.`,
                                variant: "destructive"
                              });
                              return;
                            }
                            setIsFinishSaleDialogOpen(true);
                          }} 
                          title="Mas opciones de finalizacion"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : posSettings?.checkoutWorkflow === 'direct_pending' ? (
                      <div className="flex gap-1.5 w-full">
                        <Button 
                          onClick={() => handleSaveSale('pending')} 
                          disabled={!hasAssignedWorkstation || !canTerminalSell || cart.length === 0}
                          className="flex-1 h-10 font-bold text-sm shadow-sm bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
                        >
                          <Clock className="mr-2 h-4 w-4" />
                          Enviar a Caja Central (Q{cartTotal.toFixed(2)})
                        </Button>
                        <Button 
                          variant="outline" 
                          size="icon" 
                          className="h-10 w-10 shrink-0" 
                          disabled={!hasAssignedWorkstation}
                          onClick={() => {
                            if (!canTerminalSell) {
                              toast({
                                title: "Terminal no autorizada",
                                description: `La terminal "${currentTerminal?.name}" no está destinada a ventas. Cambie a una terminal autorizada (Caja o TPV) en Ajustes.`,
                                variant: "destructive"
                              });
                              return;
                            }
                            setIsFinishSaleDialogOpen(true);
                          }} 
                          title="Mas opciones de finalizacion"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button 
                        onClick={() => {
                          if (!canTerminalSell) {
                            toast({
                              title: "Terminal no autorizada",
                              description: `La terminal "${currentTerminal?.name}" no está destinada a ventas. Cambie a una terminal autorizada (Caja o TPV) en Ajustes.`,
                              variant: "destructive"
                            });
                            return;
                          }
                          setIsFinishSaleDialogOpen(true);
                        }} 
                        disabled={!hasAssignedWorkstation || !canTerminalSell || cart.length === 0}
                        className="w-full h-10 font-bold text-sm shadow-sm disabled:opacity-50"
                      >
                        <Wallet className="mr-2 h-4 w-4" />
                        Finalizar Venta
                      </Button>
                    )}

                    {/* Dialogo modal de finalizacion de venta con opciones habilitadas por el Administrador */}
                    <Dialog open={isFinishSaleDialogOpen} onOpenChange={setIsFinishSaleDialogOpen}>
                        <DialogContent className="border border-border bg-card shadow-2xl rounded-2xl">
                            <DialogHeader>
                                <DialogTitle>Finalizar Venta</DialogTitle>
                                <DialogDescription>Elige como procesar esta venta.</DialogDescription>
                            </DialogHeader>
                            <div className="space-y-3 py-3">
                                {posSettings?.allowTerminalCharging !== false && (
                                    <Button onClick={handleCashSale} className="w-full justify-start h-auto py-3 text-left" variant="outline">
                                        <div>
                                            <p className="font-semibold flex items-center gap-2 text-foreground">
                                              <Banknote className="h-4 w-4 text-emerald-600" />
                                              Cobrar en Terminal (Efectivo)
                                            </p>
                                            <p className="text-xs text-muted-foreground">Registra el pago y marca la factura como pagada.</p>
                                        </div>
                                    </Button>
                                )}
                                {posSettings?.allowPendingInvoices !== false && (
                                    <Button onClick={() => handleSaveSale('pending')} className="w-full justify-start h-auto py-3 text-left" variant="outline">
                                        <div>
                                            <p className="font-semibold flex items-center gap-2 text-foreground">
                                              <Clock className="h-4 w-4 text-sky-600" />
                                              Generar Factura Pendiente
                                            </p>
                                            <p className="text-xs text-muted-foreground">La factura se enviara a caja para su cobro posterior.</p>
                                        </div>
                                    </Button>
                                )}
                                {hasCredit && (
                                    <>
                                        <Button 
                                            onClick={() => handleSaveSale('credit')} 
                                            className={cn(
                                                "w-full justify-start h-auto py-3 text-left relative",
                                                currentCreditEvaluation && !currentCreditEvaluation.canGrantCredit ? "border-amber-500/60 bg-amber-50/50 dark:bg-amber-950/20" : ""
                                            )} 
                                            variant="outline"
                                        >
                                            <div className="w-full">
                                                <div className="flex items-center justify-between">
                                                    <p className="font-semibold flex items-center gap-2 text-foreground">
                                                      <CreditCard className="h-4 w-4 text-amber-600" />
                                                      Venta al Crédito (Fiado)
                                                    </p>
                                                    {currentCreditEvaluation && !currentCreditEvaluation.canGrantCredit && (
                                                      <Badge variant="destructive" className="text-[10px] py-0 px-1.5 font-bold">
                                                        Requiere Abono Q{currentCreditEvaluation.minPaymentRequiredToUnlock.toFixed(0)}
                                                      </Badge>
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                  {currentCreditEvaluation && !currentCreditEvaluation.canGrantCredit
                                                    ? "Crédito restringido: abre la evaluación y fórmula de abono mínimo."
                                                    : "Afecta el saldo disponible y plazo pactado del cliente."}
                                                </p>
                                            </div>
                                        </Button>
                                        <Button onClick={() => handleSaveSale('delivery_payment')} className="w-full justify-start h-auto py-3 text-left" variant="outline">
                                             <div>
                                                <p className="font-semibold flex items-center gap-2 text-foreground">
                                                  <Truck className="h-4 w-4 text-blue-600" />
                                                  Pago en Obra
                                                </p>
                                                <p className="text-xs text-muted-foreground">Registra la venta como pendiente y crea un pedido para logistica.</p>
                                             </div>
                                        </Button>
                                    </>
                                )}
                                {posSettings?.allowTerminalCharging === false && posSettings?.allowPendingInvoices === false && !hasCredit && (
                                    <div className="p-3 bg-muted rounded-lg text-sm text-muted-foreground text-center">
                                      No hay metodos de cobro habilitados por el administrador para esta terminal.
                                    </div>
                                )}
                            </div>
                        </DialogContent>
                    </Dialog>

                    {/* Diálogo de Bloqueo de Crédito / Límite / Facturas Vencidas / Liquidez */}
                    <Dialog open={creditBlockModal.isOpen} onOpenChange={(open) => setCreditBlockModal(prev => ({ ...prev, isOpen: open }))}>
                      <DialogContent className="max-w-lg">
                        <DialogHeader>
                          <div className="flex items-center gap-2">
                            <div className={`p-2 rounded-full ${creditBlockModal.evaluation?.canSellCashOnly ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'}`}>
                              <ShieldAlert className="h-6 w-6" />
                            </div>
                            <div>
                              <DialogTitle className="text-lg">
                                {creditBlockModal.evaluation?.canSellCashOnly 
                                  ? "Crédito Suspendido: Se Requiere Pago para Despacho" 
                                  : "Venta Bloqueada por Políticas de Crédito"}
                              </DialogTitle>
                              <DialogDescription className="text-xs">
                                Control de riesgo crediticio y protección de solvencia de Diferacsa.
                              </DialogDescription>
                            </div>
                          </div>
                        </DialogHeader>

                        {creditBlockModal.evaluation && (
                          <div className="space-y-4 py-2 text-sm">
                            <div className="p-3 rounded-lg border bg-muted/30 text-xs space-y-1">
                              <span className="font-semibold text-foreground">Motivo del Bloqueo:</span>
                              <p className="text-muted-foreground">{creditBlockModal.evaluation.summaryMessage}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div className="p-2.5 rounded-md border bg-card">
                                <span className="text-muted-foreground block text-[11px]">Límite Autorizado</span>
                                <span className="font-bold text-foreground">Q{creditBlockModal.evaluation.creditLimit.toFixed(2)}</span>
                              </div>
                              <div className="p-2.5 rounded-md border bg-card">
                                <span className="text-muted-foreground block text-[11px]">Saldo con esta Venta</span>
                                <span className="font-bold text-amber-600 dark:text-amber-400">
                                  Q{creditBlockModal.evaluation.projectedBalance.toFixed(2)}
                                </span>
                              </div>
                              <div className="p-2.5 rounded-md border bg-card">
                                <span className="text-muted-foreground block text-[11px]">Facturas en Mora</span>
                                <span className="font-bold text-red-600">
                                  Q{creditBlockModal.evaluation.overdueAmount.toFixed(2)}
                                </span>
                              </div>
                              <div className="p-2.5 rounded-md border bg-card">
                                <span className="text-muted-foreground block text-[11px]">Liquidez Sucursal</span>
                                <span className={`font-bold ${creditBlockModal.evaluation.branchLiquidityOk ? 'text-emerald-600' : 'text-amber-600'}`}>
                                  Ratio {((creditBlockModal.evaluation.branchLiquidityRatio) * 100).toFixed(0)}% {creditBlockModal.evaluation.branchLiquidityOk ? '(Óptima)' : '(Restringida)'}
                                </span>
                              </div>
                            </div>

                            {/* Fórmula de Abono Mínimo */}
                            <div className="p-3.5 rounded-xl border-2 border-primary/30 bg-primary/5 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-xs uppercase tracking-wider text-primary flex items-center gap-1.5">
                                  <KeyRound className="h-3.5 w-3.5" />
                                  Abono Mínimo Indispensable para Despachar:
                                </span>
                                <span className="text-xl font-extrabold text-primary font-mono">
                                  Q{creditBlockModal.evaluation.minPaymentRequiredToUnlock.toFixed(2)}
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground leading-snug">
                                Calculado según la fórmula de riesgo: 100% facturas vencidas + excedente sobre límite ({creditBlockModal.evaluation.limitExceededAmount > 0 ? `Q${creditBlockModal.evaluation.limitExceededAmount.toFixed(2)}` : 'Q0.00'}) {!creditBlockModal.evaluation.branchLiquidityOk && '+ reserva por liquidez de sucursal'}.
                              </p>
                            </div>

                            {creditBlockModal.evaluation.canSellCashOnly ? (
                              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300">
                                <strong>Opción de Continuidad Comercial:</strong> El cliente puede llevarse esta mercadería si paga de <strong>CONTADO</strong> (Efectivo / Tarjeta / Transferencia) de inmediato.
                              </div>
                            ) : (
                              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-300">
                                <strong>Política de la Empresa:</strong> Prohibida toda venta (incluido contado) a clientes con mora o límite superado hasta que abonen a su saldo deudor.
                              </div>
                            )}
                          </div>
                        )}

                        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
                          <Button
                            variant="secondary"
                            onClick={() => setCreditBlockModal(prev => ({ ...prev, isOpen: false }))}
                          >
                            Cerrar
                          </Button>
                          
                          {creditBlockModal.evaluation?.canSellCashOnly && (
                            <Button
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                              onClick={async () => {
                                setCreditBlockModal(prev => ({ ...prev, isOpen: false }));
                                toast({
                                  title: "Cambiado a Venta de Contado",
                                  description: "Generando factura para cobro inmediato en caja.",
                                });
                                await handleSaveSale('pending');
                              }}
                            >
                              <Banknote className="mr-1.5 h-4 w-4" />
                              Despachar de Contado (Caja)
                            </Button>
                          )}
                          
                          <Button
                            asChild
                            variant="default"
                            className="bg-primary text-primary-foreground font-semibold"
                          >
                            <Link href="/cash-register">
                              <Wallet className="mr-1.5 h-4 w-4" />
                              Ir a Caja a Cobrar Abono
                            </Link>
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <div className="grid grid-cols-3 gap-1.5 w-full">
                      <Button variant="outline" size="sm" onClick={handleParkSale} disabled={!hasAssignedWorkstation} className="px-1 text-xs truncate h-8.5 font-medium justify-center" title="Aparcar venta">
                        <FolderClock className="mr-1 h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Aparcar</span>
                      </Button>
                      <Button variant="secondary" size="sm" onClick={handleCreateOrder} disabled={!hasAssignedWorkstation} className="px-1 text-xs truncate h-8.5 font-medium justify-center" title="Pedido a domicilio">
                        <Truck className="mr-1 h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Domicilio</span>
                      </Button>
                      <Button variant="secondary" size="sm" onClick={handleSaveAsQuote} disabled={!hasAssignedWorkstation} className="px-1 text-xs truncate h-8.5 font-medium justify-center" title="Guardar como presupuesto">
                        <FilePlus className="mr-1 h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">Presupuesto</span>
                      </Button>
                    </div>
                 </div>
              </CardFooter>
    </Card>
  );



  const tpvTopActionsContent = (
    <TooltipProvider delayDuration={100}>
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Selector de Sucursal Colapsado */}
        {(() => {
          const currentBranch = branches.find(b => b.id.toString() === selectedBranchId);
          const brConfig = getBranchConfig(currentBranch?.id || currentBranch?.name);
          const BrIcon = brConfig.Icon;
          return (
            <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <SelectTrigger className="h-8 px-2 rounded-xl border border-border/70 bg-card hover:bg-muted/60 text-foreground shadow-none transition-all duration-200 flex items-center gap-1.5 group cursor-pointer focus:ring-1 focus:ring-primary/40 [&>svg:last-child]:hidden">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", brConfig.dot)} />
                    <BrIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                    <span className="hidden group-hover:inline-block max-w-0 group-hover:max-w-[130px] overflow-hidden whitespace-nowrap transition-all duration-200 text-xs font-semibold">
                      {brConfig.shortName}
                    </span>
                  </SelectTrigger>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <span className="font-semibold">Sucursal:</span> {currentBranch?.name || brConfig.shortName}
                </TooltipContent>
              </Tooltip>
              <SelectContent>
                {branches.map(b => {
                  const bConf = getBranchConfig(b.id || b.name);
                  const BIcon = bConf.Icon;
                  return (
                    <SelectItem key={b.id} value={b.id.toString()} className="cursor-pointer">
                      <div className="flex items-center gap-2 py-0.5">
                        <span className={cn("w-2 h-2 rounded-full shrink-0", bConf.dot)} />
                        <BIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <div className="flex flex-col text-left">
                          <span className="font-semibold text-xs">{bConf.shortName}</span>
                          <span className="text-[10px] text-muted-foreground">{b.name}</span>
                        </div>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          );
        })()}

        {/* Selector de Bodega Colapsado */}
        {(() => {
          const currentWh = filteredWarehouses.find(w => w.id.toString() === selectedWarehouseId);
          const whConfig = getWarehouseConfig(currentWh?.id || currentWh?.name);
          const WhIcon = whConfig.Icon;
          return (
            <Select value={selectedWarehouseId} onValueChange={setSelectedWarehouseId} disabled={!selectedBranchId}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <SelectTrigger className="h-8 px-2 rounded-xl border border-border/70 bg-card hover:bg-muted/60 text-foreground shadow-none transition-all duration-200 flex items-center gap-1.5 group cursor-pointer focus:ring-1 focus:ring-primary/40 [&>svg:last-child]:hidden">
                    <span className={cn("w-2 h-2 rounded-full shrink-0", whConfig.dot)} />
                    <WhIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                    <span className="hidden group-hover:inline-block max-w-0 group-hover:max-w-[150px] overflow-hidden whitespace-nowrap transition-all duration-200 text-xs font-semibold">
                      {whConfig.code}: {whConfig.shortName}
                    </span>
                  </SelectTrigger>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <span className="font-semibold">Bodega:</span> {currentWh?.name || whConfig.shortName}
                </TooltipContent>
              </Tooltip>
              <SelectContent>
                {filteredWarehouses.map(w => {
                  const wConf = getWarehouseConfig(w.id || w.name);
                  const WIcon = wConf.Icon;
                  return (
                    <SelectItem key={w.id} value={w.id.toString()} className="cursor-pointer">
                      <div className="flex items-center gap-2 py-0.5">
                        <span className={cn("w-2 h-2 rounded-full shrink-0", wConf.dot)} />
                        <WIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <div className="flex flex-col text-left">
                          <div className="flex items-center gap-1.5">
                            <span className={cn("px-1 py-0.2 rounded text-[9px] font-bold border", wConf.badgeClass)}>
                              {wConf.code}
                            </span>
                            <span className="font-semibold text-xs">{wConf.shortName}</span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">{w.name}</span>
                        </div>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          );
        })()}

        {/* Ventas Aparcadas, Presupuestos y Trazabilidad */}
        <Dialog open={parkedSalesDialogOpen} onOpenChange={setParkedSalesDialogOpen}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 rounded-xl border border-border/70 bg-card hover:bg-muted/60 text-foreground shadow-none transition-all duration-200 flex items-center gap-1.5 group cursor-pointer"
                >
                  <FolderClock className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  {parkedSales.length > 0 && (
                    <span className="flex h-3.5 min-w-[14px] px-1 items-center justify-center rounded-full bg-amber-500 text-white text-[9px] font-bold">
                      {parkedSales.length}
                    </span>
                  )}
                  <span className="hidden group-hover:inline-block max-w-0 group-hover:max-w-[140px] overflow-hidden whitespace-nowrap transition-all duration-200 text-xs font-semibold">
                    Aparcadas & Historial
                  </span>
                </Button>
              </DialogTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">Transacciones y Trazabilidad del TPV</span>
                <span className="text-[10px] text-muted-foreground">
                  Aparcadas ({parkedSales.length}) &bull; Presupuestos ({quotesList.length}) &bull; Trazabilidad ({salesTraceabilityList.length})
                </span>
              </div>
            </TooltipContent>
          </Tooltip>

          <DialogContent className="max-w-4xl sm:max-w-5xl max-h-[88vh] flex flex-col p-0 overflow-hidden border border-border bg-card shadow-2xl rounded-2xl">
            {/* Dialog Header */}
            <DialogHeader className="p-4 sm:p-5 border-b shrink-0 bg-muted/20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold">
                    <FolderClock className="h-5 w-5 text-amber-500" />
                    Recuperación y Trazabilidad de Ventas
                    <Badge variant="outline" className="text-xs font-normal ml-1">
                      {branches.find(b => b.id.toString() === selectedBranchId)?.name || 'Sucursal Actual'}
                    </Badge>
                  </DialogTitle>
                  <DialogDescription className="mt-1 text-xs">
                    Recupere ventas en espera, cotizaciones de presupuestos y consulte la trazabilidad completa de facturas y tickets emitidos.
                  </DialogDescription>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="h-8 text-xs gap-1.5"
                    onClick={loadTransactionsData}
                    disabled={isLoadingTransactions}
                  >
                    <RefreshCw className={cn("h-3.5 w-3.5", isLoadingTransactions && "animate-spin")} />
                    Actualizar
                  </Button>
                </div>
              </div>
            </DialogHeader>

            {/* Dialog Body with Tabs */}
            <div className="p-4 sm:p-5 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              <Tabs value={transactionsActiveTab} onValueChange={(val: any) => setTransactionsActiveTab(val)} className="w-full flex-1 flex flex-col min-h-0">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
                  <TabsList className="grid grid-cols-4 h-9.5 w-full sm:w-auto p-1 bg-muted/80 rounded-xl border">
                    <TabsTrigger value="parked" className="flex items-center gap-1.5 text-xs font-semibold data-[state=active]:bg-card data-[state=active]:shadow-xs px-2 sm:px-3">
                      <FolderClock className="h-3.5 w-3.5 text-amber-500" />
                      <span>Aparcadas</span>
                      {parkedSales.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-white font-bold">
                          {parkedSales.length}
                        </span>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="quotes" className="flex items-center gap-1.5 text-xs font-semibold data-[state=active]:bg-card data-[state=active]:shadow-xs px-2 sm:px-3">
                      <FileText className="h-3.5 w-3.5 text-sky-500" />
                      <span>Presupuestos</span>
                      {quotesList.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-sky-500 text-white font-bold">
                          {quotesList.length}
                        </span>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="sales" className="flex items-center gap-1.5 text-xs font-semibold data-[state=active]:bg-card data-[state=active]:shadow-xs px-2 sm:px-3">
                      <Receipt className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Trazabilidad</span>
                      {salesTraceabilityList.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500 text-white font-bold">
                          {salesTraceabilityList.length}
                        </span>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="orders" className="flex items-center gap-1.5 text-xs font-semibold data-[state=active]:bg-card data-[state=active]:shadow-xs px-2 sm:px-3">
                      <Truck className="h-3.5 w-3.5 text-purple-500" />
                      <span>Pedidos</span>
                      {ordersList.length > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-500 text-white font-bold">
                          {ordersList.length}
                        </span>
                      )}
                    </TabsTrigger>
                  </TabsList>

                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input 
                      placeholder="Buscar cliente, folio, nit..."
                      value={transactionsSearch}
                      onChange={e => setTransactionsSearch(e.target.value)}
                      className="h-8.5 pl-8 text-xs rounded-xl"
                    />
                  </div>
                </div>

                {/* Tab 1: Ventas Aparcadas */}
                <TabsContent value="parked" className="flex-1 min-h-0 pt-2 flex flex-col">
                  <div className="p-2 mb-2 rounded-lg bg-muted/40 border text-xs flex items-center justify-between">
                    {posSettings?.parkedSalesResumePolicy === 'only_author' ? (
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                        <Lock className="h-3.5 w-3.5 shrink-0" />
                        Política activa: Solo el vendedor que aparcó la venta (o administradores) puede retomarla.
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        Política activa: Todos los vendedores de esta sucursal pueden retomar ventas aparcadas.
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground font-mono">{parkedSales.length} ventas</span>
                  </div>

                  <div className="rounded-xl border flex-1 min-h-0 overflow-hidden flex flex-col">
                    <ScrollArea className="flex-1">
                      <Table>
                        <TableHeader className="bg-muted/30 sticky top-0">
                          <TableRow>
                            <TableHead className="text-xs">Cliente</TableHead>
                            <TableHead className="text-xs">Vendedor</TableHead>
                            <TableHead className="text-xs">Terminal</TableHead>
                            <TableHead className="text-xs">Hora</TableHead>
                            <TableHead className="text-right text-xs">Total</TableHead>
                            <TableHead className="text-right text-xs">Acción</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredParkedSales.length > 0 ? filteredParkedSales.map((sale, idx) => {
                            const allowed = canResumeSale(sale);
                            const isOwner = (user?.id && sale.salespersonId === user.id) || 
                                           (user?.name && sale.salespersonName?.toLowerCase() === user.name.toLowerCase());
                            const formattedTime = sale.timestamp ? (() => {
                              try {
                                return format(new Date(sale.timestamp), 'HH:mm dd/MM');
                              } catch {
                                return String(sale.timestamp);
                              }
                            })() : '--:--';
                            return (
                              <TableRow key={`parked-${sale.id}-${idx}`} className={cn(!allowed && "opacity-60 bg-muted/20")}>
                                <TableCell className="font-medium text-xs">
                                  <div className="font-semibold">{sale.customerName}</div>
                                  <div className="text-[10px] text-muted-foreground">{sale.cart?.length || 0} productos</div>
                                </TableCell>
                                <TableCell className="text-xs">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <Badge 
                                      variant={isOwner ? "default" : "outline"} 
                                      className={cn(
                                        "text-[10px] py-0 px-1.5 font-normal",
                                        isOwner && "bg-primary text-primary-foreground font-semibold"
                                      )}
                                    >
                                      {sale.salespersonName || 'Desconocido'}
                                    </Badge>
                                    {isOwner && <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">(Tú)</span>}
                                  </div>
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  {sale.terminalName || 'Terminal'}
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                  {formattedTime}
                                </TableCell>
                                <TableCell className="text-right font-mono font-semibold text-xs">
                                  Q{sale.total.toFixed(2)}
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                      title="Ver detalle"
                                      onClick={() => setSelectedDetailTransaction({ type: 'parked', data: sale })}
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                    </Button>
                                    {allowed ? (
                                      <Button 
                                        size="sm" 
                                        className="h-7 text-xs bg-amber-600 hover:bg-amber-700 text-white shadow-xs" 
                                        onClick={() => handleResumeSale(sale)}
                                      >
                                        Retomar
                                      </Button>
                                    ) : (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <span>
                                            <Button size="sm" variant="outline" disabled className="h-7 text-xs cursor-not-allowed opacity-60 gap-1 text-muted-foreground">
                                              <Lock className="h-3 w-3 text-muted-foreground" />
                                              Solo autor
                                            </Button>
                                          </span>
                                        </TooltipTrigger>
                                        <TooltipContent side="left" className="text-xs">
                                          Solo {sale.salespersonName} o un supervisor puede retomar esta venta.
                                        </TooltipContent>
                                      </Tooltip>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                      title="Eliminar venta aparcada"
                                      onClick={(e) => handleDeleteParkedSale(sale.id, e)}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow>
                              <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                                <FolderClock className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                No hay ventas aparcadas en esta sucursal.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                </TabsContent>

                {/* Tab 2: Presupuestos */}
                <TabsContent value="quotes" className="flex-1 min-h-0 pt-2 flex flex-col">
                  <div className="rounded-xl border flex-1 min-h-0 overflow-hidden flex flex-col">
                    <ScrollArea className="flex-1">
                      <Table>
                        <TableHeader className="bg-muted/30 sticky top-0">
                          <TableRow>
                            <TableHead className="text-xs">Folio</TableHead>
                            <TableHead className="text-xs">Cliente</TableHead>
                            <TableHead className="text-xs">Fecha</TableHead>
                            <TableHead className="text-xs">Estado</TableHead>
                            <TableHead className="text-right text-xs">Total</TableHead>
                            <TableHead className="text-right text-xs">Acción</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredQuotes.length > 0 ? filteredQuotes.map((quote, idx) => (
                            <TableRow key={`quote-${quote.id}-${idx}`}>
                              <TableCell className="font-mono text-xs font-semibold text-primary">
                                {quote.id}
                              </TableCell>
                              <TableCell className="text-xs">
                                <div className="font-semibold">{quote.customerName}</div>
                                <div className="text-[10px] text-muted-foreground">{(quote.products || []).length} ítems cotizados</div>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {quote.date}
                                {quote.expiryDate && <div className="text-[10px]">Vence: {quote.expiryDate}</div>}
                              </TableCell>
                              <TableCell className="text-xs">
                                <Badge 
                                  variant={quote.status === 'Aceptado' ? 'secondary' : quote.status === 'Vencido' ? 'destructive' : 'outline'}
                                  className="text-[10px] px-1.5 py-0"
                                >
                                  {quote.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-mono font-semibold text-xs">
                                {String(quote.total).startsWith('Q') ? quote.total : `Q${quote.total}`}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                    title="Ver desglose"
                                    onClick={() => setSelectedDetailTransaction({ type: 'quote', data: quote })}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    className="h-7 text-xs bg-sky-600 hover:bg-sky-700 text-white shadow-xs gap-1"
                                    onClick={() => handleResumeQuote(quote)}
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Cargar al Carrito
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          )) : (
                            <TableRow>
                              <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                                <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                No se encontraron presupuestos registrados.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                </TabsContent>

                {/* Tab 3: Trazabilidad de Ventas */}
                <TabsContent value="sales" className="flex-1 min-h-0 pt-2 flex flex-col">
                  <div className="rounded-xl border flex-1 min-h-0 overflow-hidden flex flex-col">
                    <ScrollArea className="flex-1">
                      <Table>
                        <TableHeader className="bg-muted/30 sticky top-0">
                          <TableRow>
                            <TableHead className="text-xs">Factura / Ticket</TableHead>
                            <TableHead className="text-xs">Cliente</TableHead>
                            <TableHead className="text-xs">Vendedor / Terminal</TableHead>
                            <TableHead className="text-xs">Fecha</TableHead>
                            <TableHead className="text-xs">Estado</TableHead>
                            <TableHead className="text-right text-xs">Total / Saldo</TableHead>
                            <TableHead className="text-right text-xs">Acción</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredInvoices.length > 0 ? filteredInvoices.map((invoice, idx) => {
                            const isPending = invoice.status === 'Pendiente de Pago' || (invoice.remaining > 0 && invoice.status !== 'Anulado');
                            const isCredit = (invoice.status as string) === 'A Crédito' || (invoice.notes || '').toLowerCase().includes('crédito');
                            return (
                              <TableRow key={`inv-${invoice.invoice}-${idx}`}>
                                <TableCell className="text-xs">
                                  <div className="font-mono font-bold text-foreground flex items-center gap-1">
                                    {invoice.invoice}
                                    {invoice.felUuid && (
                                      <Badge variant="outline" className="text-[9px] px-1 py-0 border-emerald-300 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40">
                                        FEL
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground">{(invoice.products || []).length} productos</div>
                                </TableCell>
                                <TableCell className="text-xs">
                                  <div className="font-semibold">{invoice.customerName}</div>
                                  <div className="text-[10px] text-muted-foreground">ID: {invoice.customerId}</div>
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground">
                                  <div>{invoice.sellerName || 'Joel Eliseo'}</div>
                                  <div className="text-[10px] font-mono">T-{invoice.terminalId || '1'}</div>
                                </TableCell>
                                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                  {invoice.date}
                                </TableCell>
                                <TableCell className="text-xs">
                                  <Badge 
                                    variant={invoice.status === 'Pagado' ? 'secondary' : invoice.status === 'Anulado' ? 'destructive' : 'outline'}
                                    className={cn(
                                      "text-[10px] px-1.5 py-0",
                                      invoice.status === 'Pagado' && "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
                                      isPending && "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
                                      isCredit && "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300"
                                    )}
                                  >
                                    {invoice.status}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right text-xs font-mono">
                                  <div className="font-bold">
                                    {String(invoice.total).startsWith('Q') ? invoice.total : `Q${invoice.total}`}
                                  </div>
                                  {(invoice.remaining || 0) > 0 && (
                                    <div className="text-[10px] text-destructive font-semibold">
                                      Saldo: Q{invoice.remaining.toFixed(2)}
                                    </div>
                                  )}
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                      title="Ver trazabilidad"
                                      onClick={() => setSelectedDetailTransaction({ type: 'invoice', data: invoice })}
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="icon"
                                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                      title="Reimprimir ticket de venta"
                                      onClick={() => handleReprintInvoice(invoice)}
                                    >
                                      <Printer className="h-3.5 w-3.5" />
                                    </Button>
                                    <Button 
                                      size="sm" 
                                      className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs gap-1"
                                      title="Clonar o recuperar al carrito"
                                      onClick={() => handleResumeInvoiceToCart(invoice)}
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      Al Carrito
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          }) : (
                            <TableRow>
                              <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                                <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                No hay ventas o facturas registradas.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                </TabsContent>

                {/* Tab 4: Pedidos y Entregas */}
                <TabsContent value="orders" className="flex-1 min-h-0 pt-2 flex flex-col">
                  <div className="rounded-xl border flex-1 min-h-0 overflow-hidden flex flex-col">
                    <ScrollArea className="flex-1">
                      <Table>
                        <TableHeader className="bg-muted/30 sticky top-0">
                          <TableRow>
                            <TableHead className="text-xs">ID Pedido</TableHead>
                            <TableHead className="text-xs">Cliente</TableHead>
                            <TableHead className="text-xs">Factura Vinculada</TableHead>
                            <TableHead className="text-xs">Fecha</TableHead>
                            <TableHead className="text-xs">Estado Logístico</TableHead>
                            <TableHead className="text-right text-xs">Total</TableHead>
                            <TableHead className="text-right text-xs">Acción</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredOrders.length > 0 ? filteredOrders.map((order, idx) => (
                            <TableRow key={`order-${order.id}-${idx}`}>
                              <TableCell className="font-mono text-xs font-semibold text-primary">
                                {order.id}
                              </TableCell>
                              <TableCell className="text-xs">
                                <div className="font-semibold">{order.customerName}</div>
                                <div className="text-[10px] text-muted-foreground">{(order.products || []).length} productos para entrega</div>
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {order.invoiceId || 'N/A'}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {order.date}
                              </TableCell>
                              <TableCell className="text-xs">
                                <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-purple-50 text-purple-700 border-purple-200">
                                  {order.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-mono font-semibold text-xs">
                                {String(order.total).startsWith('Q') ? order.total : `Q${order.total}`}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                    title="Ver detalle"
                                    onClick={() => setSelectedDetailTransaction({ type: 'order', data: order })}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    className="h-7 text-xs bg-purple-600 hover:bg-purple-700 text-white shadow-xs gap-1"
                                    onClick={() => handleResumeOrderToCart(order)}
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Cargar al Carrito
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          )) : (
                            <TableRow>
                              <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                                <Truck className="h-8 w-8 mx-auto mb-2 opacity-40" />
                                No hay pedidos activos registrados.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </DialogContent>
        </Dialog>

        {/* Indicador de Terminal / Puesto Físico Asignado */}
        {hasAssignedWorkstation && currentTerminal ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/settings"
                className={cn(
                  "h-8 px-2.5 rounded-xl border border-border/70 bg-card hover:bg-muted/60 text-foreground shadow-none transition-all duration-200 flex items-center gap-1.5 group cursor-pointer focus:ring-1 focus:ring-primary/40",
                  !canTerminalSell && "border-amber-500/60 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                )}
                title="Terminal asignada a este puesto de trabajo (Click para ver o cambiar en Ajustes)"
              >
                <Laptop className="h-3.5 w-3.5 shrink-0 text-primary group-hover:scale-105 transition-transform" />
                <span className="hidden group-hover:inline-block max-w-0 group-hover:max-w-[150px] overflow-hidden whitespace-nowrap transition-all duration-200 text-xs font-semibold">
                  {currentTerminal.name} &bull; {currentTerminal.terminalType || 'TPV'}
                </span>
                <span className={cn(
                  "h-2 w-2 rounded-full shrink-0",
                  canTerminalSell ? "bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]" : "bg-amber-500"
                )} />
                <Lock className="h-2.5 w-2.5 text-muted-foreground/70 hidden sm:inline-block" />
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs max-w-xs">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <Laptop className="h-3.5 w-3.5 text-primary" />
                  <span>Equipo Físico: {workstationBinding.deviceId}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Terminal: <strong className="text-foreground">{currentTerminal.name}</strong> ({currentTerminal.terminalType || 'TPV'})
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {canTerminalSell 
                    ? "✅ Autorizado para emitir ventas y cobros." 
                    : "⚠️ Terminal operativa no destinada a ventas."}
                </div>
                <div className="text-[10px] text-primary font-medium pt-1 border-t">
                  ⚙️ Configurado en Ajustes &gt; Terminales (Click para ver)
                </div>
              </div>
            </TooltipContent>
          </Tooltip>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/settings"
                className="h-8 px-2.5 rounded-xl border border-destructive/60 bg-destructive/10 text-destructive hover:bg-destructive/20 shadow-none transition-all duration-200 flex items-center gap-1.5 group cursor-pointer animate-pulse"
                title="Este equipo no tiene terminal asignada (Click para configurar en Ajustes)"
              >
                <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-destructive" />
                <span className="text-xs font-bold whitespace-nowrap">
                  ⚠️ Sin Terminal Asignada
                </span>
              </Link>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs max-w-xs border-destructive/50">
              <div className="flex flex-col gap-1 text-destructive">
                <span className="font-bold flex items-center gap-1">
                  <AlertOctagon className="h-3.5 w-3.5" /> Equipo No Autorizado
                </span>
                <span className="text-[11px] text-foreground">
                  Este equipo físico no tiene una terminal asignada. No se pueden realizar registros en el sistema.
                </span>
                <span className="text-[10px] underline font-semibold text-primary mt-0.5">
                  Click aquí para asignar una terminal en Ajustes &rarr;
                </span>
              </div>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );

  return (
    <>
    {portalNode && createPortal(tpvTopActionsContent, portalNode)}
    <div className="flex flex-col h-full min-h-0">
      <main className="flex-grow min-h-0 flex flex-col">
        {isCompactScreen ? (
          <div className="flex flex-col h-full gap-2.5">
            {/* Selector de pestañas móvil (< lg) */}
            <div className="flex items-center p-1 bg-muted/80 rounded-xl gap-1 shrink-0 border">
              <button
                type="button"
                onClick={() => setMobileTab('products')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all",
                  mobileTab === 'products' ? "bg-background text-foreground shadow-xs font-bold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Package className="h-4 w-4" />
                <span>Catálogo ({filteredProducts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('cart')}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all relative",
                  mobileTab === 'cart' ? "bg-background text-foreground shadow-xs font-bold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Carrito ({cart.length > 0 ? `${cart.length} • Q${cartTotal.toFixed(2)}` : 'Vacío'})</span>
                {cart.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                )}
              </button>
            </div>

            {/* Vista activa en móvil */}
            <div className="flex-grow min-h-0 relative">
              {mobileTab === 'products' ? (
                <>
                  <div className={cn("h-full", cart.length > 0 && "pb-16")}>
                    {catalogCard}
                  </div>
                  {cart.length > 0 && (
                    <div className="fixed bottom-3 left-3 right-3 z-30">
                      <Button
                        onClick={() => setMobileTab('cart')}
                        className="w-full h-12 shadow-xl rounded-xl flex items-center justify-between px-4 bg-primary text-primary-foreground font-semibold"
                      >
                        <div className="flex items-center gap-2">
                          <ShoppingCart className="h-5 w-5" />
                          <span>{cart.length} {cart.length === 1 ? 'producto' : 'productos'} ({cart.reduce((sum, i) => sum + i.qty, 0)} uds)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-base font-bold">Q{cartTotal.toFixed(2)}</span>
                          <span className="text-xs bg-primary-foreground/20 px-2.5 py-1 rounded-md">Ver Carrito →</span>
                        </div>
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="h-full">
                  {cartCard}
                </div>
              )}
            </div>
          </div>
        ) : (
          <ResizablePanelGroup direction="horizontal" className="h-full">
            <ResizablePanel defaultSize={66}>
              {catalogCard}
            </ResizablePanel>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize={34}>
              {cartCard}
            </ResizablePanel>
          </ResizablePanelGroup>
        )}
      </main>
    </div>
      
       <Dialog open={historyDialogOpen} onOpenChange={setHistoryDialogOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-primary" />
              Historial de Compras: {selectedCustomer.name}
            </DialogTitle>
            <DialogDescription>
              Consulta facturas previas y envía productos o facturas completas al carrito directamente con control inteligente de existencias y traslados.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {loadingHistory ? (
              <div className="h-[280px] flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="text-sm">Consultando facturas históricas en la base de datos...</p>
              </div>
            ) : (
              <ScrollArea className="h-[430px] pr-2">
                {customerPurchases.length > 0 ? (
                  <Accordion type="single" collapsible className="space-y-2">
                    {customerPurchases.map((purchase) => (
                      <AccordionItem 
                        value={purchase.invoice} 
                        key={purchase.invoice}
                        className="border rounded-xl px-3 py-1 bg-card/60 shadow-xs"
                      >
                        <AccordionTrigger className="text-sm hover:no-underline py-2.5">
                          <div className="flex items-center justify-between w-full pr-3 text-left">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-foreground">Factura #{purchase.invoice}</span>
                                <Badge variant="outline" className={`text-[10px] ${purchase.branchId === 'branch-sucursal-2' ? 'border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-300' : 'border-blue-500 text-blue-700 bg-blue-50 dark:bg-blue-950/30 dark:text-blue-300'}`}>
                                  {purchase.branchId === 'branch-sucursal-2' ? 'Sujchay' : 'Casa Matriz'}
                                </Badge>
                              </div>
                              <span className="text-xs text-muted-foreground">({purchase.date})</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={purchase.status === 'Pagado' ? 'secondary' : 'outline'} className="text-[10px]">
                                {purchase.status || 'Pagado'}
                              </Badge>
                              <span className="font-bold text-primary font-mono">{purchase.total}</span>
                            </div>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-1 pb-3">
                          <div className="flex items-center justify-between px-2.5 py-1.5 mb-2 bg-muted/40 rounded-lg border border-border/50">
                            <span className="text-xs text-muted-foreground font-medium">
                              {purchase.products.length} {purchase.products.length === 1 ? 'artículo' : 'artículos'} en Factura #{purchase.invoice}
                            </span>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="h-7 text-xs gap-1.5 font-semibold text-primary hover:text-primary-foreground hover:bg-primary transition-all shadow-xs"
                              onClick={() => handleAddWholeInvoiceToCart(purchase)}
                              disabled={addingHistoricalSku !== null}
                            >
                              {addingHistoricalSku === `invoice-${purchase.invoice}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              Cargar Factura al Carrito
                            </Button>
                          </div>
                          <Table>
                            <TableHeader>
                              <TableRow className="border-b text-[11px] text-muted-foreground">
                                <TableHead className="h-7 py-0">Producto</TableHead>
                                <TableHead className="h-7 py-0 text-center w-16">Cant.</TableHead>
                                <TableHead className="h-7 py-0 text-right w-24">Precio Unit.</TableHead>
                                <TableHead className="h-7 py-0 text-right w-28">Acción</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {purchase.products.map((p, i) => (
                                <TableRow key={i} className="border-b/50 hover:bg-muted/30">
                                  <TableCell className="py-2 text-xs font-medium">
                                    <p className="leading-tight text-foreground font-medium">{p.name}</p>
                                    <p className="text-[10px] font-mono text-muted-foreground">{p.sku}</p>
                                  </TableCell>
                                  <TableCell className="py-2 text-xs text-center font-bold">{p.qty}</TableCell>
                                  <TableCell className="py-2 text-xs text-right font-mono">Q{Number(p.price || 0).toFixed(2)}</TableCell>
                                  <TableCell className="py-2 text-right">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="h-7 px-2.5 text-xs gap-1.5 hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
                                      onClick={() => handleAddHistoricalProductToCart(p)}
                                      disabled={addingHistoricalSku !== null}
                                    >
                                      {addingHistoricalSku === p.sku ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <ShoppingCart className="h-3 w-3" />
                                      )}
                                      <span>+ Carrito</span>
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                ) : (
                  <div className="py-12 text-center text-muted-foreground">
                    <p className="font-semibold text-sm">Sin historial de compras registrado.</p>
                    <p className="text-xs mt-1">Este cliente no registra facturas previas en la base de datos.</p>
                  </div>
                )}
              </ScrollArea>
            )}
          </div>
          <DialogFooter className="flex items-center justify-between sm:justify-between w-full">
            <span className="text-xs text-muted-foreground">
              {customerPurchases.length > 0 && `${customerPurchases.length} factura(s) encontrada(s)`}
            </span>
            <Button type="button" variant="secondary" onClick={() => setHistoryDialogOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Dialog open={isCalculatorOpen} onOpenChange={setIsCalculatorOpen}>
        <DialogContent className="sm:max-w-sm p-0 border border-border bg-card shadow-2xl rounded-2xl overflow-hidden">
          <DialogHeader>
            <DialogTitle className="sr-only">Calculadora Avanzada</DialogTitle>
          </DialogHeader>
            <AdvancedCalculator onResult={handleCalculatorResult} />
        </DialogContent>
      </Dialog>
      
      <Dialog open={productDetailModalOpen} onOpenChange={setProductDetailModalOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[92vh] flex flex-col p-6">
          {selectedProductForDetail && (
            <>
              <DialogHeader className="pb-2.5 border-b shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <DialogTitle className="text-xl font-bold tracking-tight text-foreground">{selectedProductForDetail.name}</DialogTitle>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground">
                      <span className="font-mono font-semibold text-foreground">
                        SKU: {selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || selectedProductForDetail.id}
                      </span>
                      <span>•</span>
                      <span className="font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px]">
                        {selectedProductForDetail.family?.name || 'General'}
                      </span>
                      <span>•</span>
                      <span className="font-mono text-[11px]">ID: {selectedProductForDetail.id}</span>
                      {selectedProductForDetail.isService && (
                        <Badge variant="outline" className="text-[10px] text-sky-600 border-sky-400">Servicio</Badge>
                      )}
                    </div>
                  </div>
                </div>
              </DialogHeader>

              <Tabs defaultValue="existencias" className="w-full flex-grow flex flex-col overflow-hidden pt-1">
                <TabsList className="grid w-full grid-cols-3 h-9 p-1 bg-muted/60 mb-2 shrink-0">
                  <TabsTrigger value="existencias" className="flex items-center gap-1.5 text-xs font-semibold">
                    <Boxes className="h-3.5 w-3.5" />
                    Existencias y Precios
                  </TabsTrigger>
                  <TabsTrigger value="ficha-tecnica" className="flex items-center gap-1.5 text-xs font-semibold">
                    <FileText className="h-3.5 w-3.5" />
                    Ficha Técnica
                  </TabsTrigger>
                  <TabsTrigger value="referencias" className="flex items-center gap-1.5 text-xs font-semibold">
                    <Bookmark className="h-3.5 w-3.5" />
                    Datos de Referencia
                  </TabsTrigger>
                </TabsList>

                {/* Pestaña 1: Existencias y Precios */}
                <TabsContent value="existencias" className="flex-grow overflow-y-auto space-y-4 pr-1 mt-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 pb-2">
                    <div className="flex flex-col items-center justify-center gap-2.5">
                       <div className="relative rounded-xl overflow-hidden border shadow-xs bg-muted/20 w-[200px] h-[200px] flex items-center justify-center">
                         <Image
                            src={selectedProductForDetail.images?.[selectedDetailImageIndex]?.url || selectedProductForDetail.images?.[0]?.url || 'https://placehold.co/400x400.png'}
                            alt={selectedProductForDetail.name}
                            width={200}
                            height={200}
                            className="rounded-xl object-cover aspect-square w-full h-full"
                            data-ai-hint="product image"
                          />
                          {(selectedProductForDetail.images?.[selectedDetailImageIndex]?.url || '').includes('googleusercontent') && (
                            <Badge variant="secondary" className="absolute bottom-1.5 left-1.5 text-[8.5px] px-1 py-0 bg-background/85 backdrop-blur-xs text-primary font-medium flex items-center gap-0.5">
                              <Cloud className="h-2.5 w-2.5" />
                              Drive
                            </Badge>
                          )}
                       </div>

                       {/* Tira de Miniaturas Múltiples */}
                       {(selectedProductForDetail.images || []).length > 1 && (
                         <div className="flex items-center gap-1.5 overflow-x-auto max-w-[210px] p-0.5">
                           {(selectedProductForDetail.images || []).map((img, idx) => (
                             <button
                               key={img.id || idx}
                               type="button"
                               onClick={() => setSelectedDetailImageIndex(idx)}
                               className={cn(
                                 "w-9 h-9 rounded-lg border overflow-hidden shrink-0 transition-all bg-background",
                                 selectedDetailImageIndex === idx ? "ring-2 ring-primary border-primary shadow-xs" : "opacity-60 hover:opacity-100"
                               )}
                               title={`Ver imagen ${idx + 1}`}
                             >
                               <Image src={img.url} alt="" width={36} height={36} className="object-cover w-full h-full" />
                             </button>
                           ))}
                         </div>
                       )}

                       <div className="flex flex-wrap gap-1.5 justify-center">
                           {selectedProductForDetail.attributes?.color && <Badge variant="secondary" className="text-xs">{selectedProductForDetail.attributes.color}</Badge>}
                           {selectedProductForDetail.attributes?.size && <Badge variant="secondary" className="text-xs">{selectedProductForDetail.attributes.size}</Badge>}
                       </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground mb-1">Descripción</h4>
                        <p className="text-sm text-foreground leading-snug line-clamp-3">{selectedProductForDetail.description || selectedProductForDetail.name}</p>
                      </div>

                      <div>
                        <h4 className="font-semibold text-xs uppercase tracking-wider text-muted-foreground mb-1.5">Tarifas de Precios</h4>
                        <Table>
                          <TableBody>
                            {selectedProductForDetail.prices.map(p => (
                              <TableRow key={p.tierId} className="h-8">
                                <TableCell className="text-xs font-medium py-1.5">{p.tierName}</TableCell>
                                <TableCell className="text-right font-bold text-sm text-primary py-1.5 font-mono">Q{p.price.toFixed(2)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </div>

                  {/* Sección de Existencias por Sucursal y Bodega Física a ancho completo */}
                  {(() => {
                    const allStocks = selectedProductForDetail.stock || [];
                    const availableCount = allStocks.filter(s => s.quantity > 0).length;
                    const filteredStocks = allStocks.filter(s => {
                      if (stockModalOnlyAvailable && s.quantity <= 0) return false;
                      if (!stockModalFilterText) return true;
                      const q = stockModalFilterText.toLowerCase();
                      const isSujchay =
                        s.warehouseId === 3 ||
                        String(s.warehouseName).toLowerCase().includes('sujchay') ||
                        s.branchCode === 'SUJCHAY';
                      const branchName = isSujchay ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz (Tacaná)';
                      return branchName.toLowerCase().includes(q) || String(s.warehouseName).toLowerCase().includes(q);
                    });

                    return (
                      <div className="border-t border-border/70 pt-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                          <div>
                            <h4 className="font-semibold text-sm flex items-center gap-1.5 text-foreground">
                              <Boxes className="h-4 w-4 text-primary" />
                              Existencias por Sucursal y Bodega Física
                            </h4>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              {stockModalOnlyAvailable
                                ? `Mostrando por defecto ${filteredStocks.length} bodega(s) con existencias activas`
                                : `Mostrando todas las ${filteredStocks.length} bodegas en la red`}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-muted-foreground bg-muted/70 px-2.5 py-0.5 rounded-full border self-start sm:self-auto">
                            Total: {allStocks.reduce((acc, s) => acc + (s.quantity || 0), 0)} unids.
                          </span>
                        </div>

                        {/* Controles de búsqueda y filtro escalable */}
                        <div className="flex items-center gap-2 mb-2.5">
                          <div className="relative flex-grow">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input
                              placeholder="Buscar sucursal o bodega (ej. Sujchay, Matriz, Ventas)..."
                              value={stockModalFilterText}
                              onChange={(e) => setStockModalFilterText(e.target.value)}
                              className="pl-8 h-8 text-xs bg-muted/40 rounded-lg border-border/70"
                            />
                          </div>
                          <Button
                            type="button"
                            variant={stockModalOnlyAvailable ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setStockModalOnlyAvailable(!stockModalOnlyAvailable)}
                            className="h-8 text-xs shrink-0 font-medium gap-1.5"
                          >
                            <Filter className="h-3 w-3" />
                            <span>{stockModalOnlyAvailable ? `Solo con stock (${availableCount})` : `Ver todas (${allStocks.length})`}</span>
                          </Button>
                        </div>

                        <div className="border border-border/70 rounded-xl overflow-hidden bg-card shadow-2xs max-h-56 overflow-y-auto">
                          <Table>
                            <TableHeader className="bg-muted/40 sticky top-0 z-10 shadow-[0_1px_0_0_hsl(var(--border))]">
                              <TableRow className="border-b border-border/60 text-xs">
                                <TableHead className="py-2 text-xs font-semibold text-muted-foreground">Sucursal</TableHead>
                                <TableHead className="py-2 text-xs font-semibold text-muted-foreground">Bodega Física</TableHead>
                                <TableHead className="py-2 text-right text-xs font-semibold text-muted-foreground">Existencias</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody className="divide-y divide-border/40">
                              {filteredStocks.length > 0 ? (
                                filteredStocks.map((s, idx) => {
                                  const isSujchay =
                                    s.warehouseId === 3 ||
                                    String(s.warehouseName).toLowerCase().includes('sujchay') ||
                                    s.branchCode === 'SUJCHAY';
                                  const whConfig = getWarehouseConfig(s.warehouseId || s.warehouseName);
                                  const WhIcon = whConfig.Icon;
                                  return (
                                    <TableRow key={`${s.warehouseId}-${idx}`} className="hover:bg-muted/30">
                                      <TableCell className="py-2">
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            'text-[11px] font-semibold w-fit',
                                            isSujchay
                                              ? 'border-amber-500/80 text-amber-800 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300'
                                              : 'border-blue-500/80 text-blue-800 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-300'
                                          )}
                                        >
                                          <Store className="h-3 w-3 mr-1 inline" />
                                          {isSujchay ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz (Tacaná)'}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="py-2">
                                        <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                                          <WhIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                          <span>{s.warehouseName}</span>
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-right py-2 font-mono">
                                        <span
                                          className={cn(
                                            'text-base font-bold',
                                            s.quantity > 0
                                              ? 'text-emerald-600 dark:text-emerald-400 font-extrabold'
                                              : 'text-muted-foreground/60 font-semibold'
                                          )}
                                        >
                                          {s.quantity}
                                        </span>
                                      </TableCell>
                                    </TableRow>
                                  );
                                })
                              ) : (
                                <TableRow>
                                  <TableCell colSpan={3} className="text-center py-6 text-xs text-muted-foreground">
                                    No se encontraron bodegas que coincidan con el filtro actual.
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    );
                  })()}
                </TabsContent>

                {/* Pestaña 2: Ficha Técnica y Características */}
                <TabsContent value="ficha-tecnica" className="flex-grow overflow-y-auto space-y-4 pr-1 mt-0 pt-2">
                  {/* Descripción extendida */}
                  <div className="bg-muted/30 border border-border/70 rounded-xl p-3.5">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-primary" />
                      Descripción y Uso del Producto
                    </h4>
                    <p className="text-sm text-foreground leading-relaxed">
                      {selectedProductForDetail.description || selectedProductForDetail.name}
                    </p>
                  </div>

                  {/* Cuadrícula de Especificaciones Físicas y Técnicas */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Medida / Calibre</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Tag className="h-3.5 w-3.5 text-primary" />
                        {selectedProductForDetail.attributes?.size || 'Estándar'}
                      </p>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Color / Acabado</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full border bg-amber-500 inline-block" />
                        {selectedProductForDetail.attributes?.color || 'N/A / Acabado de Fábrica'}
                      </p>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Tipo de Artículo</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Package className="h-3.5 w-3.5 text-primary" />
                        {selectedProductForDetail.isService ? 'Servicio / Mano de obra' : 'Bien físico inventariable'}
                      </p>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Familia / Categoría</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <Building className="h-3.5 w-3.5 text-primary" />
                        {selectedProductForDetail.family?.name || 'General'}
                      </p>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Régimen de Impuesto</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5 font-mono">
                        <Banknote className="h-3.5 w-3.5 text-emerald-600" />
                        IVA 12% ({selectedProductForDetail.tax?.rate ? (selectedProductForDetail.tax.rate * 100).toFixed(0) : '12'}%)
                      </p>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground">Garantía Comercial</span>
                      <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Garantía Estándar (3 Meses)
                      </p>
                    </div>
                  </div>

                  {/* Bloque de Identificación, Códigos y Números de Serie */}
                  <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Barcode className="h-3.5 w-3.5 text-primary" />
                      Identificación, Códigos de Barra y Trazabilidad Serial
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                          <span className="text-muted-foreground font-medium">Código SKU:</span>
                          <span className="font-mono font-bold text-foreground">
                            {selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || selectedProductForDetail.id}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                          <span className="text-muted-foreground font-medium">Código EAN-13 / Barra:</span>
                          <span className="font-mono font-bold text-foreground">
                            {selectedProductForDetail.codes.find(c => c.type === 'EAN')?.value || selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || 'N/A'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                          <span className="text-muted-foreground font-medium">ID Interno BD:</span>
                          <span className="font-mono font-semibold text-muted-foreground">{selectedProductForDetail.id}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-muted-foreground flex items-center gap-1">
                              <Hash className="h-3.5 w-3.5 text-primary" />
                              Control de Serie / Lote:
                            </span>
                            <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/30">
                              Serie por Lote / Registro
                            </Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground leading-snug">
                            Habilitado para asignación de número de serie individual o lote en cada comanda o factura.
                          </p>
                        </div>

                        <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 flex items-center justify-between">
                          <span className="font-medium text-muted-foreground">Total Ventas Históricas:</span>
                          <span className="font-mono font-bold text-foreground">
                            {selectedProductForDetail.salesCount || 0} unidades despachadas
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* Pestaña 3: Datos de Referencia */}
                <TabsContent value="referencias" className="flex-grow overflow-y-auto space-y-4 pr-1 mt-0 pt-2">
                  {/* Resumen de Referencias Clave */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                        <Tag className="h-3 w-3 text-primary" />
                        Referencia de Catálogo (SKU)
                      </span>
                      <p className="text-base font-bold font-mono text-foreground">
                        {selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || selectedProductForDetail.id}
                      </p>
                      <span className="text-[10px] text-muted-foreground">Código maestro del catálogo</span>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                        <Barcode className="h-3 w-3 text-primary" />
                        Referencia de Fábrica / MPN
                      </span>
                      <p className="text-base font-bold font-mono text-foreground">
                        {selectedProductForDetail.codes.find(c => c.type === 'EAN')?.value || `REF-${selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || selectedProductForDetail.id}`}
                      </p>
                      <span className="text-[10px] text-muted-foreground">Part number del fabricante</span>
                    </div>

                    <div className="border border-border/70 rounded-xl p-3 bg-card shadow-2xs space-y-1">
                      <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                        <Building className="h-3 w-3 text-primary" />
                        Origen del Registro
                      </span>
                      <p className="text-sm font-bold text-foreground flex items-center gap-1.5 mt-0.5">
                        <Store className="h-4 w-4 text-primary" />
                        Casa Matriz (Tacaná)
                      </p>
                      <span className="text-[10px] text-muted-foreground">Sede donde fue dado de alta</span>
                    </div>
                  </div>

                  {/* Barra de Perfil / Modo de Vista para Auditoría */}
                  <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-muted/30 border border-border/50 text-xs">
                    <div className="flex items-center gap-1.5 text-muted-foreground text-[11px]">
                      <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                      <span>Sesión: <strong className="text-foreground">{user?.name || 'Joel Eliseo'}</strong> ({user?.role || 'Admin'})</span>
                    </div>
                    {hasPurchasingRole && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSellerViewMode(!sellerViewMode)}
                        className="h-6 text-[11px] px-2 gap-1.5 font-medium text-muted-foreground hover:text-foreground hover:bg-background/80"
                      >
                        {sellerViewMode ? (
                          <>
                            <Eye className="h-3 w-3 text-amber-600" />
                            <span>Viendo como Vendedor (Clic para Modo Compras)</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3 text-muted-foreground" />
                            <span>Simular Vista Vendedor</span>
                          </>
                        )}
                      </Button>
                    )}
                  </div>

                  {/* 1. Datos de Compra y Proveedor (Gobernado por Rol) */}
                  {canViewCommercialCost ? (
                    <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Truck className="h-3.5 w-3.5 text-primary" />
                          Datos de Compra y Proveedor de Referencia
                        </h4>
                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                          Acceso Compras / Gerencia
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Proveedor Habitual:</span>
                            <span className="font-semibold text-foreground">
                              {selectedProductForDetail.suppliers?.[0]?.name || 'Distribuidora Ferretera Central (Diferacsa)'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Costo de Adquisición (Ref.):</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              Q{((selectedProductForDetail.prices.find(p => p.tierName === 'Normal')?.price || 0) * 0.72).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Margen Estimado s/Costo:</span>
                            <span className="font-mono font-bold text-foreground">~28.0%</span>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Fecha Última Compra:</span>
                            <span className="font-mono text-foreground">
                              {selectedProductForDetail.suppliers?.[0]?.lastPurchaseDate || '21/11/2026'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Referencia / Factura Proveedor:</span>
                            <span className="font-mono font-semibold text-foreground">
                              DOC-PROV-{(selectedProductForDetail.codes.find(c => c.type === 'SKU')?.value || '101').slice(-4)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2 rounded-lg bg-muted/40 border border-border/60">
                            <span className="text-muted-foreground font-medium">Plazo de Reposición (Lead Time):</span>
                            <span className="font-bold text-primary">2 a 3 días hábiles</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Vista Restringida para Vendedores / Mostrador: SOLO Plazo de Reposición y Tiempo de Entrega */
                    <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-primary" />
                          Plazo de Reposición y Tiempo de Entrega del Proveedor
                        </h4>
                        <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30">
                          Información para Mostrador / Ventas
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
                          <span className="text-[10.5px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Tiempo Estimado de Entrega de Fábrica
                          </span>
                          <p className="text-xl font-extrabold text-primary flex items-center gap-2">
                            <Clock className="h-5 w-5" />
                            2 a 3 días hábiles
                          </p>
                          <p className="text-[11px] text-muted-foreground leading-snug">
                            Si el producto no tiene existencias en sala, puedes confirmarle al cliente en mostrador que el proveedor entrega la reposición en 2 a 3 días hábiles.
                          </p>
                        </div>

                        <div className="p-3 rounded-xl bg-muted/40 border border-border/60 space-y-2 flex flex-col justify-between">
                          <div>
                            <span className="text-[10.5px] font-semibold text-muted-foreground uppercase tracking-wider">
                              Disponibilidad para Encargo
                            </span>
                            <p className="text-sm font-bold text-foreground mt-0.5 flex items-center gap-1.5">
                              <Check className="h-4 w-4 text-emerald-600" />
                              Disponible bajo Pedido Especial
                            </p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Puedes registrar un anticipo o reserva para asegurar el producto al cliente.
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 pt-1 text-[10.5px] text-muted-foreground border-t border-border/40">
                            <Lock className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span>Costos de compra y datos de proveedor confidenciales (exclusivo Compras/Admin).</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 2. Referencias de Ubicación Física en Almacén (Picking & Layout) */}
                  <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      Referencias de Ubicación Física (Bodega & Picking)
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                      <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Sector / Área</span>
                        <p className="font-bold text-sm text-foreground">SECTOR A</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Pasillo</span>
                        <p className="font-bold text-sm text-foreground">PASILLO 03</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Estante / Rack</span>
                        <p className="font-bold text-sm text-foreground">EST-B2</p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-muted/40 border border-border/60 space-y-0.5">
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Nivel / Gaveta</span>
                        <p className="font-bold text-sm text-foreground">NIVEL 1</p>
                      </div>
                    </div>
                  </div>

                  {/* 3. Presentación, Empaque y Medidas Logísticas */}
                  <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Package className="h-3.5 w-3.5 text-primary" />
                        Presentación, Empaque y Medidas Logísticas
                      </h4>
                      <div className="flex gap-1.5">
                        <Badge variant="outline" className="text-[10px] bg-muted/50">Pallet / Caja Máster</Badge>
                        <Badge variant="outline" className="text-[10px] bg-muted/50">Medidas Estándar</Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {/* Formato de Recepción desde Proveedor */}
                      <div className="space-y-2 p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="font-bold text-[11px] text-foreground flex items-center gap-1.5">
                          <Boxes className="h-3.5 w-3.5 text-primary" />
                          Formato de Entrega del Proveedor
                        </span>
                        <div className="space-y-1.5 text-muted-foreground text-[11px]">
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Presentación proveedor:</span>
                            <strong className="text-foreground">Caja Máster / Pallet</strong>
                          </div>
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Unidades por caja:</span>
                            <strong className="text-foreground">24 unidades / caja</strong>
                          </div>
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Configuración de Pallet:</span>
                            <strong className="text-foreground">48 cajas (1,152 unidades)</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Empaque individual:</span>
                            <strong className="text-foreground">Blíster termosellado con tornillería</strong>
                          </div>
                        </div>
                      </div>

                      {/* Unidades de Medida: Peso y Volumen */}
                      <div className="space-y-2 p-3 rounded-xl bg-muted/40 border border-border/60">
                        <span className="font-bold text-[11px] text-foreground flex items-center gap-1.5">
                          <Scale className="h-3.5 w-3.5 text-primary" />
                          Unidades de Medida (Peso y Volumen)
                        </span>
                        <div className="space-y-1.5 text-muted-foreground text-[11px]">
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Peso neto unitario:</span>
                            <strong className="text-foreground font-mono">0.42 kg / unidad</strong>
                          </div>
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Peso bruto de empaque:</span>
                            <strong className="text-foreground font-mono">10.80 kg / caja máster</strong>
                          </div>
                          <div className="flex justify-between border-b border-border/40 pb-1">
                            <span>Dimensiones de unidad:</span>
                            <strong className="text-foreground font-mono">18.5 × 12.0 × 6.5 cm</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Volumen cúbico:</span>
                            <strong className="text-foreground font-mono">0.0014 m³ (0.038 m³ / caja)</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4. Referencias Cruzadas y Productos Sustitutos con Motor Predictivo HNSW / Vectorial */}
                  <div className="border border-border/70 rounded-xl p-3.5 bg-card shadow-2xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-primary" />
                          Catálogo Predictivo & Referencias Cruzadas
                        </h4>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Búsqueda vectorial en memoria (&lt;1ms). Ponderación por sinónimos técnicos ferreteros y bono comercial por stock en sala.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 self-start sm:self-auto">
                        <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30 font-mono">
                          Motor Vectorial HNSW
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {substituteRecommendations.length} alternativas
                        </Badge>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {substituteRecommendations.map((rec) => {
                        const sub = rec.product;
                        const subWhStock = rec.stockInWarehouse;
                        const subTotalStock = rec.totalNetworkStock;
                        const subPrice = getProductPriceForTier(sub, activePriceTier);
                        const hasImmediateStock = rec.hasImmediateStock;
                        const hasAnyStock = subTotalStock > 0;

                        return (
                          <div 
                            key={sub.id} 
                            className="border border-border/70 rounded-xl p-3 bg-muted/20 hover:bg-muted/40 transition-colors flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-2">
                              <div className="flex items-start gap-2.5">
                                <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0 border border-border/60 overflow-hidden">
                                  {sub.images?.[0]?.url ? (
                                    <Image 
                                      src={sub.images[0].url} 
                                      alt={sub.name} 
                                      width={40} 
                                      height={40} 
                                      className="object-cover w-full h-full"
                                    />
                                  ) : (
                                    <Package className="h-5 w-5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-grow">
                                  <div className="flex items-center gap-1.5">
                                    <Badge variant="secondary" className="text-[9px] px-1.5 py-0 font-mono">
                                      {sub.codes.find(c => c.type === 'SKU')?.value || sub.id}
                                    </Badge>
                                    <Badge className="bg-primary/15 text-primary border-primary/20 text-[9px] px-1.5 py-0 font-bold flex items-center gap-0.5">
                                      <Zap className="h-2.5 w-2.5" />
                                      {rec.similarityScore}% Afinidad
                                    </Badge>
                                  </div>
                                  <h5 className="font-semibold text-xs text-foreground truncate mt-0.5" title={sub.name}>
                                    {sub.name}
                                  </h5>
                                  <div className="flex items-center justify-between mt-1">
                                    <span className="text-xs font-bold text-primary font-mono">
                                      Q{subPrice.toFixed(2)}
                                    </span>
                                    {hasImmediateStock ? (
                                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] font-semibold py-0">
                                        <Check className="h-3 w-3 mr-1" /> En sala: {subWhStock} unids.
                                      </Badge>
                                    ) : hasAnyStock ? (
                                      <Badge variant="outline" className="text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px] py-0">
                                        Red: {subTotalStock} unids.
                                      </Badge>
                                    ) : (
                                      <Badge variant="secondary" className="text-[10px] py-0 text-muted-foreground">
                                        Sin stock
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Compatibilidad / Motivo semántico */}
                              <div className="px-2 py-1 rounded bg-muted/60 border border-border/50 text-[10.5px] text-muted-foreground flex items-center gap-1.5">
                                <Sparkles className="h-3 w-3 text-primary shrink-0" />
                                <span className="truncate">{rec.compatibilityReason}</span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-border/40 flex items-center justify-between">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-7 text-[11px] px-2 text-muted-foreground hover:text-foreground"
                                onClick={() => {
                                  setSelectedProductForDetail(sub);
                                }}
                              >
                                <Info className="h-3 w-3 mr-1" />
                                Ver Ficha
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={!hasAnyStock}
                                className={cn(
                                  "h-7 text-xs px-2.5 font-semibold gap-1",
                                  hasImmediateStock 
                                    ? "bg-primary text-primary-foreground hover:bg-primary/90" 
                                    : "bg-amber-600 text-white hover:bg-amber-700"
                                )}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToCart(sub, 1);
                                  toast({
                                    title: "Sustituto añadido al carrito",
                                    description: `${sub.name} se agregó con tarifa ${activePriceTier}.`,
                                  });
                                }}
                              >
                                <ShoppingCart className="h-3.5 w-3.5" />
                                {hasImmediateStock ? "Agregar al Carrito" : "Añadir (Reserva)"}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              <DialogFooter className="pt-2 border-t mt-2">
                <Button type="button" onClick={() => setProductDetailModalOpen(false)}>Cerrar</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

    <Dialog open={isAddressModalOpen} onOpenChange={setIsAddressModalOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Dirección de Entrega</DialogTitle>
                <DialogDescription>Selecciona o añade una dirección para enviar el pedido.</DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                <RadioGroup value={selectedDeliveryAddressId} onValueChange={setSelectedDeliveryAddressId} className="space-y-2">
                    {selectedCustomer.addresses.map(addr => (
                        <Label key={addr.id} htmlFor={`addr-${addr.id}`} className="flex items-start gap-3 border rounded-md p-3 cursor-pointer has-[:checked]:border-primary">
                             <RadioGroupItem value={addr.id.toString()} id={`addr-${addr.id}`} className="mt-1" />
                             <div>
                                <p className="font-medium">{addr.street}</p>
                                <p className="text-sm text-muted-foreground">{addr.city}</p>
                                {addr.isPrimary && <Badge variant="outline" className="mt-1">Principal</Badge>}
                             </div>
                        </Label>
                    ))}
                </RadioGroup>
                
                <Button variant="outline" size="sm" onClick={() => setIsAddingNewAddress(!isAddingNewAddress)}>
                    <MapPin className="mr-2 h-4 w-4" />
                    {isAddingNewAddress ? 'Cancelar' : 'Añadir Nueva Dirección'}
                </Button>

                {isAddingNewAddress && (
                    <div className="p-4 border rounded-lg space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="new-street">Dirección</Label>
                            <Input id="new-street" value={newAddress.street} onChange={e => setNewAddress({...newAddress, street: e.target.value})} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="new-city">Ciudad / Municipio</Label>
                            <Input id="new-city" value={newAddress.city} onChange={e => setNewAddress({...newAddress, city: e.target.value})} />
                        </div>
                    </div>
                )}
            </div>
            <DialogFooter>
                <Button variant="secondary" onClick={() => setIsAddressModalOpen(false)}>Cancelar Pedido</Button>
                <Button onClick={confirmSaveOrder}>Confirmar Pedido</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="absolute left-[-9999px] top-0">
          <div ref={printableReceiptRef}>
              {receiptData && (() => {
                const cfg = loadWorkstationPrintConfig();
                const tpvProfile = cfg.profiles.ticket_tpv;
                return (
                  <PrintableReceipt
                    {...receiptData}
                    widthMm={tpvProfile.paperFormat === '58mm' ? '58' : '80'}
                    footerNote={cfg.ticketFooterNote}
                    sellerName={receiptData.sellerName || user?.name}
                    terminalName={receiptData.terminalName || currentTerminal?.name}
                  />
                );
              })()}
          </div>
          <div ref={printableReservationReceiptRef}>
              {reservationReceiptData && <PrintableReservationReceipt {...reservationReceiptData} />}
          </div>
      </div>
      <Dialog open={isReservationModalOpen} onOpenChange={setIsReservationModalOpen}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Bookmark className="h-5 w-5 text-primary" />
                        Crear Apartado o Encargo Comercial
                    </DialogTitle>
                    <DialogDescription>
                        {reservationState?.product?.name} • Cliente: <strong className="text-foreground">{selectedCustomer?.name || 'Cliente'}</strong>
                    </DialogDescription>
                </DialogHeader>
                {reservationState && (() => {
                    const isApartado = reservationState.type === 'apartado';
                    const total = reservationState.quantity * reservationState.price;
                    const minPct = isApartado
                        ? (settings?.reservationSettings?.apartadoMinAdvancePercentage ?? 20)
                        : (settings?.reservationSettings?.encargoMinAdvancePercentage ?? 50);
                    const minAdvance = (total * minPct) / 100;
                    const holdDays = settings?.reservationSettings?.apartadoMaxHoldDays ?? 30;
                    const leadDays = settings?.reservationSettings?.encargoDefaultLeadDays ?? 7;
                    const remaining = Math.max(0, total - (reservationState.advancePayment || 0));

                    return (
                        <div className="py-2 space-y-4">
                            {/* Selector de Tipo de Operación */}
                            <div className="grid grid-cols-2 gap-2 p-1 bg-muted/40 rounded-xl border">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newMin = (total * (settings?.reservationSettings?.apartadoMinAdvancePercentage ?? 20)) / 100;
                                        setReservationState({ ...reservationState, type: 'apartado', advancePayment: Math.round(newMin * 100) / 100 });
                                    }}
                                    className={cn(
                                        "py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all",
                                        isApartado
                                            ? "bg-background text-amber-700 dark:text-amber-300 shadow-xs border border-amber-300"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Boxes className="h-4 w-4 text-amber-600" />
                                    Apartado (Con Stock)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newMin = (total * (settings?.reservationSettings?.encargoMinAdvancePercentage ?? 50)) / 100;
                                        setReservationState({ ...reservationState, type: 'encargo', advancePayment: Math.round(newMin * 100) / 100 });
                                    }}
                                    className={cn(
                                        "py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all",
                                        !isApartado
                                            ? "bg-background text-blue-700 dark:text-blue-300 shadow-xs border border-blue-300"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    <Truck className="h-4 w-4 text-blue-600" />
                                    Encargo (Bajo Pedido)
                                </button>
                            </div>

                            {/* Banner Informativo de Reglas Comerciales Activas */}
                            {isApartado ? (
                                <div className="p-3 rounded-xl border border-amber-200 bg-amber-500/10 space-y-1 text-xs">
                                    <div className="flex items-center justify-between font-semibold text-amber-900 dark:text-amber-200">
                                        <span>Regla de Apartado Activa</span>
                                        <Badge variant="outline" className="text-[10px] bg-background">Reserva física</Badge>
                                    </div>
                                    <p className="text-[11px] text-amber-800 dark:text-amber-300">
                                        Congela stock local por <strong>{holdDays} días</strong> (vigente hasta {format(addDays(new Date(), holdDays), 'dd/MM/yyyy')}). Anticipo mínimo requerido: <strong>{minPct}%</strong> (Q{minAdvance.toFixed(2)}).
                                    </p>
                                </div>
                            ) : (
                                <div className="p-3 rounded-xl border border-blue-200 bg-blue-500/10 space-y-1 text-xs">
                                    <div className="flex items-center justify-between font-semibold text-blue-900 dark:text-blue-200">
                                        <span>Regla de Encargo Especial Activa</span>
                                        <Badge variant="outline" className="text-[10px] bg-background">Bajo pedido</Badge>
                                    </div>
                                    <p className="text-[11px] text-blue-800 dark:text-blue-300">
                                        Producto sin stock local. Genera requisición a compras con promesa de arribo en <strong>{leadDays} días hábiles</strong>. Anticipo mínimo requerido: <strong>{minPct}%</strong> (Q{minAdvance.toFixed(2)}).
                                    </p>
                                </div>
                            )}

                            {/* Campos de Cantidad y Precio */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="res-qty" className="text-xs font-semibold">Cantidad</Label>
                                    <Input 
                                        id="res-qty" 
                                        type="number" 
                                        min="1" 
                                        value={reservationState.quantity} 
                                        onChange={(e) => {
                                            const qty = parseInt(e.target.value) || 1;
                                            const newTotal = qty * reservationState.price;
                                            const newMin = (newTotal * minPct) / 100;
                                            setReservationState({ 
                                                ...reservationState, 
                                                quantity: qty,
                                                advancePayment: Math.max(reservationState.advancePayment, Math.round(newMin * 100) / 100)
                                            });
                                        }}
                                        className="font-mono text-sm"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="res-price" className="text-xs font-semibold">Precio Unitario (Q)</Label>
                                    <Input 
                                        id="res-price" 
                                        type="number" 
                                        min="0" 
                                        step="0.01"
                                        value={reservationState.price} 
                                        onChange={(e) => setReservationState({ ...reservationState, price: parseFloat(e.target.value) || 0 })}
                                        className="font-mono text-sm"
                                    />
                                </div>
                            </div>

                            {/* Campo de Anticipo y Accesos Rápidos */}
                            <div className="space-y-1.5 p-3 rounded-xl border bg-muted/20">
                                <div className="flex items-center justify-between flex-wrap gap-1">
                                    <Label htmlFor="res-advance" className="text-xs font-semibold">
                                        Anticipo a Registrar (Q)
                                    </Label>
                                    <div className="flex items-center gap-1">
                                        <Button 
                                            type="button" 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-6 text-[10px] px-2"
                                            onClick={() => setReservationState({ ...reservationState, advancePayment: Math.round(minAdvance * 100) / 100 })}
                                        >
                                            Mínimo ({minPct}%)
                                        </Button>
                                        <Button 
                                            type="button" 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-6 text-[10px] px-2"
                                            onClick={() => setReservationState({ ...reservationState, advancePayment: Math.round((total * 0.5) * 100) / 100 })}
                                        >
                                            50%
                                        </Button>
                                        <Button 
                                            type="button" 
                                            variant="outline" 
                                            size="sm" 
                                            className="h-6 text-[10px] px-2"
                                            onClick={() => setReservationState({ ...reservationState, advancePayment: Math.round(total * 100) / 100 })}
                                        >
                                            Total
                                        </Button>
                                    </div>
                                </div>
                                <Input 
                                    id="res-advance" 
                                    type="number" 
                                    min="0" 
                                    step="0.01" 
                                    value={reservationState.advancePayment} 
                                    onChange={(e) => setReservationState({ ...reservationState, advancePayment: parseFloat(e.target.value) || 0 })}
                                    className="font-mono text-base font-bold bg-background"
                                />
                                {reservationState.advancePayment < minAdvance && (
                                    <p className="text-[11px] text-destructive font-medium flex items-center gap-1">
                                        <AlertTriangle className="h-3 w-3" />
                                        El anticipo es menor al {minPct}% obligatorio (mínimo Q{minAdvance.toFixed(2)}).
                                    </p>
                                )}
                            </div>

                            {/* Resumen de Valores Financieros */}
                            <div className="p-3 rounded-xl border bg-card grid grid-cols-3 gap-2 text-center text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Total</span>
                                    <span className="font-bold font-mono text-sm text-foreground">Q{total.toFixed(2)}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Anticipo</span>
                                    <span className="font-bold font-mono text-sm text-emerald-600">Q{(reservationState.advancePayment || 0).toFixed(2)}</span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Saldo Restante</span>
                                    <span className="font-bold font-mono text-sm text-destructive">Q{remaining.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>
                    );
                })()}
                <DialogFooter className="pt-2 border-t">
                    <Button variant="outline" onClick={() => setIsReservationModalOpen(false)}>Cancelar</Button>
                    <Button onClick={handleConfirmReservation} className="bg-primary font-semibold">
                        Confirmar Registro
                    </Button>
                </DialogFooter>
            </DialogContent>
      </Dialog>

      {/* Dialog de Resolución de Stock Insuficiente, Traslados y Autorización de Supervisor (Reglas Diferacsa) */}
      <Dialog 
        open={stockResolutionState.isOpen} 
        onOpenChange={(open) => setStockResolutionState(prev => ({ ...prev, isOpen: open }))}
      >
        <DialogContent className="sm:max-w-2xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
          <DialogHeader className="border-b pb-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-foreground">
                  Resolución de Inventario Insuficiente
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Coordinación de traslados entre sucursales y permisos de supervisor para venta o ajuste
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-1 py-3 space-y-4">
            {/* Tarjeta de Resumen del Producto y Existencia */}
            <div className="bg-muted/40 p-3.5 rounded-xl border space-y-2.5 text-xs">
              <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-sm text-foreground truncate">
                    {stockResolutionState.product?.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground font-mono mt-0.5">
                    SKU: {stockResolutionState.sku}
                  </p>
                </div>
                <Badge variant="outline" className="text-[11px] font-semibold shrink-0">
                  {stockResolutionState.warehouseName}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t text-xs">
                <div className="bg-background/80 p-2 rounded-lg border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">Solicitado</span>
                  <span className="font-black text-foreground text-base">{stockResolutionState.requestedQty} uds</span>
                </div>
                <div className="bg-background/80 p-2 rounded-lg border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-bold tracking-wider">Disponible Aquí</span>
                  <span className="font-black text-foreground text-base">{stockResolutionState.availableStock} uds</span>
                </div>
                <div className="bg-destructive/10 p-2 rounded-lg border border-destructive/20">
                  <span className="text-destructive block text-[10px] uppercase font-bold tracking-wider">Faltante</span>
                  <span className="font-black text-destructive text-base">
                    {Math.max(1, stockResolutionState.requestedQty - stockResolutionState.availableStock)} uds
                  </span>
                </div>
              </div>
            </div>

            {/* Pestañas de Solución: Traslado entre Sucursales vs Autorización de Supervisor */}
            <Tabs 
              value={stockResolutionState.activeTab} 
              onValueChange={(val: any) => setStockResolutionState(prev => ({ ...prev, activeTab: val }))}
              className="w-full"
            >
              <TabsList className="grid grid-cols-2 w-full">
                <TabsTrigger value="transfers" className="text-xs gap-1.5">
                  <Store className="h-3.5 w-3.5" />
                  Traslado entre Sucursales ({otherWarehousesWithStock.length})
                </TabsTrigger>
                <TabsTrigger value="supervisor" className="text-xs gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Autorización de Supervisor
                </TabsTrigger>
              </TabsList>

              {/* Contenido Pestaña 1: Traslados de Mercadería entre Tiendas */}
              <TabsContent value="transfers" className="space-y-3 pt-3">
                {otherWarehousesWithStock.length > 0 ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Sucursales con stock disponible:</span>
                      <Badge variant="secondary" className="text-[10px]">
                        Regla: {settings?.stockSettings?.interBranchTransferMode === 'cross_docking_delivery'
                          ? 'Despacho Cruzado'
                          : settings?.stockSettings?.interBranchTransferMode === 'manual_approval'
                            ? 'Aprobación Manual'
                            : 'Traslado Automático Inmediato'}
                      </Badge>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {otherWarehousesWithStock.map((wh) => {
                        const isSelected = stockResolutionState.selectedOriginWarehouseId === wh.warehouseId;
                        return (
                          <div 
                            key={wh.warehouseId}
                            onClick={() => {
                              setStockResolutionState(prev => ({
                                ...prev,
                                selectedOriginWarehouseId: wh.warehouseId,
                                transferQtyInput: Math.min(wh.quantity, Math.max(1, prev.requestedQty - prev.availableStock))
                              }));
                            }}
                            className={cn(
                              "flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all",
                              isSelected 
                                ? "border-primary bg-primary/5 ring-1 ring-primary/20" 
                                : "bg-card hover:border-primary/40"
                            )}
                          >
                            <div className="space-y-0.5">
                              <p className="font-bold text-xs text-foreground flex items-center gap-1.5">
                                <Building className="h-3.5 w-3.5 text-muted-foreground" />
                                {wh.warehouseName}
                              </p>
                              <p className="text-[11px] text-emerald-600 font-semibold">
                                {wh.quantity} unidades disponibles
                              </p>
                            </div>
                            <Button 
                              size="sm" 
                              variant={isSelected ? "default" : "outline"}
                              className="h-7 text-xs gap-1"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              {isSelected ? 'Seleccionado' : 'Seleccionar'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>

                    {stockResolutionState.selectedOriginWarehouseId && (
                      <div className="p-3.5 bg-muted/30 border rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label className="text-xs font-bold text-foreground">Cantidad a trasladar:</Label>
                            <p className="text-[10px] text-muted-foreground">
                              Desde {otherWarehousesWithStock.find(w => w.warehouseId === stockResolutionState.selectedOriginWarehouseId)?.warehouseName}
                            </p>
                          </div>
                          <Input
                            type="number"
                            min="1"
                            className="w-24 h-8 text-xs font-bold text-center"
                            value={stockResolutionState.transferQtyInput}
                            onChange={(e) => setStockResolutionState(prev => ({ 
                              ...prev, 
                              transferQtyInput: Math.max(1, parseInt(e.target.value) || 1) 
                            }))}
                          />
                        </div>
                        <Button
                          className="w-full h-9 text-xs font-semibold gap-2"
                          onClick={handleCoordinateTransfer}
                          disabled={!settings?.stockSettings?.allowInterBranchTransfersFromPos}
                        >
                          <Truck className="h-4 w-4" />
                          {settings?.stockSettings?.interBranchTransferMode === 'cross_docking_delivery'
                            ? 'Coordinar Despacho Cruzado desde Sucursal de Origen'
                            : settings?.stockSettings?.interBranchTransferMode === 'manual_approval'
                              ? 'Generar Solicitud de Traslado Pendiente'
                              : 'Registrar Traslado Inmediato y Agregar al Carrito'}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-6 text-center space-y-2.5 border border-dashed rounded-xl bg-card">
                    <Boxes className="h-9 w-9 text-muted-foreground/60 mx-auto" />
                    <p className="text-sm font-bold text-foreground">Sin Stock en Otras Sucursales</p>
                    <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                      Ninguna otra tienda o bodega tiene existencia registrada para este producto. Pase a la pestaña de supervisor para actualizar inventario o pedir al proveedor.
                    </p>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-xs mt-2 gap-1.5"
                      onClick={() => setStockResolutionState(prev => ({ ...prev, activeTab: 'supervisor' }))}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      Ir a Autorización de Supervisor
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* Contenido Pestaña 2: Autorización de Encargado o Administrador */}
              <TabsContent value="supervisor" className="space-y-3 pt-3">
                {!isSupervisorAuthorized ? (
                  <div className="p-4 border rounded-xl bg-card space-y-3.5">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
                        <Lock className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-foreground">Permiso de Supervisor Requerido</h4>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {settings?.stockSettings?.negativeStockAuthorizationRole === 'admin_only'
                            ? 'Solo el Administrador puede conceder vender sin stock o ajustar inventario real.'
                            : 'Solo el Encargado de la tienda o Administrador puede conceder vender sin stock o ajustar inventario real.'}
                        </p>
                      </div>
                    </div>

                    {isSupervisorOrAdmin && (
                      <div className="pt-1">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="w-full text-xs font-semibold gap-1.5 border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400"
                          onClick={handleQuickAuthorizeRole}
                        >
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          Autorizar con sesión activa de {user?.name || 'Usuario'} ({user?.role || 'Admin'})
                        </Button>
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t">
                      <Label className="text-xs font-semibold text-foreground">PIN de Supervisor / Encargado:</Label>
                      <div className="flex gap-2">
                        <Input
                          type="password"
                          placeholder="Ingrese PIN de supervisor (ej. 1234)"
                          className="h-9 text-xs"
                          value={stockResolutionState.pinInput}
                          onChange={(e) => setStockResolutionState(prev => ({ ...prev, pinInput: e.target.value, pinError: null }))}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleVerifySupervisorPin(); }}
                        />
                        <Button size="sm" className="h-9 text-xs px-4 gap-1.5" onClick={handleVerifySupervisorPin}>
                          <KeyRound className="h-3.5 w-3.5" />
                          Validar
                        </Button>
                      </div>
                      {stockResolutionState.pinError && (
                        <p className="text-xs text-destructive font-medium">{stockResolutionState.pinError}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Permisos concedidos: {user?.name || 'Supervisor'} ({user?.role || 'Admin'})</span>
                      </div>
                      <Badge variant="outline" className="text-[10px] bg-background border-emerald-500/40 text-emerald-600 font-bold">
                        AUTORIZADO
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                      {/* 1. Actualizar inventario físico real en bodega */}
                      {settings?.stockSettings?.allowQuickStockAdjustmentFromPos !== false && (
                        <div className="p-3 border rounded-xl bg-card hover:border-primary/40 transition-colors space-y-2">
                          <div>
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <PackagePlus className="h-3.5 w-3.5 text-primary" />
                              1. Confirmar Existencia Física en Bodega y Actualizar Inventario
                            </p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Si el vendedor constató en bodega que hay producto en físico, actualiza el stock real de inmediato y agrégalo al carrito.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-muted-foreground whitespace-nowrap">Stock real verificado:</span>
                              <Input
                                type="number"
                                min="1"
                                className="w-20 h-7 text-xs font-bold text-center"
                                value={stockResolutionState.physicalStockInput}
                                onChange={(e) => setStockResolutionState(prev => ({ 
                                  ...prev, 
                                  physicalStockInput: Math.max(1, parseInt(e.target.value) || 1) 
                                }))}
                              />
                            </div>
                            <Button 
                              size="sm" 
                              className="h-7 text-xs flex-1 gap-1"
                              onClick={handleConfirmPhysicalStockAdjustment}
                            >
                              <Check className="h-3 w-3" />
                              Actualizar y Agregar al Carrito
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* 2. Vender sin stock / saldo negativo */}
                      {settings?.stockSettings?.allowNegativeStock !== false && (
                        <div className="p-3 border rounded-xl bg-card hover:border-amber-500/40 transition-colors space-y-2">
                          <div>
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                              2. Vender sin Stock (Permitir Saldo Negativo)
                            </p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Permite vender las {stockResolutionState.requestedQty} unidades solicitadas con saldo negativo temporal hasta el próximo ingreso.
                            </p>
                          </div>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="w-full h-8 text-xs font-semibold border-amber-500/40 text-amber-700 hover:bg-amber-50 dark:text-amber-400 gap-1.5"
                            onClick={handleAuthorizeNegativeSale}
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Autorizar Venta sin Stock ({stockResolutionState.requestedQty} uds)
                          </Button>
                        </div>
                      )}

                      {/* 3. Pedir al proveedor / generar orden de compra */}
                      {settings?.stockSettings?.allowPurchaseOrderFromPos !== false && (
                        <div className="p-3 border rounded-xl bg-card hover:border-blue-500/40 transition-colors space-y-2">
                          <div>
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5 text-blue-500" />
                              3. Pedir al Proveedor (Generar Orden de Compra / Requisición)
                            </p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                              Genera una orden de compra o requisición para compras y abastecimiento de este producto.
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <div>
                              <Label className="text-[10px] text-muted-foreground">Proveedor:</Label>
                              <Select
                                value={stockResolutionState.selectedSupplierId}
                                onValueChange={(val) => setStockResolutionState(prev => ({ ...prev, selectedSupplierId: val }))}
                              >
                                <SelectTrigger className="h-7 text-xs">
                                  <SelectValue placeholder="Seleccionar" />
                                </SelectTrigger>
                                <SelectContent>
                                  {suppliers.map(s => (
                                    <SelectItem key={s.id} value={s.id} className="text-xs">
                                      {s.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="text-[10px] text-muted-foreground">Cantidad a pedir:</Label>
                              <Input
                                type="number"
                                min="1"
                                className="h-7 text-xs font-bold text-center"
                                value={stockResolutionState.poQtyInput}
                                onChange={(e) => setStockResolutionState(prev => ({ 
                                  ...prev, 
                                  poQtyInput: Math.max(1, parseInt(e.target.value) || 1) 
                                }))}
                              />
                            </div>
                          </div>
                          <Button 
                            size="sm" 
                            variant="secondary"
                            className="w-full h-8 text-xs font-semibold gap-1.5"
                            onClick={handleGeneratePurchaseOrderToSupplier}
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Generar Orden de Compra a Proveedor
                          </Button>
                        </div>
                      )}

                      {/* 4. Apartado / Reserva para cliente */}
                      {settings?.stockSettings?.allowCustomerReservationFromPos !== false && selectedCustomer.id !== '0' && (
                        <div className="p-3 border rounded-xl bg-card hover:border-primary/40 transition-colors flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <Bookmark className="h-3.5 w-3.5 text-primary" />
                              4. Generar Apartado / Encargo
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Registra un encargo para el cliente {selectedCustomer.name}.
                            </p>
                          </div>
                          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={handleOpenReservationFromStock}>
                            Crear Apartado
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </div>

          <DialogFooter className="border-t pt-3 flex justify-between sm:justify-between items-center w-full shrink-0">
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-xs"
              onClick={() => setStockResolutionState(prev => ({ ...prev, isOpen: false }))}
            >
              Cerrar
            </Button>
            <span className="text-[11px] text-muted-foreground font-medium">
              Diferacsa POS • Control de Inventarios
            </span>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submodal de Trazabilidad y Detalle de Transacción */}
      <Dialog open={!!selectedDetailTransaction} onOpenChange={(open) => !open && setSelectedDetailTransaction(null)}>
        <DialogContent className="max-w-2xl border border-border bg-card shadow-2xl rounded-2xl">
          {selectedDetailTransaction && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between gap-2 border-b pb-3">
                  <DialogTitle className="flex items-center gap-2 text-base font-bold">
                    {selectedDetailTransaction.type === 'quote' && <FileText className="h-4 w-4 text-sky-500" />}
                    {selectedDetailTransaction.type === 'invoice' && <Receipt className="h-4 w-4 text-emerald-500" />}
                    {selectedDetailTransaction.type === 'order' && <Truck className="h-4 w-4 text-purple-500" />}
                    {selectedDetailTransaction.type === 'parked' && <FolderClock className="h-4 w-4 text-amber-500" />}
                    <span>
                      {selectedDetailTransaction.type === 'quote' ? `Presupuesto: ${selectedDetailTransaction.data.id}` :
                       selectedDetailTransaction.type === 'invoice' ? `Trazabilidad de Factura: ${selectedDetailTransaction.data.invoice}` :
                       selectedDetailTransaction.type === 'order' ? `Pedido: ${selectedDetailTransaction.data.id}` :
                       'Venta Aparcada'}
                    </span>
                  </DialogTitle>
                  {selectedDetailTransaction.type === 'quote' ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground font-medium">Estado:</span>
                      <Select 
                        value={selectedDetailTransaction.data.status || 'Borrador'} 
                        onValueChange={(val) => handleUpdateQuoteStatus(selectedDetailTransaction.data, val)}
                      >
                        <SelectTrigger className="h-7 text-xs w-32 border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 font-semibold text-sky-700 dark:text-sky-300">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Borrador">Borrador</SelectItem>
                          <SelectItem value="Enviado">Enviado</SelectItem>
                          <SelectItem value="Aceptado">Aceptado</SelectItem>
                          <SelectItem value="Rechazado">Rechazado</SelectItem>
                          <SelectItem value="Convertido">Convertido</SelectItem>
                          <SelectItem value="Vencido">Vencido</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : selectedDetailTransaction.type === 'order' ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground font-medium">Estado:</span>
                      <Select 
                        value={selectedDetailTransaction.data.status || 'En Preparación'} 
                        onValueChange={(val) => handleUpdateOrderStatus(selectedDetailTransaction.data, val)}
                      >
                        <SelectTrigger className="h-7 text-xs w-40 border-purple-300 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 font-semibold text-purple-700 dark:text-purple-300">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="En Preparación">En Preparación</SelectItem>
                          <SelectItem value="Listo para Entrega">Listo para Entrega</SelectItem>
                          <SelectItem value="En Tránsito">En Tránsito</SelectItem>
                          <SelectItem value="Entregado">Entregado</SelectItem>
                          <SelectItem value="Facturado">Facturado</SelectItem>
                          <SelectItem value="Cancelado">Cancelado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <Badge variant="outline" className="text-xs font-mono">
                      {selectedDetailTransaction.data.status || 'Registrado'}
                    </Badge>
                  )}
                </div>
                <DialogDescription className="text-xs pt-1">
                  Cliente: <strong className="text-foreground">{selectedDetailTransaction.data.customerName}</strong>
                  {selectedDetailTransaction.data.sellerName && ` • Vendedor: ${selectedDetailTransaction.data.sellerName}`}
                  {selectedDetailTransaction.data.terminalName && ` • Terminal: ${selectedDetailTransaction.data.terminalName}`}
                  {selectedDetailTransaction.data.date && ` • Fecha: ${selectedDetailTransaction.data.date}`}
                </DialogDescription>
              </DialogHeader>

              <div className="py-2 space-y-3">
                {/* Desglose de Productos */}
                <div className="rounded-xl border overflow-hidden">
                  <ScrollArea className="max-h-56">
                    <Table>
                      <TableHeader className="bg-muted/40 sticky top-0">
                        <TableRow>
                          <TableHead className="text-xs">Producto / SKU</TableHead>
                          <TableHead className="text-center text-xs">Cant.</TableHead>
                          <TableHead className="text-right text-xs">Precio</TableHead>
                          <TableHead className="text-right text-xs">Subtotal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {((selectedDetailTransaction.data.products || selectedDetailTransaction.data.cart) || []).map((item: any, idx: number) => {
                          const qty = typeof item.qty === 'number' ? item.qty : (typeof item.quantity === 'number' ? item.quantity : 1);
                          const price = typeof item.price === 'number' ? item.price : (parseFloat(String(item.price).replace(/[^0-9.]/g, '')) || 0);
                          return (
                            <TableRow key={idx}>
                              <TableCell className="text-xs">
                                <div className="font-medium">{item.name || item.sku}</div>
                                <div className="text-[10px] text-muted-foreground font-mono">{item.sku}</div>
                              </TableCell>
                              <TableCell className="text-center text-xs font-mono">{qty}</TableCell>
                              <TableCell className="text-right text-xs font-mono">Q{price.toFixed(2)}</TableCell>
                              <TableCell className="text-right text-xs font-mono font-semibold">Q{(qty * price).toFixed(2)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>

                {/* Trazabilidad Fiscal y Saldos */}
                {selectedDetailTransaction.type === 'invoice' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl border bg-muted/20 space-y-1">
                      <span className="font-semibold block text-[11px] text-muted-foreground uppercase">Trazabilidad Fiscal FEL</span>
                      <div><span className="text-muted-foreground">Estado Fiscal:</span> {selectedDetailTransaction.data.felUuid ? 'Certificado SAT / FEL' : 'Emisión Fiscal Local'}</div>
                      {selectedDetailTransaction.data.felUuid && (
                        <div className="font-mono text-[10px] truncate" title={selectedDetailTransaction.data.felUuid}>
                          UUID: {selectedDetailTransaction.data.felUuid}
                        </div>
                      )}
                      {selectedDetailTransaction.data.certifiedAt && (
                        <div className="text-[10px] text-muted-foreground">Fecha: {selectedDetailTransaction.data.certifiedAt}</div>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl border bg-muted/20 space-y-1">
                      <span className="font-semibold block text-[11px] text-muted-foreground uppercase">Liquidación de Cuenta</span>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Total Factura:</span>
                        <span className="font-mono font-bold">
                          {typeof selectedDetailTransaction.data.total === 'number' ? `Q${selectedDetailTransaction.data.total.toFixed(2)}` : selectedDetailTransaction.data.total}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Saldo Pendiente:</span>
                        <span className={cn("font-mono font-bold", (selectedDetailTransaction.data.remaining || 0) > 0 ? "text-destructive" : "text-emerald-600")}>
                          Q{(selectedDetailTransaction.data.remaining || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <DialogFooter className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t pt-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="ghost" size="sm" onClick={() => setSelectedDetailTransaction(null)}>
                    Cerrar
                  </Button>
                  {selectedDetailTransaction.type === 'quote' && (
                    <Button variant="outline" size="sm" asChild className="gap-1 text-xs">
                      <Link href={`/quotes/${selectedDetailTransaction.data.id}/edit`}>
                        <ExternalLink className="h-3 w-3" />
                        Abrir en Presupuestos
                      </Link>
                    </Button>
                  )}
                  {selectedDetailTransaction.type === 'order' && (
                    <Button variant="outline" size="sm" asChild className="gap-1 text-xs">
                      <Link href={`/orders/${selectedDetailTransaction.data.id}/edit`}>
                        <ExternalLink className="h-3 w-3" />
                        Abrir en Pedidos
                      </Link>
                    </Button>
                  )}
                  {selectedDetailTransaction.type === 'invoice' && (
                    <Button variant="outline" size="sm" asChild className="gap-1 text-xs">
                      <Link href="/invoicing">
                        <ExternalLink className="h-3 w-3" />
                        Abrir en Facturación
                      </Link>
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {selectedDetailTransaction.type === 'invoice' && (
                    <>
                      {(selectedDetailTransaction.data.remaining || 0) > 0 && (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          asChild
                          className="gap-1 text-xs border-amber-500/50 text-amber-700 bg-amber-50/50 hover:bg-amber-100 dark:bg-amber-950/30 dark:text-amber-300"
                        >
                          <Link href="/cash-register">
                            <Wallet className="h-3.5 w-3.5 text-amber-600" />
                            Cobrar en Caja
                          </Link>
                        </Button>
                      )}
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="gap-1.5 text-xs"
                        onClick={() => {
                          handleReprintInvoice(selectedDetailTransaction.data);
                          setSelectedDetailTransaction(null);
                        }}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Reimprimir
                      </Button>
                    </>
                  )}
                  <Button 
                    size="sm" 
                    className="gap-1.5 text-xs bg-primary text-primary-foreground shadow-xs"
                    onClick={() => {
                      if (selectedDetailTransaction.type === 'quote') {
                        handleResumeQuote(selectedDetailTransaction.data);
                      } else if (selectedDetailTransaction.type === 'invoice') {
                        handleResumeInvoiceToCart(selectedDetailTransaction.data);
                      } else if (selectedDetailTransaction.type === 'order') {
                        handleResumeOrderToCart(selectedDetailTransaction.data);
                      } else if (selectedDetailTransaction.type === 'parked') {
                        handleResumeSale(selectedDetailTransaction.data);
                      }
                      setSelectedDetailTransaction(null);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Cargar al Carrito
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function TpvSkeleton() {
  return (
      <div className="h-screen flex flex-col p-4 gap-4 bg-background/95">
          <header className="flex-shrink-0">
              <Skeleton className="h-16 w-full" />
          </header>
          <main className="flex-grow min-h-0">
              <div className="flex h-full gap-4">
                  <Skeleton className="flex-grow h-full" />
                  <Skeleton className="w-1/3 h-full" />
              </div>
          </main>
      </div>
  );
}

export default function TPVPage() {
  return (
    <Suspense fallback={<TpvSkeleton />}>
      <TPVContent />
    </Suspense>
  )
}
    

