'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import {
  ArrowLeft,
  Save,
  Calendar as CalendarIcon,
  Users,
  Package2,
  ChevronDown,
  PlusCircle,
  Trash2,
  Shuffle,
  Truck,
  MapPin,
  CheckCircle2,
  Sparkles,
  Info,
} from 'lucide-react';
import {
  getPendingDeliveryOrders,
  type OrderWithCustomer,
  saveDeliveryRoute,
  generateNewDeliveryRouteId,
  type Order,
  getDrivers,
  type Driver,
} from '@/lib/servicios';
import { format } from 'date-fns';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';

type StagedItem = {
  orderId: string;
  customerId: string;
  customerName: string;
  products: {
    sku: string;
    name: string;
    qty: number;
    price: number;
  }[];
  deliveryAddress?: Order['deliveryAddress'];
};

export default function NewDeliveryPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [pendingOrders, setPendingOrders] = useState<OrderWithCustomer[]>([]);
  const [stagedItems, setStagedItems] = useState<StagedItem[]>([]);
  const [routeDate, setRouteDate] = useState<Date | undefined>(new Date());
  const [driver, setDriver] = useState<string>('Melvin');
  const [dispatchOrigin, setDispatchOrigin] = useState<string>('wh-matriz-1');
  const [deliveryScenario, setDeliveryScenario] = useState<'normal' | 'cross'>('normal');
  const [availableDrivers, setAvailableDrivers] = useState<Driver[]>([]);
  const [quantitiesToDeliver, setQuantitiesToDeliver] = useState<Record<string, number>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    async function loadData() {
      const orders = await getPendingDeliveryOrders();
      const drivers = await getDrivers();
      setPendingOrders(orders);
      setAvailableDrivers(drivers);

      // Pre-cargar cantidades por defecto con el pendiente
      const initialQuantities: Record<string, number> = {};
      orders.forEach((o) => {
        o.products.forEach((p) => {
          const pending = p.qty - (p.qtyDelivered || 0);
          if (pending > 0) {
            initialQuantities[`${o.id}-${p.sku}`] = pending;
          }
        });
      });
      setQuantitiesToDeliver(initialQuantities);
    }
    loadData();
  }, []);

  const handleQuantityChange = (orderId: string, sku: string, qty: number) => {
    const key = `${orderId}-${sku}`;
    setQuantitiesToDeliver((prev) => ({ ...prev, [key]: isNaN(qty) ? 0 : qty }));
  };

  const handleStageAllFromOrder = (order: OrderWithCustomer) => {
    const itemsToStage = order.products
      .map((p) => {
        const pending = p.qty - (p.qtyDelivered || 0);
        return {
          ...p,
          qty: pending,
        };
      })
      .filter((p) => p.qty > 0);

    if (itemsToStage.length === 0) return;

    setStagedItems((prev) => {
      const filtered = prev.filter((item) => item.orderId !== order.id);
      return [
        ...filtered,
        {
          orderId: order.id,
          customerId: order.customerId,
          customerName: order.customerName,
          products: itemsToStage,
          deliveryAddress: order.deliveryAddress,
        },
      ];
    });

    toast({
      title: 'Pedido añadido completo',
      description: `Se agregaron ${itemsToStage.length} producto(s) del pedido ${order.id}.`,
    });
  };

  const handleStageOrderItems = (order: OrderWithCustomer) => {
    const itemsToStage = order.products
      .map((p) => {
        const key = `${order.id}-${p.sku}`;
        const qtyToDeliver = quantitiesToDeliver[key] || 0;
        const qtyPending = p.qty - (p.qtyDelivered || 0);
        return {
          ...p,
          qty: Math.min(qtyToDeliver, qtyPending),
        };
      })
      .filter((p) => p.qty > 0);

    if (itemsToStage.length === 0) {
      toast({
        title: 'Atención',
        description: 'Debes ingresar una cantidad mayor a 0 para al menos un producto.',
        variant: 'destructive',
      });
      return;
    }

    setStagedItems((prev) => {
      const filtered = prev.filter((item) => item.orderId !== order.id);
      return [
        ...filtered,
        {
          orderId: order.id,
          customerId: order.customerId,
          customerName: order.customerName,
          products: itemsToStage,
          deliveryAddress: order.deliveryAddress,
        },
      ];
    });

    toast({
      title: 'Carga actualizada',
      description: `Pedido ${order.id} cargado en la ruta.`,
    });
  };

  const handleUnstageOrder = (orderId: string) => {
    setStagedItems((prev) => prev.filter((item) => item.orderId !== orderId));
  };

  const totalItems = stagedItems.reduce(
    (acc, order) => acc + order.products.reduce((sum, p) => sum + p.qty, 0),
    0
  );
  const totalValue = stagedItems.reduce(
    (acc, order) => acc + order.products.reduce((sum, p) => sum + p.price * p.qty, 0),
    0
  );

  const getWarehouseLabel = (whId: string) => {
    switch (whId) {
      case 'wh-matriz-1':
        return 'Casa Matriz (Bodega Principal - Tacaná)';
      case 'wh-matriz-2':
        return 'Casa Matriz (Bodega Material Pesado - Tacaná)';
      case 'wh-sucursal-2':
        return 'Sucursal 2 (Bodega Sujchay)';
      default:
        return 'Bodega Local';
    }
  };

  const isCrossDispatch =
    deliveryScenario === 'cross' ||
    (dispatchOrigin.startsWith('wh-matriz') &&
      stagedItems.some(
        (o) =>
          o.deliveryAddress?.city?.toLowerCase().includes('sujchay') ||
          o.deliveryAddress?.street?.toLowerCase().includes('sujchay')
      ));

  const handleSaveRoute = async () => {
    if (stagedItems.length === 0) {
      toast({
        title: 'Ruta vacía',
        description: 'Por favor, añade al menos un pedido antes de guardar la ruta.',
        variant: 'destructive',
      });
      return;
    }

    if (!driver || !routeDate) {
      toast({
        title: 'Faltan datos requeridos',
        description: 'Por favor selecciona el conductor asignado y la fecha de entrega.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const deliveryOrders: Order[] = await Promise.all(
        stagedItems.map(async (item) => {
          const originalOrderData = await getPendingDeliveryOrders();
          const originalOrder = originalOrderData.find((o) => o.id === item.orderId);
          return {
            ...(originalOrder || {
              id: item.orderId,
              date: format(new Date(), 'yyyy-MM-dd'),
              total: `Q${item.products.reduce((s, p) => s + p.price * p.qty, 0).toFixed(2)}`,
              status: 'En Ruta',
            }),
            products: item.products.map((p) => ({
              ...p,
              qtyDelivered: 0,
            })),
            deliveryAddress: item.deliveryAddress,
          };
        })
      );

      const newRoute = {
        id: await generateNewDeliveryRouteId(),
        driver,
        date: format(routeDate, 'yyyy-MM-dd'),
        status: 'Programada' as const,
        stops: [...new Set(stagedItems.map((o) => o.customerId))].length,
        totalValue,
        totalItems,
        dispatchBranchId: dispatchOrigin === 'wh-sucursal-2' ? 'branch-sucursal-2' : 'branch-matriz',
        warehouseId: dispatchOrigin,
        orders: deliveryOrders,
      };

      await saveDeliveryRoute(newRoute);

      toast({
        title: 'Ruta Creada Exitosamente',
        description: `Se registró la ruta ${newRoute.id} con ${totalItems} producto(s) para entrega.`,
      });

      router.push('/deliveries');
    } catch (err: any) {
      toast({
        title: 'Error al crear ruta',
        description: err.message || 'Ocurrió un error inesperado.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href="/deliveries">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold font-headline tracking-tight">Nueva Ruta de Entrega</h1>
            <p className="text-muted-foreground text-sm">
              Planificación de despacho, asignación de vehículo y control de inventario origen.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/deliveries">Cancelar</Link>
          </Button>
          <Button onClick={handleSaveRoute} disabled={isSubmitting} className="gap-2">
            <Save className="h-4 w-4" />
            {isSubmitting ? 'Guardando...' : 'Guardar y Programar'}
          </Button>
        </div>
      </div>

      {/* Banner de Despacho Cruzado o Normal */}
      {isCrossDispatch ? (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
          <Shuffle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-amber-900 dark:text-amber-200">
                Escenario Activo: Despacho Cruzado (Cross-Dispatch)
              </span>
              <Badge variant="outline" className="text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40">
                Logística Multitienda
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Esta ruta despachará pedidos desde <strong>{getWarehouseLabel(dispatchOrigin)}</strong>. 
              Al liquidar la entrega, el inventario se rebajará directamente de esta bodega física aunque las órdenes 
              hayan sido vendidas en otra sucursal.
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 flex items-start gap-3">
          <Truck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <span className="font-bold text-sm text-emerald-900 dark:text-emerald-200">
              Escenario: Reparto a Domicilio Local
            </span>
            <p className="text-xs text-muted-foreground">
              El camión saldrá de <strong>{getWarehouseLabel(dispatchOrigin)}</strong> para abastecer pedidos de la zona local.
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Package2 className="h-5 w-5 text-primary" />
                    Pedidos Pendientes de Despacho
                  </CardTitle>
                  <CardDescription>
                    Selecciona pedidos y define la cantidad parcial o total a cargar en el camión.
                  </CardDescription>
                </div>
                <Badge variant="secondary">
                  {pendingOrders.length} pedido(s) disponible(s)
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {pendingOrders.length > 0 ? (
                  pendingOrders.map((order) => {
                    const isStaged = stagedItems.some((s) => s.orderId === order.id);
                    return (
                      <Collapsible key={order.id} className="border rounded-lg overflow-hidden transition-all">
                        <CollapsibleTrigger className="w-full p-4 hover:bg-muted/50 text-left">
                          <div className="flex justify-between items-center gap-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm font-mono">{order.id}</span>
                                <span className="font-semibold text-sm">{order.customerName}</span>
                                {isStaged && (
                                  <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] gap-1">
                                    <CheckCircle2 className="h-3 w-3" /> En Camión
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                <span>Total: {order.total}</span>
                                {order.deliveryAddress && (
                                  <span className="flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {order.deliveryAddress.street}, {order.deliveryAddress.city}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <Badge variant="outline" className="text-xs">
                                {order.products.reduce((acc, p) => acc + (p.qty - (p.qtyDelivered || 0)), 0)} pend.
                              </Badge>
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </div>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="p-4 border-t bg-muted/30 space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                Productos para cargar
                              </h4>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs gap-1"
                                onClick={() => handleStageAllFromOrder(order)}
                              >
                                <Sparkles className="h-3.5 w-3.5 text-primary" />
                                Cargar Todo el Pedido
                              </Button>
                            </div>

                            {order.products
                              .filter((p) => p.qty > (p.qtyDelivered || 0))
                              .map((p) => {
                                const key = `${order.id}-${p.sku}`;
                                const pendingQty = p.qty - (p.qtyDelivered || 0);
                                const currentQty = quantitiesToDeliver[key] ?? pendingQty;

                                return (
                                  <div
                                    key={p.sku}
                                    className="flex items-center justify-between gap-4 p-2 rounded-md bg-background border text-xs"
                                  >
                                    <div className="space-y-0.5">
                                      <p className="font-medium text-sm">{p.name}</p>
                                      <p className="text-muted-foreground text-[11px]">
                                        SKU: <span className="font-mono">{p.sku}</span> | Pendiente: {pendingQty} | Precio: Q{p.price.toFixed(2)}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[11px] text-muted-foreground">A despachar:</span>
                                      <Input
                                        type="number"
                                        className="w-20 h-8 text-center text-xs"
                                        value={currentQty}
                                        max={pendingQty}
                                        min={0}
                                        onChange={(e) =>
                                          handleQuantityChange(order.id, p.sku, parseInt(e.target.value, 10))
                                        }
                                      />
                                    </div>
                                  </div>
                                );
                              })}

                            <div className="flex justify-end pt-2">
                              <Button
                                size="sm"
                                onClick={() => handleStageOrderItems(order)}
                                className="gap-1.5 h-8 text-xs"
                              >
                                <PlusCircle className="h-3.5 w-3.5" />
                                Confirmar Items en Camión
                              </Button>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })
                ) : (
                  <div className="h-28 text-center flex flex-col items-center justify-center text-muted-foreground text-sm border border-dashed rounded-lg">
                    <Package2 className="h-8 w-8 mb-1 opacity-50" />
                    No hay pedidos pendientes de entrega en este momento.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Truck className="h-5 w-5 text-primary" />
                    Manifiesto de Carga del Camión
                  </CardTitle>
                  <CardDescription>
                    Detalle de los pedidos y bultos que formarán parte de la hoja de ruta.
                  </CardDescription>
                </div>
                {stagedItems.length > 0 && (
                  <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                    {stagedItems.length} destino(s) cargado(s)
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {stagedItems.length > 0 ? (
                <div className="space-y-3">
                  {stagedItems.map((order) => (
                    <div
                      key={order.orderId}
                      className="border rounded-lg p-3 bg-card hover:bg-muted/20 transition-colors"
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-sm">{order.orderId}</span>
                            <span className="font-semibold text-sm">{order.customerName}</span>
                          </div>
                          {order.deliveryAddress && (
                            <p className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {order.deliveryAddress.street}, {order.deliveryAddress.city}
                            </p>
                          )}
                          <div className="pt-1 flex flex-wrap gap-1.5">
                            {order.products.map((p) => (
                              <Badge key={p.sku} variant="secondary" className="text-[11px] font-normal">
                                {p.qty}x {p.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 h-8 px-2"
                          onClick={() => handleUnstageOrder(order.orderId)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-28 text-center flex flex-col items-center justify-center text-muted-foreground text-sm border border-dashed rounded-lg">
                  <Truck className="h-8 w-8 mb-1 opacity-40" />
                  Aún no has añadido ningún pedido al camión.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4 text-primary" />
                Configuración del Despacho
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="deliveryScenario" className="text-xs font-semibold">
                  Modalidad de Despacho
                </Label>
                <Select
                  value={deliveryScenario}
                  onValueChange={(val: 'normal' | 'cross') => setDeliveryScenario(val)}
                >
                  <SelectTrigger id="deliveryScenario" className="h-9 text-xs">
                    <SelectValue placeholder="Seleccionar modalidad..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal" className="text-xs">
                      Reparto Local Estándar
                    </SelectItem>
                    <SelectItem value="cross" className="text-xs">
                      Despacho Cruzado (Cross-Dispatch)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dispatchOrigin" className="text-xs font-semibold">
                  Bodega Física de Origen (Rebaja de Stock)
                </Label>
                <Select value={dispatchOrigin} onValueChange={setDispatchOrigin}>
                  <SelectTrigger id="dispatchOrigin" className="h-9 text-xs">
                    <SelectValue placeholder="Seleccionar bodega..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wh-matriz-1" className="text-xs">
                      Casa Matriz - Bodega Principal (Tacaná)
                    </SelectItem>
                    <SelectItem value="wh-matriz-2" className="text-xs">
                      Casa Matriz - Bodega Material Pesado (Tacaná)
                    </SelectItem>
                    <SelectItem value="wh-sucursal-2" className="text-xs">
                      Sucursal 2 - Bodega Sujchay
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Al completar y liquidar la entrega, los productos se descontarán de esta bodega física.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="routeDate" className="text-xs font-semibold">
                  Fecha de la Ruta
                </Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal h-9 text-xs"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {routeDate ? format(routeDate, 'PPP') : <span>Elige una fecha</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={routeDate} onSelect={setRouteDate} initialFocus />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="driver" className="text-xs font-semibold">
                  Conductor Asignado
                </Label>
                <Select value={driver} onValueChange={setDriver}>
                  <SelectTrigger id="driver" className="h-9 text-xs">
                    <SelectValue placeholder="Seleccionar conductor..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Melvin" className="text-xs">
                      Melvin
                    </SelectItem>
                    <SelectItem value="Pedro Morales" className="text-xs">
                      Pedro Morales
                    </SelectItem>
                    <SelectItem value="Sofia Castillo" className="text-xs">
                      Sofia Castillo
                    </SelectItem>
                    {availableDrivers.map((d) => (
                      <SelectItem key={d.id} value={d.name} className="text-xs">
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary" />
                Resumen de la Carga
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  Paradas Estimadas:
                </span>
                <span className="font-bold text-base font-mono">
                  {[...new Set(stagedItems.map((o) => o.customerId))].length}
                </span>
              </div>
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Package2 className="h-4 w-4 text-muted-foreground" />
                  Bultos / Unidades:
                </span>
                <span className="font-bold text-base font-mono">{totalItems}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b">
                <span className="text-muted-foreground">Valor Total Pedidos:</span>
                <span className="font-bold text-lg font-mono text-primary">
                  Q{totalValue.toFixed(2)}
                </span>
              </div>
              <div className="pt-2 text-[11px] text-muted-foreground">
                <p>• La hoja de ruta generará el Manifiesto de Carga para firmas.</p>
                <p>• Se sincronizará automáticamente con la central y sucursales.</p>
              </div>
            </CardContent>
            <CardFooter className="pt-0">
              <Button
                className="w-full gap-2"
                onClick={handleSaveRoute}
                disabled={isSubmitting || stagedItems.length === 0}
              >
                <Save className="h-4 w-4" />
                {isSubmitting ? 'Guardando...' : 'Confirmar y Guardar Ruta'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
