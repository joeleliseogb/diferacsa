
'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import {
  getProduct,
  saveProduct,
} from '@/lib/product-service';
import type { Product, ProductSupplier, ProductImage } from '@/lib/product-data';
import {
  getWarehouses,
  getPriceTiers,
  getProductFamilies,
  getTaxes,
} from '@/lib/settings-service';
import { getSuppliers } from '@/lib/supplier-service';
import type { Supplier } from '@/lib/supplier-data';

import type {
  Warehouse as WarehouseType,
  PriceTier,
  ProductFamily,
  Tax,
} from '@/lib/settings-service';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import {
  ArrowLeft,
  Save,
  Trash2,
  PlusCircle,
  Image as ImageIcon,
  DollarSign,
  Barcode,
  Users,
  Star,
  Bookmark,
  MapPin,
  Truck,
  ShieldCheck,
  Hash,
  Warehouse,
  Tag,
  Store,
  UploadCloud,
  Cloud,
  Link as LinkIcon,
  Check,
  Loader2,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/context/auth-context';
import { formatGoogleDriveDirectUrl, getGoogleDriveConfig } from '@/lib/google-drive-service';

export default function ProductEditPage() {
  const router = useRouter();
  const routeParams = useParams();
  const id = routeParams.id as string;

  const [product, setProduct] = useState<Partial<Product> | null>(null);
  const { user } = useAuth();
  const canEdit = !user || user.role === 'Admin' || user.role === 'Gerente de Almacen' || user.role === 'Gerente General';

  const [referenceData, setReferenceData] = useState({
    manufacturerRef: '',
    sector: 'SECTOR A',
    aisle: 'PASILLO 03',
    rack: 'EST-B2',
    shelf: 'NIVEL 1',
    packaging: 'Caja con 24 unidades',
    packUnits: '24',
    serialMode: 'lote',
    warrantyMonths: '3',
    crossReferences: 'Compatible con líneas estándar de herrajes de 2" de marcas equivalentes.',
  });

  const handleReferenceChange = (field: string, value: string) => {
    setReferenceData(prev => ({ ...prev, [field]: value }));
  };

  // Settings Data
  const [warehouses, setWarehouses] = useState<WarehouseType[]>([]);
  const [priceTiers, setPriceTiers] = useState<PriceTier[]>([]);
  const [families, setFamilies] = useState<ProductFamily[]>([]);
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [availableSuppliers, setAvailableSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const nextId = useRef(Date.now());

  useEffect(() => {
    async function fetchData() {
        setWarehouses(await getWarehouses());
        setPriceTiers(await getPriceTiers());
        setFamilies(await getProductFamilies());
        setTaxes(await getTaxes());
        setAvailableSuppliers(await getSuppliers());
        
        if (id) {
          const existingProduct = await getProduct(id);
          if (existingProduct) {
            setProduct(existingProduct);
            const ean = existingProduct.codes?.find(c => c.type === 'EAN')?.value || '';
            const sku = existingProduct.codes?.find(c => c.type === 'SKU')?.value || '';
            setReferenceData(prev => ({
              ...prev,
              manufacturerRef: ean || `REF-${sku || existingProduct.id}`,
            }));
          }
        }
        setLoading(false);
    }
    fetchData();
  }, [id]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    if (!product) return;
    const { name, value } = e.target;
    setProduct((prev) => (prev ? { ...prev, [name]: value } : null));
  };
  
  const handleAttributeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!product?.attributes) return;
    const { name, value } = e.target;
    setProduct(prev => prev ? {
        ...prev,
        attributes: {
            ...prev.attributes!,
            [name]: value
        }
    } : null)
  }

  const handleSelectChange = (
    name: 'family' | 'tax',
    value: string
  ) => {
    if (!product) return;
    let selectedObject;
    if (name === 'family') {
        selectedObject = families.find(f => f.id.toString() === value);
    } else {
        selectedObject = taxes.find(t => t.id.toString() === value);
    }

    if(selectedObject){
        setProduct(prev => prev ? { ...prev, [name]: selectedObject } : null);
    }
  };

  const handleServiceToggle = (checked: boolean) => {
    if (!product) return;
    setProduct(prev => prev ? { ...prev, isService: checked } : null);
  }

  const handleCodeChange = (
    index: number,
    field: 'type' | 'value',
    value: string
  ) => {
    if (!product?.codes) return;
    const newCodes = [...product.codes];
    (newCodes[index] as any)[field] = value;
    setProduct((prev) => (prev ? { ...prev, codes: newCodes } : null));
  };

  const addCode = () => {
    if (!product) return;
    setProduct((prev) =>
      prev
        ? {
            ...prev,
            codes: [
              ...(prev.codes || []),
              { id: Date.now() + Math.random(), type: 'EAN', value: '' },
            ],
          }
        : null
    );
  };

  const removeCode = (id: number) => {
    if (!product?.codes) return;
    setProduct((prev) =>
      prev ? { ...prev, codes: (prev.codes || []).filter((c) => c.id !== id) } : null
    );
  };

  const handlePriceChange = (tierId: number, newPrice: string) => {
    if (!product) return;
    const currentPrices = product.prices || [];
    const newPrices = currentPrices.map(p => 
        p.tierId === tierId ? { ...p, price: parseFloat(newPrice) || 0 } : p
    );
    
    const existingTier = priceTiers.find(t => t.id === tierId);
    if (existingTier && !newPrices.some(p => p.tierId === tierId)) {
        newPrices.push({ tierId, tierName: existingTier.name, price: parseFloat(newPrice) || 0 });
    }
    
    setProduct(prev => prev ? { ...prev, prices: newPrices } : null);
  };

  const handleStockChange = (warehouseId: number, newQuantity: string) => {
      if(!product) return;

      let updatedStock = [...(product.stock || [])];
      const stockIndex = updatedStock.findIndex(s => s.warehouseId === warehouseId);
      const quantity = parseInt(newQuantity, 10) || 0;

      if(stockIndex > -1){
          updatedStock[stockIndex].quantity = quantity;
      } else {
          const warehouse = warehouses.find(w => w.id === warehouseId);
          if(warehouse){
              updatedStock.push({ warehouseId, warehouseName: warehouse.name, quantity});
          }
      }
      setProduct(prev => prev ? {...prev, stock: updatedStock} : null);
  }

  const handleSupplierChange = (
    relId: number,
    field: 'id' | 'cost',
    value: string
  ) => {
    if (!product) return;
    const newSuppliers = [...(product.suppliers || [])];
    const index = newSuppliers.findIndex(s => s.relId === relId);
    if (index === -1) return;

    if (field === 'id') {
      const selectedSupplier = availableSuppliers.find(s => s.id === value);
      if (selectedSupplier) {
        newSuppliers[index] = { 
            ...newSuppliers[index], 
            id: selectedSupplier.id, 
            name: selectedSupplier.name 
        };
      }
    } else if (field === 'cost') {
      newSuppliers[index] = { ...newSuppliers[index], cost: parseFloat(value) || 0 };
    }
    
    setProduct((prev) => (prev ? { ...prev, suppliers: newSuppliers } : null));
  };

  const addSupplier = () => {
    if (!product) return;
    const newSupplier: ProductSupplier = {
      relId: Date.now() + Math.random(),
      id: '',
      name: '',
      cost: 0,
      lastPurchaseDate: 'N/A',
      isPrimary: !product.suppliers || product.suppliers.length === 0,
    };
    setProduct((prev) =>
      prev
        ? {
            ...prev,
            suppliers: [...(prev.suppliers || []), newSupplier],
          }
        : null
    );
  };

  const removeSupplier = (relId: number) => {
    if (!product?.suppliers) return;
    const wasPrimary = (product.suppliers || []).find(s => s.relId === relId)?.isPrimary;
    let updatedSuppliers = (product.suppliers || []).filter((s) => s.relId !== relId);

    // If the removed supplier was primary and there are others left, make the new first one primary.
    if(wasPrimary && updatedSuppliers.length > 0) {
      updatedSuppliers[0].isPrimary = true;
    }
    
    setProduct((prev) =>
      prev ? { ...prev, suppliers: updatedSuppliers } : null
    );
  };
  
  const setPrimarySupplier = (relId: number) => {
    if (!product?.suppliers) return;
    const newSuppliers = (product.suppliers || []).map(s => ({
      ...s,
      isPrimary: s.relId === relId
    }));
    setProduct(prev => prev ? { ...prev, suppliers: newSuppliers } : null);
  }

  // Gestor de Múltiples Imágenes y Google Drive
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gdriveConfig = getGoogleDriveConfig();

  const handleAddImageUrl = (urlToAdd?: string) => {
    const rawUrl = (urlToAdd || imageUrlInput).trim();
    if (!rawUrl || !product) return;

    const formatted = formatGoogleDriveDirectUrl(rawUrl);
    const newImage: ProductImage = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      url: formatted.directUrl,
      isPrimary: !product.images || product.images.length === 0,
    };

    setProduct(prev => prev ? {
      ...prev,
      images: [...(prev.images || []), newImage],
    } : null);

    setImageUrlInput('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !product) return;

    setIsUploadingImage(true);
    const newImages: ProductImage[] = [];
    const currentImages = [...(product.images || [])];
    const totalFiles = files.length;
    let processed = 0;

    Array.from(files).forEach((file, index) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Url = event.target?.result as string;
        if (base64Url) {
          newImages.push({
            id: Date.now() + index,
            url: base64Url,
            isPrimary: currentImages.length === 0 && index === 0,
          });
        }
        processed++;
        if (processed === totalFiles) {
          setProduct(prev => prev ? {
            ...prev,
            images: [...(prev.images || []), ...newImages],
          } : null);
          setIsUploadingImage(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      };
      reader.onerror = () => {
        processed++;
        if (processed === totalFiles) setIsUploadingImage(false);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (imageId: number) => {
    if (!product?.images) return;
    const wasPrimary = product.images.find(img => img.id === imageId)?.isPrimary;
    const updatedImages = product.images.filter(img => img.id !== imageId);
    if (wasPrimary && updatedImages.length > 0) {
      updatedImages[0].isPrimary = true;
    }
    setProduct(prev => prev ? { ...prev, images: updatedImages } : null);
  };

  const setPrimaryImage = (imageId: number) => {
    if (!product?.images) return;
    const updatedImages = product.images.map(img => ({
      ...img,
      isPrimary: img.id === imageId,
    }));
    setProduct(prev => prev ? { ...prev, images: updatedImages } : null);
  };

  const handleSaveChanges = async () => {
    if (!product || !id) return;

    // Actualizar códigos si se editó la referencia de fábrica
    const updatedCodes = [...(product.codes || [])];
    if (referenceData.manufacturerRef) {
      const eanIdx = updatedCodes.findIndex(c => c.type === 'EAN');
      if (eanIdx >= 0) {
        updatedCodes[eanIdx].value = referenceData.manufacturerRef;
      } else {
        updatedCodes.push({ id: Date.now(), type: 'EAN', value: referenceData.manufacturerRef });
      }
    }

    const productToSave: Product = {
      id: id,
      name: product.name || '',
      description: product.description || '',
      isService: product.isService || false,
      codes: updatedCodes,
      attributes: product.attributes || { color: '', size: '' },
      images: product.images || [],
      stock: product.isService ? [] : (product.stock || []),
      prices: product.prices || [],
      tax: product.tax || taxes[0],
      family: product.family || families[0],
      suppliers: product.suppliers || [],
      history: product.history || [],
    };

    await saveProduct(productToSave);
    router.push(`/inventory/${productToSave.id}`);
  };

  if (!canEdit) {
    return (
      <div className="p-12 text-center space-y-4 max-w-md mx-auto">
        <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-foreground">Acceso Restringido</h2>
        <p className="text-muted-foreground text-sm">
          Tu rol actual ({user?.role || 'Usuario'}) no cuenta con el permiso <code>editar-productos</code> para modificar datos de referencia o inventario.
        </p>
        <Button asChild variant="outline">
          <Link href={`/inventory/${id}`}>Volver a la Ficha del Producto</Link>
        </Button>
      </div>
    );
  }

  if (loading || !product) {
    return <ProductEditSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href={`/inventory/${id}`}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold font-headline tracking-tight">
            Editar Producto
          </h1>
        </div>
        <Button onClick={handleSaveChanges}>
          <Save className="mr-2 h-4 w-4" />
          Guardar Cambios
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Columna Izquierda */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Información Básica</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nombre del Producto</Label>
                <Input
                  id="name"
                  name="name"
                  value={product.name || ''}
                  onChange={handleInputChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Descripción</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={product.description || ''}
                  onChange={handleInputChange}
                />
              </div>
               <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="family">Familia</Label>
                    <Select value={product.family?.id.toString()} onValueChange={(value) => handleSelectChange('family', value)}>
                        <SelectTrigger><SelectValue placeholder="Seleccionar familia..." /></SelectTrigger>
                        <SelectContent>
                            {families.map(f => <SelectItem key={f.id} value={f.id.toString()}>{f.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="tax">Impuesto Aplicable</Label>
                    <Select value={product.tax?.id.toString()} onValueChange={(value) => handleSelectChange('tax', value)}>
                        <SelectTrigger><SelectValue placeholder="Seleccionar impuesto..." /></SelectTrigger>
                        <SelectContent>
                            {taxes.map(t => <SelectItem key={t.id} value={t.id.toString()}>{t.name} ({t.rate}%)</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
               </div>
               <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="color">Color</Label>
                    <Input id="color" name="color" value={product.attributes?.color || ''} onChange={handleAttributeChange} />
                </div>
                 <div className="space-y-2">
                    <Label htmlFor="size">Talla / Medida</Label>
                    <Input id="size" name="size" value={product.attributes?.size || ''} onChange={handleAttributeChange} />
                </div>
               </div>
               <div className="flex items-center space-x-2 pt-4 border-t mt-4">
                <Switch
                  id="isService"
                  checked={product.isService || false}
                  onCheckedChange={handleServiceToggle}
                />
                <Label htmlFor="isService" className="cursor-pointer">Es un servicio (no gestiona stock)</Label>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Barcode />Códigos</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(product.codes || []).map((code, index) => (
                <div key={code.id} className="flex items-end gap-2 p-3 border rounded-lg">
                  <div className="grid grid-cols-3 gap-2 flex-1">
                    <div className='col-span-1'>
                        <Label>Tipo</Label>
                        <Select value={code.type} onValueChange={(value) => handleCodeChange(index, 'type', value)}>
                            <SelectTrigger><SelectValue/></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="SKU">SKU</SelectItem>
                                <SelectItem value="EAN">EAN</SelectItem>
                                <SelectItem value="UPC">UPC</SelectItem>
                                <SelectItem value="Otro">Otro</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <div className='col-span-2'>
                        <Label>Valor</Label>
                        <Input value={code.value} onChange={(e) => handleCodeChange(index, 'value', e.target.value)} />
                    </div>
                  </div>
                  <Button variant="destructive" size="icon" onClick={() => removeCode(code.id)}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ))}
              <div className="flex justify-center pt-2">
                  <Button variant="outline" onClick={addCode}><PlusCircle className="mr-2 h-4 w-4" />Añadir Código</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Users />Proveedores</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(product.suppliers || []).map((supplier, index) => (
                <div key={supplier.relId} className="p-3 border rounded-lg space-y-2 relative">
                  {supplier.isPrimary && (
                      <span className="absolute top-2 right-2 text-xs flex items-center font-semibold text-primary">
                          <Star className="h-3 w-3 mr-1.5 fill-current" />
                          Principal
                      </span>
                  )}
                  <div className="grid grid-cols-2 gap-4 flex-1">
                    <div className="space-y-1">
                      <Label htmlFor={`supplier-name-${index}`}>Proveedor</Label>
                      <Select
                        value={supplier.id}
                        onValueChange={(value) => handleSupplierChange(supplier.relId, 'id', value)}
                      >
                        <SelectTrigger id={`supplier-name-${index}`}>
                          <SelectValue placeholder="Seleccionar..." />
                        </SelectTrigger>
                        <SelectContent>
                          {availableSuppliers.map((s) => (
                            <SelectItem key={s.id} value={s.id}>
                              {s.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`supplier-cost-${index}`}>Costo (Q)</Label>
                      <Input
                        id={`supplier-cost-${index}`}
                        name="cost"
                        type="number"
                        placeholder="0.00"
                        value={supplier.cost}
                        onChange={(e) => handleSupplierChange(supplier.relId, 'cost', e.target.value)}
                      />
                    </div>
                  </div>
                   <div className="flex justify-end gap-2 pt-2 border-t mt-2">
                     <Button variant="outline" size="sm" onClick={() => setPrimarySupplier(supplier.relId)} disabled={supplier.isPrimary}>
                       Hacer Principal
                     </Button>
                     <Button variant="destructive" size="icon" className="h-8 w-8" onClick={() => removeSupplier(supplier.relId)}>
                        <Trash2 className="h-4 w-4" />
                     </Button>
                  </div>
                </div>
              ))}
              <div className="flex justify-center pt-2">
                <Button variant="outline" onClick={addSupplier}><PlusCircle className="mr-2 h-4 w-4" />Añadir Proveedor</Button>
              </div>
            </CardContent>
          </Card>

          <Card id="referencias" className="border-primary/20 shadow-xs scroll-mt-6">
            <CardHeader className="bg-primary/5 pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Bookmark className="h-5 w-5 text-primary" />
                  Datos de Referencia y Ubicación en Bodega
                </CardTitle>
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30 text-[10px]">
                  Permiso: Inventario / Compras
                </Badge>
              </div>
              <CardDescription>
                Referencias de fábrica, ubicación física para picking de mostrador y empaque.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="manufacturerRef" className="text-xs font-semibold flex items-center gap-1">
                    <Barcode className="h-3.5 w-3.5 text-primary" />
                    Referencia de Fábrica / Part Number (MPN)
                  </Label>
                  <Input
                    id="manufacturerRef"
                    value={referenceData.manufacturerRef}
                    onChange={(e) => handleReferenceChange('manufacturerRef', e.target.value)}
                    placeholder="Ej. REF-17737 / MPN-02"
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="warrantyMonths" className="text-xs font-semibold flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Garantía Comercial (Meses)
                  </Label>
                  <Input
                    id="warrantyMonths"
                    type="number"
                    value={referenceData.warrantyMonths}
                    onChange={(e) => handleReferenceChange('warrantyMonths', e.target.value)}
                    placeholder="3"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              {/* Ubicación Física en Bodega */}
              <div className="border rounded-xl p-3 bg-muted/20 space-y-2.5">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  Ubicación Física en Almacén (Picking & Layout)
                </Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Sector / Área</span>
                    <Input
                      value={referenceData.sector}
                      onChange={(e) => handleReferenceChange('sector', e.target.value)}
                      placeholder="SECTOR A"
                      className="text-xs font-bold uppercase"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Pasillo</span>
                    <Input
                      value={referenceData.aisle}
                      onChange={(e) => handleReferenceChange('aisle', e.target.value)}
                      placeholder="PASILLO 03"
                      className="text-xs font-bold uppercase"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Estante / Rack</span>
                    <Input
                      value={referenceData.rack}
                      onChange={(e) => handleReferenceChange('rack', e.target.value)}
                      placeholder="EST-B2"
                      className="text-xs font-bold uppercase"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] text-muted-foreground uppercase font-semibold">Nivel / Gaveta</span>
                    <Input
                      value={referenceData.shelf}
                      onChange={(e) => handleReferenceChange('shelf', e.target.value)}
                      placeholder="NIVEL 1"
                      className="text-xs font-bold uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* Empaque y Trazabilidad Serial */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="packaging" className="text-xs font-semibold flex items-center gap-1">
                    <Warehouse className="h-3.5 w-3.5 text-primary" />
                    Presentación / Embalaje
                  </Label>
                  <Input
                    id="packaging"
                    value={referenceData.packaging}
                    onChange={(e) => handleReferenceChange('packaging', e.target.value)}
                    placeholder="Ej. Caja con 24 unidades"
                    className="text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="serialMode" className="text-xs font-semibold flex items-center gap-1">
                    <Hash className="h-3.5 w-3.5 text-primary" />
                    Control de Números de Serie
                  </Label>
                  <Select
                    value={referenceData.serialMode}
                    onValueChange={(val) => handleReferenceChange('serialMode', val)}
                  >
                    <SelectTrigger id="serialMode" className="text-xs">
                      <SelectValue placeholder="Seleccionar modo de serie" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin serie requerida (Estándar)</SelectItem>
                      <SelectItem value="lote">Serie por Lote / Registro</SelectItem>
                      <SelectItem value="individual">Número de Serie Individual Obligatorio</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="crossReferences" className="text-xs font-semibold">
                  Referencias Cruzadas / Artículos Sustitutos
                </Label>
                <Textarea
                  id="crossReferences"
                  value={referenceData.crossReferences}
                  onChange={(e) => handleReferenceChange('crossReferences', e.target.value)}
                  placeholder="Códigos o marcas de productos sustitutos compatibles..."
                  rows={2}
                  className="text-xs resize-none"
                />
              </div>
            </CardContent>
          </Card>
          <Card className="border-primary/20 shadow-xs">
            <CardHeader className="bg-primary/5 pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ImageIcon className="h-5 w-5 text-primary" />
                  Galería de Múltiples Imágenes y Fotos
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-background text-xs font-mono">
                    {(product?.images || []).length} fotos
                  </Badge>
                  <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10.5px] gap-1">
                    <Cloud className="h-3 w-3" />
                    Google Drive Optimizado
                  </Badge>
                </div>
              </div>
              <CardDescription>
                Añade múltiples vistas del producto (frontal, trasera, empaque o ficha). Para no saturar el almacenamiento del servidor, puedes alojar las imágenes en Google Drive y vincularlas directamente vía CDN.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 pt-4">
              {/* Notificación informativa de Google Drive Offloading */}
              <div className="flex items-start gap-3 p-3 rounded-xl bg-muted/40 border border-border/70 text-xs">
                <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
                  <Cloud className="h-4 w-4" />
                </div>
                <div className="space-y-1 flex-grow">
                  <div className="flex items-center justify-between">
                    <strong className="text-foreground font-semibold">Almacenamiento Cloud en Google Drive</strong>
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
                      Carpeta: {gdriveConfig.folderName}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-[11px] leading-relaxed">
                    Pega el enlace de cualquier imagen compartida en Google Drive (ej. <code className="bg-background px-1 py-0.5 rounded text-[10.5px]">drive.google.com/file/d/...</code> o ID de archivo). El sistema la transformará en una URL CDN de alta velocidad para que se descargue directo desde los servidores de Google sin cargar el servidor local.
                  </p>
                </div>
              </div>

              {/* Controles para añadir imagen */}
              <div className="grid md:grid-cols-2 gap-3">
                {/* Opción A: Enlace de Google Drive / Web */}
                <div className="p-3 rounded-xl border bg-card space-y-2">
                  <Label htmlFor="drive-url-input" className="text-xs font-semibold flex items-center gap-1.5">
                    <LinkIcon className="h-3.5 w-3.5 text-primary" />
                    Vincular desde Google Drive o URL Web
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="drive-url-input"
                      placeholder="https://drive.google.com/file/d/... o ID"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddImageUrl();
                        }
                      }}
                      className="text-xs font-mono"
                    />
                    <Button 
                      type="button" 
                      size="sm" 
                      onClick={() => handleAddImageUrl()}
                      disabled={!imageUrlInput.trim()}
                      className="gap-1 shrink-0 text-xs"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Añadir
                    </Button>
                  </div>
                  <span className="text-[10px] text-muted-foreground block">
                    Admite enlaces de Google Drive, Unsplash, Imgur o CDNs externos.
                  </span>
                </div>

                {/* Opción B: Subida local de múltiples archivos */}
                <div className="p-3 rounded-xl border bg-card space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <UploadCloud className="h-3.5 w-3.5 text-primary" />
                    Subir Fotos desde tu Dispositivo (Múltiple)
                  </Label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileUpload}
                      className="hidden"
                      id="file-upload-multiple"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingImage}
                      className="w-full gap-2 text-xs h-9 border-dashed"
                    >
                      {isUploadingImage ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          Procesando imágenes...
                        </>
                      ) : (
                        <>
                          <UploadCloud className="h-4 w-4 text-primary" />
                          Seleccionar 1 o varias fotos del equipo
                        </>
                      )}
                    </Button>
                  </div>
                  <span className="text-[10px] text-muted-foreground block">
                    Formatos JPG, PNG, WEBP. Se convierten automáticamente para vista previa.
                  </span>
                </div>
              </div>

              {/* Cuadrícula de Imágenes Existentes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Fotografías del Producto ({(product?.images || []).length})
                  </span>
                  {(product?.images || []).length > 0 && (
                    <span className="text-[11px] text-muted-foreground">
                      Haz clic en la estrella para definir la foto principal de portada
                    </span>
                  )}
                </div>

                {(product?.images || []).length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {(product?.images || []).map((img, index) => {
                      const isDriveUrl = img.url.includes('googleusercontent') || img.url.includes('drive.google');
                      return (
                        <div
                          key={img.id || index}
                          className={cn(
                            "group relative rounded-xl border overflow-hidden bg-muted/20 transition-all flex flex-col justify-between p-2 space-y-2",
                            img.isPrimary ? "ring-2 ring-primary border-primary bg-primary/5" : "hover:border-primary/50"
                          )}
                        >
                          <div className="relative aspect-square rounded-lg overflow-hidden bg-background border flex items-center justify-center">
                            <Image
                              src={img.url}
                              alt={`Foto ${index + 1}`}
                              width={200}
                              height={200}
                              className="object-cover w-full h-full"
                            />
                            {img.isPrimary && (
                              <Badge className="absolute top-1.5 left-1.5 bg-primary text-primary-foreground text-[9px] px-1.5 py-0 shadow-xs font-semibold">
                                Portada
                              </Badge>
                            )}
                            {isDriveUrl && (
                              <Badge variant="secondary" className="absolute bottom-1.5 left-1.5 text-[8.5px] px-1 py-0 bg-background/85 backdrop-blur-xs text-primary font-medium flex items-center gap-0.5">
                                <Cloud className="h-2.5 w-2.5" />
                                Drive
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 pt-1 border-t border-border/50">
                            <Button
                              type="button"
                              variant={img.isPrimary ? "default" : "outline"}
                              size="sm"
                              onClick={() => setPrimaryImage(img.id)}
                              className="h-6 text-[10px] px-1.5 gap-1 flex-grow"
                            >
                              <Star className={cn("h-3 w-3", img.isPrimary ? "fill-current text-primary-foreground" : "text-muted-foreground")} />
                              {img.isPrimary ? "Principal" : "Hacer Portada"}
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeImage(img.id)}
                              className="h-6 w-6 text-destructive hover:bg-destructive/10 shrink-0"
                              title="Eliminar fotografía"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center p-8 border-2 border-dashed rounded-xl space-y-2 bg-muted/10">
                    <ImageIcon className="mx-auto h-10 w-10 text-muted-foreground/60" />
                    <p className="text-xs font-medium text-foreground">Este producto aún no tiene fotografías registradas.</p>
                    <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                      Sube las fotos desde tu equipo o vincula los enlaces de Google Drive para visualizarlas en el TPV e Inventario.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
        {/* Columna Derecha */}
        <div className="lg:col-span-1 space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><DollarSign/>Precios</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {priceTiers.map(tier => (
                <div key={tier.id} className="space-y-2">
                  <Label htmlFor={`price-${tier.id}`}>{tier.name}</Label>
                  <Input 
                    id={`price-${tier.id}`}
                    type="number" 
                    placeholder="0.00"
                    value={(product.prices || []).find(p => p.tierId === tier.id)?.price || ''}
                    onChange={(e) => handlePriceChange(tier.id, e.target.value)}
                    />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className={cn(product.isService && "bg-muted/50")}>
            <CardHeader><CardTitle>Stock por Almacén</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {product.isService ? (
                 <p className="text-sm text-center text-muted-foreground p-4">La gestión de stock está desactivada para servicios.</p>
              ) : (
                warehouses.map(wh => (
                    <div key={wh.id} className="space-y-2">
                        <Label htmlFor={`stock-${wh.id}`}>{wh.name}</Label>
                        <Input 
                            id={`stock-${wh.id}`}
                            type="number"
                            placeholder="0"
                            value={(product.stock || []).find(s => s.warehouseId === wh.id)?.quantity || ''}
                            onChange={(e) => handleStockChange(wh.id, e.target.value)}
                        />
                    </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ProductEditSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-48" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
            <CardContent><Skeleton className="h-24 w-full" /></CardContent>
          </Card>
           <Card>
            <CardHeader><Skeleton className="h-6 w-1/3" /></CardHeader>
            <CardContent><Skeleton className="h-24 w-full" /></CardContent>
          </Card>
        </div>
        <div className="lg:col-span-1 space-y-6">
          <Card>
             <CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
          <Card>
             <CardHeader><Skeleton className="h-6 w-1/2" /></CardHeader>
            <CardContent className="space-y-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
