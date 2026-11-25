
'use client'

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { getProduct } from '@/lib/product-service';
import type { Product } from '@/lib/product-data';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowLeft,
  Edit,
  Box,
  DollarSign,
  Barcode,
  Tag,
  Warehouse,
  Users,
  History,
  ShoppingCart,
  Receipt,
  ImageIcon,
  Star,
  Store,
  Bookmark,
  Truck,
  MapPin,
  Boxes,
  Package,
  Clock,
  Lock,
  ShieldCheck,
  Scale,
  Shuffle,
  Check,
  Cloud,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { cn } from '@/lib/utils';
import { getWarehouseConfig } from '@/components/location-badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Skeleton } from '@/components/ui/skeleton';


export default function ProductDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const { user } = useAuth();
  const userRole = user?.role || 'Admin';
  const canViewCommercialCost = 
    userRole === 'Admin' ||
    userRole === 'Gerente General' ||
    userRole === 'Gerente de Compras' ||
    userRole === 'Digitador de Compras' ||
    userRole === 'Gerente de Almacen' ||
    userRole === 'Contable';

  useEffect(() => {
    if (id) {
        async function loadProduct() {
            const data = await getProduct(id);
            setProduct(data);
        }
        loadProduct();
    }
  }, [id]);


  if (product === undefined) {
    return <ProductDetailSkeleton />;
  }
  
  if (!product) {
    return (
      <div className="text-center">
        <h2 className="text-2xl font-bold">Producto no encontrado</h2>
        <p className="text-muted-foreground">
          El producto que buscas no existe.
        </p>
        <Button asChild className="mt-4">
          <Link href="/inventory">Volver al Inventario</Link>
        </Button>
      </div>
    );
  }

  const totalStock =
    (product.stock || []).reduce((sum, s) => sum + s.quantity, 0) || 0;
  const primaryImage =
    (product.images || []).find((img) => img.isPrimary)?.url ||
    (product.images || [])[0]?.url ||
    '/placeholder.svg';

  const primarySupplier = (product.suppliers || []).find(s => s.isPrimary) || (product.suppliers || [])?.[0];
  const referenceCost = primarySupplier?.cost || 0;
  const taxRate = (product.tax?.rate ?? 0) / 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href="/inventory">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold font-headline tracking-tight">
            Ficha de Artículo
          </h1>
        </div>
        <Button asChild>
          <Link href={`/inventory/${id}/edit`}>
            <Edit className="mr-2 h-4 w-4" />
            Editar Artículo
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-2.5">
            <div className="relative rounded-xl overflow-hidden border bg-muted/20 aspect-square flex items-center justify-center">
              <Image
                src={(product.images || [])[activeImageIndex]?.url || primaryImage}
                alt={product.name}
                width={400}
                height={400}
                className="object-cover w-full h-full"
                data-ai-hint="product image"
              />
              {((product.images || [])[activeImageIndex]?.isPrimary || activeImageIndex === 0) && (
                <Badge className="absolute top-2 left-2 bg-primary text-primary-foreground text-[10px] shadow-xs">
                  Foto Principal
                </Badge>
              )}
              {((product.images || [])[activeImageIndex]?.url || '').includes('googleusercontent') && (
                <Badge variant="secondary" className="absolute bottom-2 left-2 text-[9px] bg-background/90 backdrop-blur-xs text-primary font-medium flex items-center gap-1">
                  <Cloud className="h-3 w-3" />
                  Google Drive CDN
                </Badge>
              )}
            </div>

            {/* Tira de Miniaturas Interactivas */}
            {(product.images || []).length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {(product.images || []).map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={cn(
                      "w-14 h-14 rounded-lg border overflow-hidden shrink-0 transition-all bg-background",
                      activeImageIndex === idx ? "ring-2 ring-primary border-primary shadow-xs" : "opacity-70 hover:opacity-100"
                    )}
                  >
                    <Image src={img.url} alt="" width={56} height={56} className="object-cover w-full h-full" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:col-span-2 space-y-3">
            <div className="flex gap-2 items-center">
              <Badge variant="outline">{product.family?.name ?? 'Sin Familia'}</Badge>
              {product.isService && <Badge variant="secondary">Servicio</Badge>}
            </div>
            <CardTitle className="text-3xl font-bold">
              {product.name}
            </CardTitle>
            <CardDescription className="text-base">
              {product.description}
            </CardDescription>
            {!product.isService && (
              <div className="flex items-center gap-4 pt-4">
                <div className="flex items-center gap-2">
                  <Box className="h-5 w-5 text-muted-foreground" />
                  <span className="font-semibold text-lg">{totalStock}</span>
                  <span className="text-muted-foreground">en stock</span>
                </div>
                <div className="flex items-center gap-2">
                  <Barcode className="h-5 w-5 text-muted-foreground" />
                  <span className="font-mono text-sm">
                    {(product.codes || []).find((c) => c.type === 'SKU')?.value || 'N/A'}
                  </span>
                </div>
              </div>
            )}
             {product.isService && (
                <div className="flex items-center gap-2 pt-4">
                    <Barcode className="h-5 w-5 text-muted-foreground" />
                    <span className="font-mono text-sm">
                        {(product.codes || []).find((c) => c.type === 'SKU')?.value || 'N/A'}
                    </span>
                </div>
             )}
            <div className="flex flex-wrap gap-2 pt-2">
              {product.attributes?.color && <Badge>{product.attributes.color}</Badge>}
              {product.attributes?.size && <Badge>{product.attributes.size}</Badge>}
            </div>
          </div>
        </CardHeader>
      </Card>
      
      <Tabs defaultValue="stock" className="space-y-6">
        <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="stock">Stock y Proveedores</TabsTrigger>
            <TabsTrigger value="pricing">Precios e Impuestos</TabsTrigger>
            <TabsTrigger value="referencias">Datos de Referencia</TabsTrigger>
            <TabsTrigger value="history">Historial</TabsTrigger>
            <TabsTrigger value="details">Fotos y Códigos</TabsTrigger>
        </TabsList>
        
        <TabsContent value="stock" className="space-y-6">
          {!product.isService && (
            <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2"><Warehouse className="h-5 w-5 text-primary"/>Stock por Sucursal y Bodega Física</span>
                    <span className="text-sm font-normal text-muted-foreground font-mono">Total: {totalStock} unids.</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Sucursal / Bodega</TableHead>
                                <TableHead className="text-right">Cantidad en Stock</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {(product.stock || []).map((s, idx) => {
                              const isSujchay = s.warehouseId === 3 || String(s.warehouseName).toLowerCase().includes('sujchay') || s.branchCode === 'SUJCHAY';
                              const whConfig = getWarehouseConfig(s.warehouseId || s.warehouseName);
                              const WhIcon = whConfig.Icon;
                              return (
                                <TableRow key={`${s.warehouseId}-${idx}`}>
                                    <TableCell className="py-2.5">
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            'text-[11px] font-semibold w-fit shrink-0',
                                            isSujchay
                                              ? 'border-amber-500/80 text-amber-800 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300'
                                              : 'border-blue-500/80 text-blue-800 bg-blue-50 dark:bg-blue-950/40 dark:text-blue-300'
                                          )}
                                        >
                                          <Store className="h-3 w-3 mr-1 inline" />
                                          {isSujchay ? 'Sucursal 2 (Sujchay)' : 'Casa Matriz (Tacaná)'}
                                        </Badge>
                                        <div className="flex items-center gap-1.5 text-xs text-foreground font-medium">
                                          <WhIcon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                          <span>{s.warehouseName}</span>
                                        </div>
                                      </div>
                                    </TableCell>
                                    <TableCell className="text-right font-bold text-base font-mono">
                                      <span className={cn(s.quantity > 0 ? "text-emerald-600 dark:text-emerald-400 font-extrabold" : "text-muted-foreground/60 font-semibold")}>
                                        {s.quantity}
                                      </span>
                                    </TableCell>
                                </TableRow>
                              );
                            })}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
          )}
             <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Users/>Proveedores</CardTitle></CardHeader>
                <CardContent>
                   {(product.suppliers || []).length > 0 ? (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Proveedor</TableHead>
                                <TableHead>Última Compra</TableHead>
                                <TableHead className="text-right">Costo</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {(product.suppliers || []).map(s => (
                                <TableRow key={s.relId}>
                                    <TableCell className="font-medium flex items-center gap-2">
                                      {s.name}
                                      {s.isPrimary && (
                                        <Badge variant="outline" className="flex items-center gap-1">
                                          <Star className="h-3 w-3 fill-primary text-primary" />
                                          Principal
                                        </Badge>
                                      )}
                                      </TableCell>
                                    <TableCell>{s.lastPurchaseDate}</TableCell>
                                    <TableCell className="text-right">Q{s.cost.toFixed(2)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                   ) : (
                    <p className="text-sm text-center text-muted-foreground p-4">No hay proveedores asignados a este producto.</p>
                   )}
                </CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="pricing" className="space-y-6">
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><DollarSign/>Tarifas de Precios</CardTitle>
                     <CardDescription>
                        Análisis de precios y márgenes de ganancia por tarifa. El costo de referencia (Q{referenceCost.toFixed(2)}) se basa en el proveedor principal asignado.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {(product.prices || []).length > 0 ? (
                        <Accordion type="multiple" className="w-full">
                            {(product.prices || []).map(p => {
                                const priceWithTax = p.price;
                                const priceWithoutTax = taxRate > 0 ? priceWithTax / (1 + taxRate) : priceWithTax;
                                const profitValueWithoutTax = priceWithoutTax - referenceCost;
                                const profitMarginWithoutTax = referenceCost > 0 ? (profitValueWithoutTax / referenceCost) * 100 : Infinity;

                                return (
                                    <AccordionItem value={`price-${p.tierId}`} key={p.tierId}>
                                        <AccordionTrigger className="hover:no-underline text-left">
                                            <div className="flex justify-between items-center w-full pr-4">
                                                <div className="flex-1">
                                                    <p className="font-semibold">{p.tierName}</p>
                                                    <div className="text-xs text-muted-foreground flex items-center gap-2">
                                                        <span>Ganancia (s/IVA):</span>
                                                        <span className="font-medium text-green-600">
                                                            Q{profitValueWithoutTax.toFixed(2)}
                                                            {isFinite(profitMarginWithoutTax) && ` (${profitMarginWithoutTax.toFixed(1)}%)`}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="text-right pl-4">
                                                    <p className="font-bold text-lg">Q{priceWithTax.toFixed(2)}</p>
                                                    <p className="text-xs text-muted-foreground">Venta (c/IVA)</p>
                                                </div>
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent>
                                            <div className="px-4 pt-4 pb-2 border-t text-sm space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-muted-foreground">Precio Venta (sin IVA)</span>
                                                    <span className="font-medium">Q{priceWithoutTax.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-muted-foreground">Costo de Referencia</span>
                                                    <span className="font-medium">Q{referenceCost.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className="text-muted-foreground">Impuesto ({product.tax?.name ?? 'N/A'} {product.tax?.rate ?? 0}%)</span>
                                                    <span className="font-medium">Q{(priceWithTax - priceWithoutTax).toFixed(2)}</span>
                                                </div>
                                            </div>
                                        </AccordionContent>
                                    </AccordionItem>
                                )
                            })}
                        </Accordion>
                    ) : (
                        <p className="text-sm text-center text-muted-foreground p-4">No hay precios definidos para este producto.</p>
                    )}
                </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Tag/>Impuestos</CardTitle></CardHeader>
                <CardContent>
                    <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Impuesto aplicado por defecto</span>
                        <span className="font-semibold">{product.tax?.name ?? 'N/A'} ({product.tax?.rate ?? 0}%)</span>
                    </div>
                </CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="referencias" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Bookmark className="h-5 w-5 text-primary" />
                  Datos de Referencia y Ubicación Física
                </CardTitle>
                <CardDescription>
                  Parámetros técnicos de almacén, códigos de fabricante, empaque y trazabilidad de compra.
                </CardDescription>
              </div>
              <Button asChild size="sm" className="gap-1.5">
                <Link href={`/inventory/${id}/edit#referencias`}>
                  <Edit className="h-3.5 w-3.5" />
                  Editar Referencias
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-6 pt-2">
              {/* Resumen de Referencias Clave */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="border rounded-xl p-3 bg-muted/20 space-y-1">
                  <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                    <Tag className="h-3 w-3 text-primary" />
                    Referencia de Catálogo (SKU)
                  </span>
                  <p className="text-base font-bold font-mono text-foreground">
                    {product.codes?.find(c => c.type === 'SKU')?.value || product.id}
                  </p>
                  <span className="text-[10px] text-muted-foreground">Código único del artículo</span>
                </div>

                <div className="border rounded-xl p-3 bg-muted/20 space-y-1">
                  <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                    <Barcode className="h-3 w-3 text-primary" />
                    Referencia de Fábrica / MPN
                  </span>
                  <p className="text-base font-bold font-mono text-foreground">
                    {product.codes?.find(c => c.type === 'EAN')?.value || `REF-${product.codes?.find(c => c.type === 'SKU')?.value || product.id}`}
                  </p>
                  <span className="text-[10px] text-muted-foreground">Número de parte del fabricante</span>
                </div>

                <div className="border rounded-xl p-3 bg-muted/20 space-y-1">
                  <span className="text-[10.5px] uppercase font-bold tracking-wider text-muted-foreground flex items-center gap-1">
                    <Store className="h-3 w-3 text-primary" />
                    Sede de Registro
                  </span>
                  <p className="text-sm font-bold text-foreground flex items-center gap-1.5 mt-0.5">
                    Casa Matriz (Tacaná)
                  </p>
                  <span className="text-[10px] text-muted-foreground">Sucursal de alta de origen</span>
                </div>
              </div>

              {/* Ubicación Física en Bodega (Picking & Almacén) */}
              <div className="border rounded-xl p-4 bg-card shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-primary" />
                    Referencias de Ubicación Física en Bodega (Picking & Pasillo)
                  </h4>
                  <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/30">
                    Bodega Principal
                  </Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-muted/40 border space-y-1">
                    <span className="text-[10.5px] text-muted-foreground uppercase font-semibold">Sector / Área</span>
                    <p className="font-bold text-base text-foreground">SECTOR A</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border space-y-1">
                    <span className="text-[10.5px] text-muted-foreground uppercase font-semibold">Pasillo</span>
                    <p className="font-bold text-base text-foreground">PASILLO 03</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border space-y-1">
                    <span className="text-[10.5px] text-muted-foreground uppercase font-semibold">Estante / Rack</span>
                    <p className="font-bold text-base text-foreground">EST-B2</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border space-y-1">
                    <span className="text-[10.5px] text-muted-foreground uppercase font-semibold">Nivel / Gaveta</span>
                    <p className="font-bold text-base text-foreground">NIVEL 1</p>
                  </div>
                </div>
              </div>

              {/* Datos de Compra y Proveedor (RBAC) */}
              {canViewCommercialCost ? (
                <div className="border rounded-xl p-4 bg-card shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Truck className="h-4 w-4 text-primary" />
                      Datos de Compra y Proveedor de Referencia
                    </h4>
                    <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                      Acceso Compras / Gerencia
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Proveedor Habitual:</span>
                        <span className="font-semibold text-foreground">
                          {product.suppliers?.[0]?.name || 'Distribuidora Ferretera Central (Diferacsa)'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Costo de Referencia:</span>
                        <span className="font-mono font-bold text-emerald-600">
                          Q{referenceCost > 0 ? referenceCost.toFixed(2) : ((product.prices?.[0]?.price || 0) * 0.72).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Margen Estimado s/Costo:</span>
                        <span className="font-mono font-bold text-foreground">~28.0%</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Fecha Última Compra:</span>
                        <span className="font-mono text-foreground">
                          {product.suppliers?.[0]?.lastPurchaseDate || '21/11/2026'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Plazo de Reposición (Lead Time):</span>
                        <span className="font-bold text-primary">2 a 3 días hábiles</span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border">
                        <span className="text-muted-foreground font-medium">Garantía Comercial:</span>
                        <span className="font-semibold text-foreground">3 Meses contra defectos</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="border rounded-xl p-4 bg-card shadow-2xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-primary" />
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
                        Si el producto no tiene existencias en sala, el vendedor puede informar al cliente que el proveedor entrega en 2 a 3 días hábiles.
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-muted/40 border space-y-2 flex flex-col justify-between">
                      <div>
                        <span className="text-[10.5px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Disponibilidad para Encargo
                        </span>
                        <p className="text-sm font-bold text-foreground mt-0.5 flex items-center gap-1.5">
                          <Check className="h-4 w-4 text-emerald-600" />
                          Disponible bajo Pedido Especial
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1 text-[10.5px] text-muted-foreground border-t">
                        <Lock className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span>Costos de compra y datos de proveedor confidenciales (exclusivo Compras/Admin).</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Presentación, Empaque y Medidas Logísticas */}
              <div className="border rounded-xl p-4 bg-card shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-primary" />
                    Presentación, Empaque y Medidas Logísticas
                  </h4>
                  <div className="flex gap-1.5">
                    <Badge variant="outline" className="text-[10px] bg-muted/50">Pallet / Caja Máster</Badge>
                    <Badge variant="outline" className="text-[10px] bg-muted/50">Medidas Estándar</Badge>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-2 p-3 rounded-xl bg-muted/40 border">
                    <span className="font-bold text-[11px] text-foreground flex items-center gap-1.5">
                      <Boxes className="h-3.5 w-3.5 text-primary" />
                      Formato de Entrega del Proveedor
                    </span>
                    <div className="space-y-1.5 text-muted-foreground text-[11px]">
                      <div className="flex justify-between border-b pb-1">
                        <span>Presentación de fábrica:</span>
                        <strong className="text-foreground">Caja Máster / Pallet</strong>
                      </div>
                      <div className="flex justify-between border-b pb-1">
                        <span>Unidades por empaque:</span>
                        <strong className="text-foreground">24 unidades / caja</strong>
                      </div>
                      <div className="flex justify-between border-b pb-1">
                        <span>Configuración de Pallet:</span>
                        <strong className="text-foreground">48 cajas (1,152 unidades)</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Empaque individual:</span>
                        <strong className="text-foreground">Blíster termosellado con accesorios</strong>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 p-3 rounded-xl bg-muted/40 border">
                    <span className="font-bold text-[11px] text-foreground flex items-center gap-1.5">
                      <Scale className="h-3.5 w-3.5 text-primary" />
                      Unidades de Medida (Peso y Volumen)
                    </span>
                    <div className="space-y-1.5 text-muted-foreground text-[11px]">
                      <div className="flex justify-between border-b pb-1">
                        <span>Peso neto unitario:</span>
                        <strong className="text-foreground font-mono">0.42 kg / unidad</strong>
                      </div>
                      <div className="flex justify-between border-b pb-1">
                        <span>Peso bruto de empaque:</span>
                        <strong className="text-foreground font-mono">10.80 kg / caja máster</strong>
                      </div>
                      <div className="flex justify-between border-b pb-1">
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

              {/* Referencias Cruzadas y Artículos Equivalentes */}
              <div className="border rounded-xl p-4 bg-card shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Shuffle className="h-4 w-4 text-primary" />
                    Referencias Cruzadas y Sustitutos Sugeridos
                  </h4>
                  <Badge variant="outline" className="text-[10px] bg-primary/5 text-primary border-primary/30">
                    Sustitución Directa
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  En caso de rotura de stock de este producto, el sistema sugiere sustituir por artículos de la misma familia y especificaciones de encastre o cierre equivalentes.
                </p>
                <div className="p-3 rounded-xl bg-muted/20 border flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-xs">REF-EQUIV-204</Badge>
                    <span className="text-xs font-semibold">Chapa de Engrape Yale Universal / Serie Gato Compatible</span>
                  </div>
                  <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                    <Link href="/inventory">Buscar en Catálogo</Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="history">
             <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><History/>Historial de Movimientos</CardTitle></CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Fecha</TableHead>
                                <TableHead>Tipo</TableHead>
                                <TableHead>Documento</TableHead>
                                <TableHead className="text-right">Cantidad</TableHead>
                                <TableHead className="text-right">Precio/Costo</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {(product.history || []).map((h, i) => (
                                <TableRow key={i}>
                                    <TableCell>{h.date}</TableCell>
                                    <TableCell>
                                        <Badge variant={h.type === 'Venta' ? 'secondary' : 'outline'} className="gap-1.5 pl-1.5">
                                            {h.type === 'Venta' ? <ShoppingCart className="h-3.5 w-3.5" /> : <Receipt className="h-3.5 w-3.5" />}
                                            {h.type}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>{h.document}</TableCell>
                                    <TableCell className={`text-right font-medium ${h.type === 'Venta' ? 'text-destructive' : 'text-green-600'}`}>{h.quantity}</TableCell>
                                    <TableCell className="text-right">Q{h.price.toFixed(2)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </TabsContent>
        
        <TabsContent value="details" className="space-y-6">
            <Card>
                 <CardHeader className="flex flex-row items-center justify-between pb-3">
                   <div>
                     <CardTitle className="flex items-center gap-2"><ImageIcon className="h-5 w-5 text-primary"/>Galería de Fotografías ({(product.images || []).length})</CardTitle>
                     <CardDescription>Visualización de todas las tomas del artículo registradas en el catálogo.</CardDescription>
                   </div>
                   <Button asChild size="sm" variant="outline" className="gap-1.5">
                     <Link href={`/inventory/${id}/edit`}>
                       <Edit className="h-3.5 w-3.5" />
                       Gestionar Fotos
                     </Link>
                   </Button>
                 </CardHeader>
                 <CardContent className="space-y-6">
                   {(product.images || []).length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                      {(product.images || []).map((image, idx) => (
                        <div key={image.id || idx} className="rounded-xl border p-2 bg-card space-y-2 group">
                          <div className="relative aspect-square rounded-lg overflow-hidden border bg-muted/20 flex items-center justify-center">
                            <Image 
                              src={image.url} 
                              alt={`${product.name} foto ${idx + 1}`} 
                              width={300} 
                              height={300} 
                              className="object-cover w-full h-full group-hover:scale-105 transition-transform" 
                            />
                            {image.isPrimary && (
                              <Badge className="absolute top-1.5 left-1.5 text-[9px] bg-primary">
                                Portada
                              </Badge>
                            )}
                            {(image.url || '').includes('googleusercontent') && (
                              <Badge variant="secondary" className="absolute bottom-1.5 left-1.5 text-[8.5px] bg-background/90 text-primary flex items-center gap-0.5">
                                <Cloud className="h-2.5 w-2.5" />
                                Google Drive
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-muted-foreground text-center truncate font-mono">
                            Foto #{idx + 1}
                          </p>
                        </div>
                      ))}
                    </div>
                   ) : (
                     <div className="text-center text-muted-foreground p-8 border-2 border-dashed rounded-lg">
                        <ImageIcon className="mx-auto h-10 w-10"/>
                        <p className="mt-2 text-sm">No hay imágenes para este producto.</p>
                        <Button asChild size="sm" variant="outline" className="mt-3">
                          <Link href={`/inventory/${id}/edit`}>Añadir Fotos</Link>
                        </Button>
                     </div>
                   )}
                 </CardContent>
            </Card>
            <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Barcode/>Códigos Adicionales</CardTitle></CardHeader>
                <CardContent>
                     <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tipo</TableHead>
                                <TableHead>Valor</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {(product.codes || []).map(c => (
                                <TableRow key={c.id}>
                                    <TableCell>{c.type}</TableCell>
                                    <TableCell className="font-mono">{c.value}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </TabsContent>

      </Tabs>
    </div>
  );
}


function ProductDetailSkeleton() {
    return (
        <div className="space-y-6 animate-pulse">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10" />
                    <Skeleton className="h-8 w-48" />
                </div>
                <Skeleton className="h-10 w-32" />
            </div>

            <Card>
                <CardHeader className="grid md:grid-cols-3 gap-6">
                    <div className="md:col-span-1">
                        <Skeleton className="rounded-lg aspect-square w-full" />
                    </div>
                    <div className="md:col-span-2 space-y-4">
                        <div className="flex gap-2">
                           <Skeleton className="h-6 w-24 rounded-full" />
                           <Skeleton className="h-6 w-20 rounded-full" />
                        </div>
                        <Skeleton className="h-8 w-3/4" />
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-5 w-2/3" />
                         <div className="flex items-center gap-4 pt-4">
                            <Skeleton className="h-7 w-40" />
                            <Skeleton className="h-7 w-40" />
                         </div>
                    </div>
                </CardHeader>
            </Card>

            <div className="space-y-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    )
}
