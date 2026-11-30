

'use client';

import type { Firestore } from "firebase/firestore";
import { collection, getDocs, doc, getDoc, setDoc, addDoc, query, where, writeBatch, documentId, deleteDoc } from "firebase/firestore";
import { initialCustomers, GENERAL_CUSTOMER, type Order, type Quote, type Purchase, type Customer, type PurchaseProduct, type DiscountVoucher, type Reservation, type RepairOrder } from './data';
import { db } from './firebase';
import { loadStore, saveStore } from './local-store';
import { cancelStockSale, sellStock } from "./product-service";
import { addCashRegisterMovement } from "./cash-register-service";
import { formatLocalDateTime } from "./date-utils";
import { logAuditEvent } from "./audit-service";
import { certifyInvoiceWithDigifact, cancelInvoiceWithDigifact, type DigifactCertifyResult } from "./digifact-service";

// --- IN-MEMORY DATA STORE ---
const CUSTOMERS_STORE_KEY = 'customers';
let memoryCustomers: Customer[] = loadStore<Customer[]>(CUSTOMERS_STORE_KEY, []);
let seedingPromise: Promise<void> | null = null;

async function seedCustomersIfEmpty() {
    if (db) {
        const firestore = db;
        const q = query(collection(firestore, 'customers'));
        const snapshot = await getDocs(q);
        if (snapshot.empty) {
            console.log("Seeding initial customers...");
            const batch = writeBatch(firestore);
            initialCustomers.forEach(customer => {
                const docRef = doc(firestore, 'customers', customer.id);
                const { purchaseHistory, orders, quotes, ...customerData } = customer;
                batch.set(docRef, customerData);

                (purchaseHistory || []).forEach(purchase => {
                    const purchaseRef = doc(firestore, 'customers', customer.id, 'purchaseHistory', purchase.invoice);
                    batch.set(purchaseRef, purchase);
                });
                (orders || []).forEach(order => {
                    const orderRef = doc(firestore, 'customers', customer.id, 'orders', order.id);
                    batch.set(orderRef, order);
                });
                (quotes || []).forEach(quote => {
                    const quoteRef = doc(firestore, 'customers', customer.id, 'quotes', quote.id);
                    batch.set(quoteRef, quote);
                });
            });
            await batch.commit();
        }
    } else {
        // In-memory fallback
        if (memoryCustomers.length === 0) {
            console.log("Seeding initial customers to memory...");
            memoryCustomers = JSON.parse(JSON.stringify(initialCustomers));
        } else {
            // Asegurar que las órdenes y presupuestos iniciales estén presentes en memoria
            initialCustomers.forEach(initC => {
                const existing = memoryCustomers.find(m => m.id === initC.id || m.nit === initC.nit);
                if (existing) {
                    if (!existing.orders || existing.orders.length === 0) {
                        existing.orders = JSON.parse(JSON.stringify(initC.orders || []));
                    }
                    if (!existing.quotes || existing.quotes.length === 0) {
                        existing.quotes = JSON.parse(JSON.stringify(initC.quotes || []));
                    }
                } else {
                    memoryCustomers.push(JSON.parse(JSON.stringify(initC)));
                }
            });
        }
        // El "Cliente General" (id '0') debe existir para poder registrar
        // las ventas de mostrador sin cliente asociado.
        if (!memoryCustomers.some(c => c.id === GENERAL_CUSTOMER.id)) {
            memoryCustomers.unshift(JSON.parse(JSON.stringify(GENERAL_CUSTOMER)));
        }
        persistCustomers();
    }
}

function persistCustomers() {
    saveStore(CUSTOMERS_STORE_KEY, memoryCustomers);
}

const parseQ = (value: string | undefined | null): number => parseFloat((value || '0').replace(/Q|,/g, '')) || 0;

async function ensureDataIsSeeded() {
    if (!seedingPromise) {
        seedingPromise = seedCustomersIfEmpty();
    }
    await seedingPromise;
}

export async function getCustomers(searchTerm?: string): Promise<Customer[]> {
  try {
    const url = typeof window !== 'undefined'
      ? `/api/customers?search=${encodeURIComponent(searchTerm || '')}&limit=100`
      : `http://localhost:9002/api/customers?search=${encodeURIComponent(searchTerm || '')}&limit=100`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.items && data.items.length > 0) {
        await ensureDataIsSeeded();
        return data.items.map((apiCust: Customer) => {
          const mem = memoryCustomers.find(m => 
            m.id === apiCust.id || 
            (m.nit && m.nit !== 'CF' && m.nit !== 'C/F' && m.nit === apiCust.nit) || 
            (m.name && m.name.toLowerCase() === apiCust.name.toLowerCase())
          );
          return {
            ...apiCust,
            orders: mem?.orders && mem.orders.length > 0 ? mem.orders : (apiCust.orders || []),
            quotes: mem?.quotes && mem.quotes.length > 0 ? mem.quotes : (apiCust.quotes || []),
            purchaseHistory: mem?.purchaseHistory && mem.purchaseHistory.length > 0 ? mem.purchaseHistory : (apiCust.purchaseHistory || []),
            reservations: mem?.reservations || [],
            repairOrders: mem?.repairOrders || [],
          };
        });
      }
    }
  } catch {
    // Fallback a memoria
  }

  await ensureDataIsSeeded();
  let customers: Customer[];

  if (db) {
    const customersCol = collection(db, 'customers');
    const customerSnapshot = await getDocs(customersCol);
    customers = customerSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer));
  } else {
    // In-memory fallback
    customers = JSON.parse(JSON.stringify(memoryCustomers));
  }

  if (searchTerm) {
    const lowercasedTerm = searchTerm.toLowerCase();
    return customers.filter(customer => {
      const searchInString = (str: string | undefined | null) => str?.toLowerCase().includes(lowercasedTerm);
      
      const inName = searchInString(customer.name);
      const inEmail = searchInString(customer.email);
      const inNit = searchInString(customer.nit);
      const inFiscalName = searchInString(customer.fiscalName);
      const inNotes = searchInString(customer.notes);
      
      const inPhones = customer.phones.some(phone => searchInString(phone.number));
      const inAddresses = customer.addresses.some(addr => searchInString(addr.street) || searchInString(addr.city));
      
      return inName || inEmail || inNit || inFiscalName || inNotes || inPhones || inAddresses;
    });
  }
  
  return customers;
}

export async function getCustomer(id: string): Promise<Customer | undefined> {
  try {
    const url = typeof window !== 'undefined'
      ? `/api/customers/${encodeURIComponent(id)}`
      : `http://localhost:9002/api/customers/${encodeURIComponent(id)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data: Customer = await res.json();
      return data;
    }
  } catch {
    // Fallback a memoria local
  }

  await ensureDataIsSeeded();
  
  if (db) {
      const customerDocRef = doc(db, 'customers', id);
      const customerDoc = await getDoc(customerDocRef);
      if (!customerDoc.exists()) return id === GENERAL_CUSTOMER.id ? JSON.parse(JSON.stringify(GENERAL_CUSTOMER)) : undefined;

      const customerData = { id: customerDoc.id, ...customerDoc.data() } as Customer;

      // Fetch subcollections
      const purchaseHistoryCol = collection(db, 'customers', id, 'purchaseHistory');
      const purchaseHistorySnapshot = await getDocs(purchaseHistoryCol);
      customerData.purchaseHistory = purchaseHistorySnapshot.docs.map(d => d.data() as Purchase);

      const ordersCol = collection(db, 'customers', id, 'orders');
      const ordersSnapshot = await getDocs(ordersCol);
      customerData.orders = ordersSnapshot.docs.map(d => d.data() as Order);

      const quotesCol = collection(db, 'customers', id, 'quotes');
      const quotesSnapshot = await getDocs(quotesCol);
      customerData.quotes = quotesSnapshot.docs.map(d => d.data() as Quote);

      const vouchersCol = collection(db, 'customers', id, 'vouchers');
      const vouchersSnapshot = await getDocs(vouchersCol);
      customerData.vouchers = vouchersSnapshot.docs.map(d => d.data() as DiscountVoucher);

      const reservationsCol = collection(db, 'customers', id, 'reservations');
      const reservationsSnapshot = await getDocs(reservationsCol);
      customerData.reservations = reservationsSnapshot.docs.map(d => d.data() as Reservation);
      
      const repairOrdersCol = collection(db, 'customers', id, 'repairOrders');
      const repairOrdersSnapshot = await getDocs(repairOrdersCol);
      customerData.repairOrders = repairOrdersSnapshot.docs.map(d => d.data() as RepairOrder);


      return customerData;
  }
  // In-memory fallback
  const customer = memoryCustomers.find(c => c.id === id);
  return customer ? JSON.parse(JSON.stringify(customer)) : undefined;
}

export async function saveCustomer(customerToSave: Customer): Promise<void> {
    await ensureDataIsSeeded();
    
    if (db) {
        const firestore = db;
        const batch = writeBatch(firestore);
        const customerRef = doc(firestore, 'customers', customerToSave.id);
        const { purchaseHistory, orders, quotes, vouchers, reservations, repairOrders, ...customerData } = customerToSave;
        
        batch.set(customerRef, customerData);

        (purchaseHistory || []).forEach(purchase => {
            const purchaseRef = doc(firestore, 'customers', customerToSave.id, 'purchaseHistory', purchase.invoice);
            batch.set(purchaseRef, purchase);
        });
        (orders || []).forEach(order => {
            const orderRef = doc(firestore, 'customers', customerToSave.id, 'orders', order.id);
            batch.set(orderRef, order);
        });
        (quotes || []).forEach(quote => {
            const quoteRef = doc(firestore, 'customers', customerToSave.id, 'quotes', quote.id);
            batch.set(quoteRef, quote);
        });
         (vouchers || []).forEach(voucher => {
            const voucherRef = doc(firestore, 'customers', customerToSave.id, 'vouchers', voucher.id);
            batch.set(voucherRef, voucher);
        });
        (reservations || []).forEach(reservation => {
            const reservationRef = doc(firestore, 'customers', customerToSave.id, 'reservations', reservation.id);
            batch.set(reservationRef, reservation);
        });
        (repairOrders || []).forEach(ro => {
            const repairRef = doc(firestore, 'customers', customerToSave.id, 'repairOrders', ro.id);
            batch.set(repairRef, ro);
        });
        
        await batch.commit();

    } else {
        const index = memoryCustomers.findIndex(c => c.id === customerToSave.id);
        if (index !== -1) {
            memoryCustomers[index] = JSON.parse(JSON.stringify(customerToSave));
        } else {
            memoryCustomers.push(JSON.parse(JSON.stringify(customerToSave)));
        }
        persistCustomers();
    }
}

export async function addPurchaseToHistory(customerId: string, purchase: Omit<Purchase, 'products'> & { products: PurchaseProduct[] }): Promise<void> {
    await ensureDataIsSeeded();
    let customer = await getCustomer(customerId);
    if (!customer) {
      if (customerId === '0' || customerId === GENERAL_CUSTOMER.id) {
        customer = JSON.parse(JSON.stringify(GENERAL_CUSTOMER));
      } else {
        customer = memoryCustomers.find(c => c.id === customerId);
      }
    }
    if (!customer) return;

    if (!customer.purchaseHistory) {
      customer.purchaseHistory = [];
    }
    
    const existingIndex = customer.purchaseHistory.findIndex(p => p.invoice === purchase.invoice);
    if (existingIndex >= 0) {
      customer.purchaseHistory[existingIndex] = purchase as Purchase;
    } else {
      customer.purchaseHistory.push(purchase as Purchase);
    }

    // Recalculate and update aggregates if it's a real customer
    if(customerId !== '0' && customerId !== GENERAL_CUSTOMER.id) {
      const currentTotalSpent = parseQ(customer.totalSpent);
      const purchaseTotal = parseQ(purchase.total);
      customer.totalSpent = `Q${(currentTotalSpent + purchaseTotal).toFixed(2)}`;
      customer.lastPurchase = purchase.date;
      
      const currentBalance = parseQ(customer.currentBalance);
      if(purchase.status !== 'Pagado') {
         // Solo se suma al saldo lo que queda pendiente (descontando abonos iniciales).
         const alreadyPaid = (purchase.payments || []).reduce((sum, p) => sum + p.amount, 0);
         const pending = Math.max(0, purchaseTotal - alreadyPaid);
         customer.currentBalance = `Q${(currentBalance + pending).toFixed(2)}`;
      }
    }

    await saveCustomer(customer);

    // Sincronizar en segundo plano con la base de datos API local
    try {
      const url = typeof window !== 'undefined' ? '/api/invoices' : 'http://localhost:9002/api/invoices';
      const totalNum = parseQ(purchase.total);
      const isPending = purchase.status !== 'Pagado';
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: purchase.invoice,
          invoiceNumber: purchase.invoice,
          customerId: customer.id,
          branchId: purchase.branchId || 'branch-matriz',
          total: totalNum,
          balance: isPending ? totalNum : 0,
          isCredit: purchase.status === 'Pendiente de Pago' || purchase.status === 'Pago en Obra',
          isPending,
          cashierName: customer.name || 'Cajero Mostrador',
          date: purchase.date,
          items: (purchase.products || []).map(p => ({
            sku: p.sku,
            qty: p.qty,
            price: p.price,
            name: p.name
          }))
        })
      });
    } catch {
      // Modo offline seguro
    }
}

export interface OrderWithCustomer extends Order {
    customerId: string;
    customerName: string;
}

export async function getAllOrders(): Promise<OrderWithCustomer[]> {
    await ensureDataIsSeeded();
    const customers = await getCustomers();
    const orderMap = new Map<string, OrderWithCustomer>();

    // Combinar clientes de API con memoria para que los pedidos locales y semilla estén siempre disponibles
    const customerMap = new Map<string, Customer>();
    memoryCustomers.forEach(c => {
        if (c.id !== '0') customerMap.set(c.id, c);
    });
    customers.forEach(c => {
        if (c.id !== '0') {
            const mem = customerMap.get(c.id);
            customerMap.set(c.id, {
                ...c,
                orders: (mem?.orders && mem.orders.length > 0) ? mem.orders : (c.orders || []),
            });
        }
    });

    for (const customer of Array.from(customerMap.values())) {
        if (customer.orders && customer.orders.length > 0) {
            for (const order of customer.orders) {
                if (order && order.id && !orderMap.has(order.id)) {
                    orderMap.set(order.id, {
                        ...order,
                        customerId: customer.id,
                        customerName: customer.name
                    });
                }
            }
        }
    }
    
    return Array.from(orderMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getPendingDeliveryOrders(): Promise<OrderWithCustomer[]> {
    const allOrders = await getAllOrders();
    return allOrders.filter(order => {
        const isDeliverableStatus = ['Listo para Entrega', 'Parcialmente Entregado', 'En Preparación'].includes(order.status);
        if (!isDeliverableStatus) return false;
        return order.products.some(p => p.qty > p.qtyDelivered);
    }).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export async function getOrder(orderId: string): Promise<{ order: Order, customer: Customer } | null> {
    await ensureDataIsSeeded();
     if (db) {
        const customers = await getCustomers();
        for (const customer of customers) {
            if (customer.id === '0') continue;
            const orderDocRef = doc(db, 'customers', customer.id, 'orders', orderId);
            const orderDoc = await getDoc(orderDocRef);
            if (orderDoc.exists()) {
                const fullCustomer = await getCustomer(customer.id);
                if (fullCustomer) {
                    return { order: orderDoc.data() as Order, customer: fullCustomer };
                }
            }
        }
    } else {
        const customers = await getCustomers();
        for (const customer of customers) {
            if (customer.id === '0') continue;
            const order = (customer.orders || []).find(o => o.id === orderId);
            if (order) {
                return { order, customer };
            }
        }
        for (const mem of memoryCustomers) {
            if (mem.id === '0') continue;
            const order = (mem.orders || []).find(o => o.id === orderId);
            if (order) {
                return { order, customer: mem };
            }
        }
    }
    return null;
}

export async function updateOrder(customerId: string, updatedOrder: Order): Promise<void> {
    await ensureDataIsSeeded();
    if(customerId === '0') return;
    if(db) {
        const orderRef = doc(db, 'customers', customerId, 'orders', updatedOrder.id);
        await setDoc(orderRef, updatedOrder, { merge: true });
    } else {
        const customer = memoryCustomers.find(c => c.id === customerId);
        if (customer && customer.orders) {
            const orderIndex = customer.orders.findIndex(o => o.id === updatedOrder.id);
            if (orderIndex !== -1) {
                customer.orders[orderIndex] = JSON.parse(JSON.stringify(updatedOrder));
                persistCustomers();
            }
        }
    }
}

export async function saveOrder(customerId: string, order: Order): Promise<void> {
    await ensureDataIsSeeded();
    if(customerId === '0') return;
     if(db) {
        const orderRef = doc(db, 'customers', customerId, 'orders', order.id);
        await setDoc(orderRef, order);
    } else {
        const customer = memoryCustomers.find(c => c.id === customerId);
        if (customer) {
            if (!customer.orders) customer.orders = [];
            const existing = customer.orders.findIndex(o => o.id === order.id);
            if (existing !== -1) {
                customer.orders[existing] = JSON.parse(JSON.stringify(order));
            } else {
                customer.orders.push(JSON.parse(JSON.stringify(order)));
            }
            persistCustomers();
        }
    }
}

export interface QuoteWithCustomer extends Quote {
    customerId: string;
    customerName: string;
}

export async function getAllQuotes(): Promise<QuoteWithCustomer[]> {
    await ensureDataIsSeeded();
    const customers = await getCustomers();
    const quoteMap = new Map<string, QuoteWithCustomer>();

    if (db) {
        for (const customer of customers) {
            if (customer.id === '0') continue;
            const quotesCol = collection(db, 'customers', customer.id, 'quotes');
            const quotesSnapshot = await getDocs(quotesCol);
            quotesSnapshot.forEach(doc => {
                const quoteData = doc.data() as Quote;
                if (quoteData && quoteData.id && !quoteMap.has(quoteData.id)) {
                    quoteMap.set(quoteData.id, {
                        ...quoteData,
                        customerId: customer.id,
                        customerName: customer.name,
                    });
                }
            });
        }
    } else {
        const customerMap = new Map<string, Customer>();
        memoryCustomers.forEach(c => {
            if (c.id !== '0') customerMap.set(c.id, c);
        });
        customers.forEach(c => {
            if (c.id !== '0') {
                const mem = customerMap.get(c.id);
                customerMap.set(c.id, {
                    ...c,
                    quotes: (mem?.quotes && mem.quotes.length > 0) ? mem.quotes : (c.quotes || []),
                });
            }
        });

        for (const customer of Array.from(customerMap.values())) {
            if (customer.quotes && Array.isArray(customer.quotes)) {
                for (const quote of customer.quotes) {
                    if (quote && quote.id && !quoteMap.has(quote.id)) {
                        quoteMap.set(quote.id, {
                            ...quote,
                            customerId: customer.id,
                            customerName: customer.name
                        });
                    }
                }
            }
        }
    }
    
    return Array.from(quoteMap.values()).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getQuote(quoteId: string): Promise<{ quote: Quote, customer: Customer } | null> {
    await ensureDataIsSeeded();
     if (db) {
        const customers = await getCustomers();
        for (const customer of customers) {
            if (customer.id === '0') continue;
            const quoteDocRef = doc(db, 'customers', customer.id, 'quotes', quoteId);
            const quoteDoc = await getDoc(quoteDocRef);
            if (quoteDoc.exists()) {
                const fullCustomer = await getCustomer(customer.id);
                if (fullCustomer) {
                    return { quote: quoteDoc.data() as Quote, customer: fullCustomer };
                }
            }
        }
    } else {
        const customers = await getCustomers();
        for (const customer of customers) {
             if (customer.id === '0') continue;
            const quote = (customer.quotes || []).find(q => q.id === quoteId);
            if (quote) {
                return { quote, customer };
            }
        }
    }
    return null;
}

export async function updateQuote(customerId: string, updatedQuote: Quote): Promise<void> {
    await ensureDataIsSeeded();
    if(customerId === '0') return;
     if(db) {
        const quoteRef = doc(db, 'customers', customerId, 'quotes', updatedQuote.id);
        await setDoc(quoteRef, updatedQuote, { merge: true });
    } else {
        const customer = memoryCustomers.find(c => c.id === customerId);
        if (customer && customer.quotes) {
            const quoteIndex = customer.quotes.findIndex(q => q.id === updatedQuote.id);
            if (quoteIndex !== -1) {
                customer.quotes[quoteIndex] = JSON.parse(JSON.stringify(updatedQuote));
                persistCustomers();
            }
        }
    }
}

export async function saveQuote(customerId: string, quote: Quote): Promise<void> {
    await ensureDataIsSeeded();
    if(customerId === '0') return;
     if(db) {
        const quoteRef = doc(db, 'customers', customerId, 'quotes', quote.id);
        await setDoc(quoteRef, quote);
    } else {
        const customer = memoryCustomers.find(c => c.id === customerId);
        if (customer) {
            if (!customer.quotes) customer.quotes = [];
            const existing = customer.quotes.findIndex(q => q.id === quote.id);
            if (existing !== -1) {
                customer.quotes[existing] = JSON.parse(JSON.stringify(quote));
            } else {
                customer.quotes.push(JSON.parse(JSON.stringify(quote)));
            }
            persistCustomers();
        }
    }
}

export interface InvoiceWithCustomer extends Purchase {
  customerId: string;
  customerName: string;
  customer?: Customer;
  paymentMethod?: string;
}

export interface InvoiceWithCustomerAndBalance extends InvoiceWithCustomer {
  remaining: number;
  paymentMethod?: string;
}


export async function getAllInvoices(): Promise<InvoiceWithCustomerAndBalance[]> {
  await ensureDataIsSeeded();
  const invoiceMap = new Map<string, InvoiceWithCustomerAndBalance>();

  // Recargar memoria desde localStorage para capturar las ventas más recientes del TPV
  if (typeof window !== 'undefined') {
    const freshCustomers = loadStore<Customer[]>(CUSTOMERS_STORE_KEY, []);
    if (freshCustomers && freshCustomers.length > 0) {
      memoryCustomers = freshCustomers;
    }
  }

  // 1. Facturas locales de clientes en memoria / localStorage (ventas activas del TPV y mostrador)
  for (const customer of memoryCustomers) {
    if (customer.purchaseHistory && Array.isArray(customer.purchaseHistory)) {
      for (const invoice of customer.purchaseHistory) {
        const totalAmount = parseQ(invoice.total);
        const paidAmount = (invoice.payments || []).reduce((sum, p) => sum + p.amount, 0);
        const remaining = invoice.status === 'Anulado' ? 0 : Math.max(0, totalAmount - paidAmount);
        invoiceMap.set(invoice.invoice, {
          ...invoice,
          customerId: customer.id,
          customerName: customer.name,
          sellerName: invoice.sellerName || 'Joel Eliseo',
          terminalId: invoice.terminalId || '1',
          certifiedAt: invoice.certifiedAt,
          felUuid: invoice.felUuid,
          remaining,
          status: invoice.status,
          branchId: invoice.branchId || 'branch-matriz',
          payments: invoice.payments || [],
        });
      }
    }
  }

  // 2. Facturas de la base de datos (API / Prisma SQLite)
  try {
    const url = typeof window !== 'undefined'
      ? '/api/invoices?limit=100'
      : 'http://localhost:9002/api/invoices?limit=100';
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.items && Array.isArray(data.items)) {
        for (const item of data.items) {
          if (!invoiceMap.has(item.invoice)) {
            const rawStatus = item.status;
            const normalizedStatus = (rawStatus === 'Pendiente' || (item.remaining > 0 && rawStatus !== 'Anulado'))
              ? 'Pendiente de Pago'
              : rawStatus;

            invoiceMap.set(item.invoice, {
              invoice: item.invoice,
              date: item.date,
              products: [],
              total: item.total,
              status: normalizedStatus,
              paymentMethod: item.paymentMethod,
              customerId: item.customerId,
              customerName: item.customerName,
              sellerName: item.cashierName || 'Joel Eliseo',
              terminalId: item.terminalId || '1',
              certifiedAt: item.certifiedAt,
              felUuid: item.felUuid,
              remaining: typeof item.remaining === 'number' ? item.remaining : parseQ(item.remaining),
              branchId: item.branchId || 'branch-matriz',
              payments: [],
            });
          }
        }
      }
    }
  } catch {
    // Si la API falla, los datos en memoria local se preservan
  }

  return Array.from(invoiceMap.values());
}

export async function certifyInvoice(
  customerId: string,
  invoiceId: string,
  branchIdOrName?: string,
  userContext?: { userId?: string; userName?: string; userRole?: string; branchId?: string; branchName?: string }
): Promise<DigifactCertifyResult> {
    await ensureDataIsSeeded();
    
    let customer: Customer | undefined;
    let invoiceIndex = -1;

    // Buscar en memoria por factura exacta
    for (const c of memoryCustomers) {
      const idx = (c.purchaseHistory || []).findIndex(p => p.invoice === invoiceId);
      if (idx !== -1) {
        customer = c;
        invoiceIndex = idx;
        break;
      }
    }

    if (!customer && customerId) {
      const cust = await getCustomer(customerId);
      if (cust && cust.purchaseHistory) {
        const idx = cust.purchaseHistory.findIndex(p => p.invoice === invoiceId);
        if (idx !== -1) {
          customer = cust;
          invoiceIndex = idx;
        }
      }
    }

    if (!customer || invoiceIndex === -1) {
      throw new Error(`No se encontró la factura ${invoiceId} para certificar.`);
    }

    const target = customer.purchaseHistory[invoiceIndex];
    if (target.status === 'Anulado') {
        throw new Error(`La factura ${invoiceId} está anulada y no se puede certificar.`);
    }

    const branchToUse = branchIdOrName || target.branchId || 'branch-matriz';

    // Invocar certificación oficial de Digifact (SAT Guatemala)
    const certResult = await certifyInvoiceWithDigifact(target, customer, branchToUse);

    if (!certResult.success && certResult.errorMessage) {
      throw new Error(certResult.errorMessage);
    }

    target.certifiedAt = certResult.enrolledTimeStamp || new Date().toISOString();
    target.felUuid = certResult.authNumber || `SAT-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    target.felSeries = certResult.batch;
    target.felNumber = certResult.serial;
    target.felEstablishment = certResult.establishmentNumber;
    if (certResult.pdfBase64) target.felPdfBase64 = certResult.pdfBase64;
    if (certResult.xmlBase64) target.felXmlBase64 = certResult.xmlBase64;

    // Si aún no estaba pagada, marcarla como Certificado
    if (target.status !== 'Pagado' && target.status !== 'Pago Parcial') {
        target.status = 'Certificado';
    }
    
    customer.purchaseHistory[invoiceIndex] = target;
    await saveCustomer(customer);

    // Registro inmutable en Bitácora de Auditoría
    try {
      await logAuditEvent({
          userId: userContext?.userId || null,
          userName: userContext?.userName || 'Cajero / Facturación',
          userRole: userContext?.userRole || 'Facturación',
          branchId: target.branchId || branchToUse,
          branchName: (target.branchId || branchToUse) === 'branch-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz',
          module: 'Facturación',
          action: 'CERTIFICAR_FEL',
          severity: 'INFO',
          description: `Factura ${target.invoice} certificada con Digifact SAT. UUID: ${target.felUuid}, Serie: ${target.felSeries || 'N/A'}, Correlativo: ${target.felNumber || 'N/A'}, Establecimiento SAT: ${target.felEstablishment || 1}.`,
          metadata: JSON.stringify({
            invoice: target.invoice,
            felUuid: target.felUuid,
            series: target.felSeries,
            serial: target.felNumber,
            establishment: target.felEstablishment,
          }),
      });
    } catch {}

    return certResult;
}

export async function cancelInvoice(invoice: InvoiceWithCustomerAndBalance): Promise<void> {
    await ensureDataIsSeeded();
    
    const customer = await getCustomer(invoice.customerId);
    if (!customer) return;

    const invoiceIndex = (customer.purchaseHistory || []).findIndex(p => p.invoice === invoice.invoice);
    if (invoiceIndex === -1) return;
    
    const storedInvoice = customer.purchaseHistory[invoiceIndex];
    if (storedInvoice.status === 'Anulado') {
        throw new Error(`La factura ${invoice.invoice} ya está anulada.`);
    }

    // Se recalcula a partir de los datos guardados (no de los recibidos por parámetro)
    const invoiceTotal = parseQ(storedInvoice.total);
    const amountPaid = (storedInvoice.payments || []).reduce((sum, p) => sum + p.amount, 0);
    const outstanding = Math.max(0, invoiceTotal - amountPaid);
    // Las facturas registradas como 'Pagado' sin pagos detallados (p. ej. ventas de contado en TPV)
    // se consideran cobradas completamente.
    const effectivePaid = storedInvoice.status === 'Pagado' && amountPaid === 0 ? invoiceTotal : amountPaid;
    
    const originalStatus = storedInvoice.status;

    // 1. Change invoice status
    storedInvoice.status = 'Anulado';
    
    // 2. Reverse stock
    const warehouseId = parseInt(storedInvoice.warehouseId ?? storedInvoice.branchId, 10) || 1;
    await cancelStockSale(storedInvoice.products, storedInvoice.invoice, warehouseId);
    
    // 3. Handle payment reversal
    // A) Lo cobrado se devuelve al cliente desde la caja
    if (effectivePaid > 0) {
        await addCashRegisterMovement({
            id: Date.now(),
            fecha: formatLocalDateTime(new Date()),
            tipo: 'Salida Manual',
            concepto: `Devolución por anulación de Factura ${storedInvoice.invoice}`,
            ingreso: 0,
            egreso: effectivePaid,
            branchId: storedInvoice.branchId,
            terminalId: storedInvoice.terminalId,
        });
    }

    // B) Lo pendiente deja de ser deuda del cliente
    if (outstanding > 0 && originalStatus !== 'Pagado' && customer.id !== GENERAL_CUSTOMER.id) {
        const currentBalance = parseQ(customer.currentBalance);
        customer.currentBalance = `Q${Math.max(0, currentBalance - outstanding).toFixed(2)}`;
    }
    
    await saveCustomer(customer);

    // Registro inmutable en Bitácora de Auditoría
    await logAuditEvent({
        userId: null,
        userName: 'Usuario de Facturación',
        userRole: 'Facturación / Caja',
        branchId: storedInvoice.branchId,
        branchName: storedInvoice.branchId === 'branch-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz',
        terminalId: storedInvoice.terminalId || null,
        terminalName: storedInvoice.terminalId ? `Terminal ${storedInvoice.terminalId}` : 'Caja Principal',
        deviceId: 'WS-POS-LOCAL',
        module: 'Facturación',
        action: 'FACTURA_ANULADA',
        severity: 'CRITICAL',
        description: `Factura ${storedInvoice.invoice} anulada en el sistema. Stock devuelto a bodega (${warehouseId}). Total revertido: Q${invoiceTotal.toFixed(2)}.`,
        metadata: JSON.stringify({
            invoiceNumber: storedInvoice.invoice,
            customerId: customer.id,
            customerName: customer.name,
            total: invoiceTotal,
            effectivePaid,
            outstanding,
            originalStatus,
        }),
    });
}

export interface InvoiceDiffEntry {
    field: string;
    label: string;
    before: any;
    after: any;
}

export interface ModifyInvoicePayload {
    status?: string;
    dueDate?: string;
    notes?: string;
    total?: string;
    sellerName?: string;
}

export interface ModifyInvoiceUserContext {
    userId?: string;
    userName: string;
    userRole: string;
    branchId?: string;
    branchName?: string;
    terminalId?: string;
    deviceId?: string;
    supervisor?: string;
}

export async function modifyInvoice(
    customerId: string,
    invoiceNumber: string,
    updates: ModifyInvoicePayload,
    reason: string,
    userContext: ModifyInvoiceUserContext
): Promise<{ success: boolean; invoice: Purchase; diff: InvoiceDiffEntry[] }> {
    await ensureDataIsSeeded();

    let customer = await getCustomer(customerId);
    let invoiceIndex = customer?.purchaseHistory?.findIndex(p => p.invoice === invoiceNumber) ?? -1;

    if (!customer || invoiceIndex === -1) {
        for (const c of memoryCustomers) {
            const idx = (c.purchaseHistory || []).findIndex(p => p.invoice === invoiceNumber);
            if (idx !== -1) {
                customer = c;
                invoiceIndex = idx;
                break;
            }
        }
    }

    if (!customer || invoiceIndex === -1) {
        throw new Error(`No se encontró la factura ${invoiceNumber} en el historial de clientes.`);
    }

    const storedInvoice = customer.purchaseHistory[invoiceIndex];

    const previousState = {
        status: storedInvoice.status,
        dueDate: storedInvoice.dueDate || 'N/A',
        notes: storedInvoice.notes || 'N/A',
        total: storedInvoice.total,
        sellerName: storedInvoice.sellerName || 'N/A',
    };

    const diff: InvoiceDiffEntry[] = [];

    if (updates.status !== undefined && updates.status !== storedInvoice.status) {
        diff.push({
            field: 'status',
            label: 'Estado de la Factura',
            before: storedInvoice.status,
            after: updates.status,
        });
    }

    if (updates.dueDate !== undefined && updates.dueDate !== (storedInvoice.dueDate || '')) {
        diff.push({
            field: 'dueDate',
            label: 'Fecha de Vencimiento',
            before: storedInvoice.dueDate || 'Sin fecha',
            after: updates.dueDate || 'Sin fecha',
        });
    }

    if (updates.notes !== undefined && updates.notes !== (storedInvoice.notes || '')) {
        diff.push({
            field: 'notes',
            label: 'Notas / Observaciones',
            before: storedInvoice.notes || 'Sin notas',
            after: updates.notes || 'Sin notas',
        });
    }

    if (updates.total !== undefined && updates.total !== storedInvoice.total) {
        diff.push({
            field: 'total',
            label: 'Importe Total',
            before: storedInvoice.total,
            after: updates.total,
        });
    }

    if (updates.sellerName !== undefined && updates.sellerName !== (storedInvoice.sellerName || '')) {
        diff.push({
            field: 'sellerName',
            label: 'Vendedor Responsable',
            before: storedInvoice.sellerName || 'N/A',
            after: updates.sellerName || 'N/A',
        });
    }

    if (diff.length === 0) {
        return { success: false, invoice: storedInvoice, diff: [] };
    }

    // Aplicar modificaciones
    if (updates.status !== undefined) storedInvoice.status = updates.status as any;
    if (updates.dueDate !== undefined) storedInvoice.dueDate = updates.dueDate;
    if (updates.notes !== undefined) storedInvoice.notes = updates.notes;
    if (updates.total !== undefined) storedInvoice.total = updates.total;
    if (updates.sellerName !== undefined) storedInvoice.sellerName = updates.sellerName;

    customer.purchaseHistory[invoiceIndex] = storedInvoice;
    await saveCustomer(customer);

    const newState = {
        status: storedInvoice.status,
        dueDate: storedInvoice.dueDate || 'N/A',
        notes: storedInvoice.notes || 'N/A',
        total: storedInvoice.total,
        sellerName: storedInvoice.sellerName || 'N/A',
    };

    const summaryDiff = diff.map(d => `${d.label}: de "${d.before}" a "${d.after}"`).join(' | ');

    await logAuditEvent({
        userId: userContext.userId || null,
        userName: userContext.userName,
        userRole: userContext.userRole,
        branchId: userContext.branchId || storedInvoice.branchId || null,
        branchName: userContext.branchName || (storedInvoice.branchId === 'branch-sucursal-2' ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz'),
        terminalId: userContext.terminalId || storedInvoice.terminalId || null,
        terminalName: userContext.terminalId ? `Terminal ${userContext.terminalId}` : 'Puesto de Facturación',
        deviceId: userContext.deviceId || 'WS-POS-LOCAL',
        module: 'Facturación',
        action: 'FACTURA_MODIFICADA',
        severity: 'CRITICAL',
        description: `Factura ${invoiceNumber} modificada por ${userContext.userName}. ${summaryDiff}. Motivo: ${reason}`,
        authorizedBy: userContext.supervisor || null,
        metadata: JSON.stringify({
            invoiceNumber,
            customerId: customer.id,
            customerName: customer.name,
            reason,
            previousState,
            newState,
            diff,
            authorizedBy: userContext.supervisor || null,
        }),
    });

    return { success: true, invoice: storedInvoice, diff };
}

export async function registerPayment(customerId: string, invoiceId: string, paymentAmount: number, paymentMethod: string, documentNumber?: string): Promise<void> {
    await ensureDataIsSeeded();
    
    // 1. Encontrar el cliente que contiene efectivamente esta factura
    let customer: Customer | undefined;
    let invoiceIndex = -1;

    // Buscar primero en memoria local por factura exacta (resuelve discrepancia de IDs)
    for (const c of memoryCustomers) {
      const idx = (c.purchaseHistory || []).findIndex(p => p.invoice === invoiceId);
      if (idx !== -1) {
        customer = c;
        invoiceIndex = idx;
        break;
      }
    }

    if (!customer && customerId) {
      const cust = await getCustomer(customerId);
      if (cust && cust.purchaseHistory) {
        const idx = cust.purchaseHistory.findIndex(p => p.invoice === invoiceId);
        if (idx !== -1) {
          customer = cust;
          invoiceIndex = idx;
        }
      }
    }

    if (!customer || invoiceIndex === -1) {
      console.warn(`No se encontró la factura ${invoiceId} para registrar el pago.`);
      return;
    }

    const invoice = customer.purchaseHistory[invoiceIndex];

    if (!(paymentAmount > 0)) {
        throw new Error('El monto del pago debe ser mayor que cero.');
    }
    if (invoice.status === 'Anulado') {
        throw new Error(`La factura ${invoiceId} está anulada.`);
    }
    const alreadyPaid = (invoice.payments || []).reduce((sum, p) => sum + p.amount, 0);
    const outstandingBefore = parseQ(invoice.total) - alreadyPaid;
    if (paymentAmount > outstandingBefore + 0.001) {
        throw new Error(`El pago (Q${paymentAmount.toFixed(2)}) excede el saldo pendiente de la factura (Q${outstandingBefore.toFixed(2)}).`);
    }

    if (!invoice.payments) {
        invoice.payments = [];
    }
    invoice.payments.push({
        date: new Date().toISOString().split('T')[0],
        amount: paymentAmount,
        method: paymentMethod,
        documentNumber: documentNumber || '',
    });

    const invoiceTotal = parseQ(invoice.total);
    const totalPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
    
    if (totalPaid >= invoiceTotal - 0.001) { // Tolerance for float issues
        invoice.status = 'Pagado';
    } else {
        invoice.status = 'Pago Parcial';
    }
    
    customer.purchaseHistory[invoiceIndex] = invoice;
    
    if (customer.id !== GENERAL_CUSTOMER.id) {
      const currentBalance = parseQ(customer.currentBalance);
      customer.currentBalance = `Q${Math.max(0, currentBalance - paymentAmount).toFixed(2)}`;
    }
    
    await saveCustomer(customer);
}

export interface BulkPaymentResult {
    customer: Customer;
    paymentApplied: {
        invoiceId: string;
        amountApplied: number;
    }[];
    originalBalance: number;
    newBalance: number;
}


export async function registerBulkPayment(customerId: string, totalPayment: number, paymentMethod: string, documentNumber?: string, strategy: 'fifo' | 'lifo' = 'fifo'): Promise<BulkPaymentResult> {
    await ensureDataIsSeeded();
    if (customerId === '0') throw new Error("Cannot apply bulk payment to default customer.");

    let customer = memoryCustomers.find(c => c.id === customerId);
    if (!customer) {
      customer = await getCustomer(customerId);
    }
    if (!customer) throw new Error("Customer not found.");

    // Sincronizar purchaseHistory si viniera de SQLite
    const memCust = memoryCustomers.find(m => m.id === customer!.id || m.nit === customer!.nit || m.name === customer!.name);
    if (memCust && memCust.purchaseHistory && memCust.purchaseHistory.length > 0) {
      customer.purchaseHistory = memCust.purchaseHistory;
    }

    if (!(totalPayment > 0)) throw new Error('El monto del abono debe ser mayor que cero.');
    const originalBalance = parseQ(customer.currentBalance);
    let remainingPayment = totalPayment;
    const paymentApplied: { invoiceId: string; amountApplied: number }[] = [];

    const pendingInvoices = (customer.purchaseHistory || [])
        .filter(p => p.status === 'Pendiente de Pago' || p.status === 'Pago Parcial' || p.status === 'Certificado')
        .sort((a, b) => {
            const timeA = new Date(a.date).getTime();
            const timeB = new Date(b.date).getTime();
            return strategy === 'lifo' ? timeB - timeA : timeA - timeB;
        });

    for (const invoice of pendingInvoices) {
        if (remainingPayment <= 0) break;

        const invoiceTotal = parseQ(invoice.total);
        const totalPaid = (invoice.payments || []).reduce((sum, p) => sum + p.amount, 0);
        const outstandingAmount = invoiceTotal - totalPaid;

        if (outstandingAmount > 0) {
            const paymentForThisInvoice = Math.min(remainingPayment, outstandingAmount);
            
            if (!invoice.payments) {
                invoice.payments = [];
            }
            invoice.payments.push({
                date: new Date().toISOString().split('T')[0],
                amount: paymentForThisInvoice,
                method: paymentMethod,
                documentNumber: documentNumber || 'Abono a Cuenta',
            });

            paymentApplied.push({ invoiceId: invoice.invoice, amountApplied: paymentForThisInvoice });

            const newTotalPaid = totalPaid + paymentForThisInvoice;
            if (newTotalPaid >= invoiceTotal - 0.001) {
                invoice.status = 'Pagado';
            } else {
                invoice.status = 'Pago Parcial';
            }
            
            remainingPayment -= paymentForThisInvoice;
        }
    }
    
    const newBalance = Math.max(0, originalBalance - totalPayment);
    customer.currentBalance = `Q${newBalance.toFixed(2)}`;

    await saveCustomer(customer);
    
    if (memCust && memCust !== customer) {
      memCust.purchaseHistory = customer.purchaseHistory;
      memCust.currentBalance = customer.currentBalance;
      persistCustomers();
    }

    return {
        customer,
        paymentApplied,
        originalBalance,
        newBalance,
    };
}

export async function addDiscountVoucherToCustomer(customerId: string, voucher: DiscountVoucher): Promise<void> {
    await ensureDataIsSeeded();
    const customer = await getCustomer(customerId);
    if (!customer) return;

    if (!customer.vouchers) {
        customer.vouchers = [];
    }
    customer.vouchers.push(voucher);
    await saveCustomer(customer);
}

export interface ReservationWithDetails extends Reservation {
    customerName: string;
}

export async function getAllReservations(): Promise<ReservationWithDetails[]> {
    await ensureDataIsSeeded();
    const customers = await getCustomers();
    let allReservations: ReservationWithDetails[] = [];

    if (db) {
        for (const customer of customers) {
            if (customer.id === '0') continue;
            const reservationsCol = collection(db, 'customers', customer.id, 'reservations');
            const reservationsSnapshot = await getDocs(reservationsCol);
            reservationsSnapshot.forEach(doc => {
                 allReservations.push({
                    ...(doc.data() as Reservation),
                    customerName: customer.name,
                });
            });
        }
    } else {
        for (const customer of customers) {
            if (customer.reservations) {
                const customerReservations = customer.reservations.map(res => ({
                    ...res,
                    customerName: customer.name
                }));
                allReservations.push(...customerReservations);
            }
        }
    }
    
    return allReservations.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}


export async function saveReservation(customerId: string, reservationData: Omit<Reservation, 'id'> | Reservation): Promise<Reservation> {
    await ensureDataIsSeeded();
    const customer = await getCustomer(customerId);
    if (!customer) throw new Error(`Customer with ID ${customerId} not found.`);

    if (!customer.reservations) {
        customer.reservations = [];
    }
    
    // Check if it's a new reservation or an update
    if ('id' in reservationData) {
        // It's an update
        const index = customer.reservations.findIndex(r => r.id === reservationData.id);
        if (index !== -1) {
            customer.reservations[index] = reservationData;
            await saveCustomer(customer);
            return reservationData;
        } else {
             // If not found, treat as new (though this shouldn't happen with proper use)
        }
    } 

    // La numeración debe ser global (no por cliente); si no, dos clientes
    // tendrían el mismo número de apartado/encargo.
    const prefix = reservationData.type === 'apartado' ? 'AP' : 'EN';
    const allReservations = await getAllReservations();
    const maxNumber = allReservations
        .filter(r => r.id.startsWith(`${prefix}-`))
        .reduce((max, r) => Math.max(max, parseInt(r.id.split('-')[1], 10) || 0), 0);
    const newNumber = maxNumber + 1;
    
    const newReservation: Reservation = {
        ...reservationData,
        id: `${prefix}-${newNumber.toString().padStart(3, '0')}`,
    };

    customer.reservations.push(newReservation);
    await saveCustomer(customer);
    return newReservation;
}

export async function getAllRepairOrders(): Promise<RepairOrder[]> {
    await ensureDataIsSeeded();
    const customers = await getCustomers();
    let allRepairOrders: RepairOrder[] = [];

    for (const customer of customers) {
        if (customer.id === '0' || !customer.repairOrders) continue;
        allRepairOrders.push(...customer.repairOrders);
    }
    
    return allRepairOrders.sort((a, b) => new Date(b.creationDate).getTime() - new Date(a.creationDate).getTime());
}

export async function getRepairOrder(id: string): Promise<RepairOrder | null> {
    await ensureDataIsSeeded();
    const customers = await getCustomers();
    for (const customer of customers) {
        const repairOrder = (customer.repairOrders || []).find(ro => ro.id === id);
        if (repairOrder) {
            return repairOrder;
        }
    }
    return null;
}

export async function saveRepairOrder(orderData: RepairOrder): Promise<void> {
    await ensureDataIsSeeded();
    const customer = await getCustomer(orderData.customerId);
    if (!customer) throw new Error(`Customer with ID ${orderData.customerId} not found.`);

    if (!customer.repairOrders) {
        customer.repairOrders = [];
    }

    const index = customer.repairOrders.findIndex(ro => ro.id === orderData.id);
    if (index !== -1) {
        customer.repairOrders[index] = orderData;
    } else {
        customer.repairOrders.push(orderData);
    }

    await saveCustomer(customer);
}

export async function getRepairHistoryForEquipment(serialNumber: string): Promise<RepairOrder[]> {
    if (!serialNumber) return [];
    
    const allOrders = await getAllRepairOrders();
    return allOrders.filter(order => order.equipment.serialNumber === serialNumber);
}
