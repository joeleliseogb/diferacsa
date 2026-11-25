'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  PlusCircle,
  Truck,
  Printer,
  CheckCircle2,
  MapPin,
  Clock,
  User,
  Layers,
  Shuffle,
  Eye,
  Calendar,
  AlertTriangle,
  PackageCheck,
} from 'lucide-react';
import type { DeliveryRoute } from '@/lib/delivery-service';
import { Skeleton } from '@/components/ui/skeleton';
import { getDeliveryRoutes, updateDeliveryRoute, getCompanyInfo, type CompanyInfo } from '@/lib/servicios';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { PrintableDeliveryManifest } from '@/components/printable-delivery-manifest';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { cn } from '@/lib/utils';

export default function DeliveriesPage() {
  const [deliveries, setDeliveries] = useState<DeliveryRoute[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRoute, setSelectedRoute] = useState<DeliveryRoute | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [statusFilter, setStatusFilter] = useState<'Todas' | 'Programada' | 'En Ruta' | 'Completada'>('Todas');
  const printableRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const loadDeliveries = async () => {
    setLoading(true);
    const [data, company] = await Promise.all([getDeliveryRoutes(), getCompanyInfo()]);
    setDeliveries(data);
    setCompanyInfo(company);
    setLoading(false);
  };

  useEffect(() => {
    loadDeliveries();
  }, []);

  const handleUpdateStatus = async (route: DeliveryRoute, newStatus: 'En Ruta' | 'Completada') => {
    try {
      const updated: DeliveryRoute = {
        ...route,
        status: newStatus,
      };

      await updateDeliveryRoute(updated);
      toast({
        title: newStatus === 'En Ruta' ? 'Ruta en Tránsito' : 'Entrega Liquidada con Éxito',
        description:
          newStatus === 'En Ruta'
            ? `La ruta ${route.id} ha salido con el conductor ${route.driver}.`
            : `Ruta ${route.id} completada. El inventario se ha descontado de la bodega física y los pedidos fueron actualizados.`,
      });

      setSelectedRoute(updated);
      await loadDeliveries();
      if (newStatus === 'Completada') {
        setDetailModalOpen(false);
      }
    } catch (err: any) {
      toast({
        title: 'Error al actualizar ruta',
        description: err.message || 'No se pudo actualizar el estado de la entrega.',
        variant: 'destructive',
      });
    }
  };

  const handlePrintManifest = (route: DeliveryRoute) => {
    setSelectedRoute(route);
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
          pdf.save(`Manifiesto-Carga-${route.id}-${route.date}.pdf`);
          toast({
            title: 'Manifiesto de Carga Descargado',
            description: `Se generó el PDF oficial de la ruta ${route.id}.`,
          });
        });
      }
    }, 150);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completada':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 gap-1"><CheckCircle2 className="h-3 w-3" />Completada</Badge>;
      case 'En Ruta':
        return <Badge className="bg-sky-500/10 text-sky-600 border-sky-500/30 gap-1 animate-pulse"><Truck className="h-3 w-3" />En Ruta</Badge>;
      case 'Programada':
        return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 gap-1"><Clock className="h-3 w-3" />Programada</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getWarehouseName = (whId?: string) => {
    if (whId === 'wh-sucursal-2' || whId === '3') return 'Bodega Sujchay (Sucursal 2)';
    if (whId === 'wh-matriz-2' || whId === '2') return 'Bodega Material Pesado (Matriz)';
    return 'Bodega Principal (Matriz Tacaná)';
  };

  const filteredDeliveries = deliveries.filter((d) => {
    if (statusFilter === 'Todas') return true;
    return d.status === statusFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold font-headline tracking-tight">Despachos y Rutas de Entrega</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Gestión logística, control de camiones, despacho cruzado y confirmación en destino.
          </p>
        </div>
        <Button asChild className="gap-2">
          <Link href="/deliveries/new">
            <PlusCircle className="h-4 w-4" />
            Nueva Ruta de Entrega
          </Link>
        </Button>
      </div>

      {/* Filtros de estado rápido */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(['Todas', 'Programada', 'En Ruta', 'Completada'] as const).map((st) => (
          <Button
            key={st}
            type="button"
            variant={statusFilter === st ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatusFilter(st)}
            className="text-xs h-8"
          >
            {st} ({st === 'Todas' ? deliveries.length : deliveries.filter((d) => d.status === st).length})
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Truck className="h-5 w-5 text-primary" />
            Rutas de Despacho Registradas
          </CardTitle>
          <CardDescription>
            Visualiza el origen físico de salida, chofer asignado y avance de entrega de cada ruta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No. Ruta</TableHead>
                <TableHead>Origen Despacho Físico</TableHead>
                <TableHead>Conductor / Chofer</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-center">Paradas / Pedidos</TableHead>
                <TableHead className="text-right">Valor Carga</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-24 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-16 ml-auto" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredDeliveries.length > 0 ? (
                filteredDeliveries.map((delivery) => {
                  const isCross = delivery.dispatchBranchId === 'branch-matriz' && 
                    delivery.orders.some((o: any) => o.branchId === 'branch-sucursal-2');

                  return (
                    <TableRow key={delivery.id} className="hover:bg-muted/40">
                      <TableCell className="font-mono font-bold">{delivery.id}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-xs font-semibold">{getWarehouseName(delivery.warehouseId)}</p>
                          {isCross && (
                            <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1">
                              <Shuffle className="h-2.5 w-2.5" />
                              Despacho Cruzado
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="flex items-center gap-1.5 text-xs font-medium">
                          <User className="h-3 w-3 text-muted-foreground" />
                          {delivery.driver}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{delivery.date}</TableCell>
                      <TableCell>{getStatusBadge(delivery.status)}</TableCell>
                      <TableCell className="text-center font-mono text-xs">
                        <Badge variant="secondary" className="font-bold">
                          {delivery.stops} {delivery.stops === 1 ? 'cliente' : 'clientes'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-xs">
                        Q{(delivery.totalValue || 0).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs px-2 gap-1"
                            onClick={() => {
                              setSelectedRoute(delivery);
                              setDetailModalOpen(true);
                            }}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Ver Hoja
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            title="Imprimir Manifiesto de Carga"
                            onClick={() => handlePrintManifest(delivery)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={8}>
                    <div className="flex flex-col items-center justify-center text-center p-12 border-2 border-dashed rounded-xl my-4">
                      <Truck className="w-12 h-12 text-muted-foreground/40 mb-3" />
                      <h3 className="text-base font-semibold">No hay rutas en este estado</h3>
                      <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        Crea una nueva ruta seleccionando pedidos pendientes y asignando un chofer y bodega de salida física.
                      </p>
                      <Button asChild size="sm" className="mt-4 gap-1.5">
                        <Link href="/deliveries/new">
                          <PlusCircle className="h-4 w-4" />
                          Crear Nueva Ruta
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal Detallado de Hoja de Ruta y Liquidación */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-6">
          {selectedRoute && (
            <>
              <DialogHeader className="pb-3 border-b shrink-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <DialogTitle className="text-xl font-bold">
                        Hoja de Ruta {selectedRoute.id}
                      </DialogTitle>
                      {getStatusBadge(selectedRoute.status)}
                    </div>
                    <DialogDescription className="text-xs mt-1">
                      Conductor: <span className="font-semibold text-foreground">{selectedRoute.driver}</span> • Fecha: {selectedRoute.date}
                    </DialogDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs h-8"
                    onClick={() => handlePrintManifest(selectedRoute)}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Descargar Manifiesto PDF
                  </Button>
                </div>
              </DialogHeader>

              <div className="flex-grow overflow-y-auto py-3 space-y-4 pr-1">
                {/* Resumen de Logística */}
                <div className="p-3.5 rounded-xl border bg-muted/20 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-muted-foreground uppercase text-[10px] font-semibold block">Origen Despacho</span>
                    <span className="font-bold text-foreground">{getWarehouseName(selectedRoute.warehouseId)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground uppercase text-[10px] font-semibold block">Total Paradas</span>
                    <span className="font-bold text-foreground font-mono">{selectedRoute.stops} Clientes</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground uppercase text-[10px] font-semibold block">Artículos a Entregar</span>
                    <span className="font-bold text-foreground font-mono">{selectedRoute.totalItems} unidades</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground uppercase text-[10px] font-semibold block">Valor en Mercadería</span>
                    <span className="font-bold text-foreground font-mono">Q{(selectedRoute.totalValue || 0).toFixed(2)}</span>
                  </div>
                </div>

                {/* Lista de Paradas y Clientes */}
                <div className="space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                    Paradas del Camión ({selectedRoute.orders.length} pedidos a entregar)
                  </span>

                  {selectedRoute.orders.map((order, idx) => (
                    <div key={order.id || idx} className="p-3.5 rounded-xl border bg-card space-y-2.5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-black flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <div>
                            <h4 className="font-bold text-xs text-foreground">
                              {(order as any).customerName || ((order as any).customerId ? `Cliente #${(order as any).customerId}` : `Pedido ${order.id}`)}
                            </h4>
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3 text-primary shrink-0" />
                              {order.deliveryAddress?.street || 'Entrega en mostrador'}, {order.deliveryAddress?.city || 'Tacaná'}
                            </p>
                          </div>
                        </div>
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {order.id}
                        </Badge>
                      </div>

                      {/* Productos de la parada */}
                      <div className="rounded-lg border bg-muted/20 p-2 space-y-1">
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="text-muted-foreground border-b border-border/50">
                              <th className="text-left py-0.5">SKU</th>
                              <th className="text-left py-0.5">Descripción</th>
                              <th className="text-right py-0.5">Cantidad a Entregar</th>
                            </tr>
                          </thead>
                          <tbody>
                            {order.products.map((p, pIdx) => (
                              <tr key={pIdx}>
                                <td className="font-mono py-0.5">{p.sku}</td>
                                <td className="py-0.5">{p.name}</td>
                                <td className="text-right font-mono font-bold py-0.5 text-foreground">{p.qty} unids</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Botones de acción y cambio de estado */}
              <DialogFooter className="pt-3 border-t shrink-0 flex items-center justify-between sm:justify-between w-full">
                <Button variant="secondary" size="sm" onClick={() => setDetailModalOpen(false)}>
                  Cerrar
                </Button>

                <div className="flex items-center gap-2">
                  {selectedRoute.status === 'Programada' && (
                    <Button
                      size="sm"
                      className="gap-1.5 font-semibold bg-sky-600 hover:bg-sky-700 text-white"
                      onClick={() => handleUpdateStatus(selectedRoute, 'En Ruta')}
                    >
                      <Truck className="h-4 w-4" />
                      Iniciar Ruta (Salir a Reparto)
                    </Button>
                  )}

                  {selectedRoute.status === 'En Ruta' && (
                    <Button
                      size="sm"
                      className="gap-1.5 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => handleUpdateStatus(selectedRoute, 'Completada')}
                    >
                      <PackageCheck className="h-4 w-4" />
                      Liquidar y Confirmar Entrega en Destino
                    </Button>
                  )}

                  {selectedRoute.status === 'Completada' && (
                    <Badge variant="secondary" className="gap-1 text-emerald-600 bg-emerald-500/10 border-emerald-500/30">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ruta Liquidada e Inventario Descontado
                    </Badge>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Render invisible para generar el PDF con html2canvas */}
      <div className="absolute left-[-9999px] top-0">
        <div ref={printableRef}>
          {selectedRoute && (
            <PrintableDeliveryManifest route={selectedRoute} companyInfo={companyInfo} />
          )}
        </div>
      </div>
    </div>
  );
}
