import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ProductForm } from '@/components/ProductForm';
import { Product, InsertProduct } from '@shared/schema';
import { useCategories } from '@/hooks/useCategories';
import { AlertCircle, Edit, ImageOff, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';

interface ProductManagementProps {
  products: Product[];
  isLoading: boolean;
  productsError?: boolean;
  onRetryProducts?: () => void;
  isSubmitting?: boolean;
  autoOpenAddForm?: boolean;
  onAutoOpenHandled?: () => void;
  onCreateProduct: (product: InsertProduct) => Promise<void>;
  onUpdateProduct: (id: string, product: InsertProduct) => Promise<void>;
  onDeleteProduct: (productId: string) => void;
  onDeleteAllProducts: () => Promise<void>;
}

/**
 * Product Management Component
 * Handles all product-related operations in the admin panel
 */
export function ProductManagement({
  products,
  isLoading,
  productsError = false,
  onRetryProducts,
  isSubmitting = false,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onDeleteAllProducts,
  autoOpenAddForm = false,
  onAutoOpenHandled,
}: ProductManagementProps) {
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const { data: categories = [] } = useCategories();

  useEffect(() => {
    if (!autoOpenAddForm) return;
    setEditingProduct(null);
    setShowProductForm(true);
    onAutoOpenHandled?.();
  }, [autoOpenAddForm, onAutoOpenHandled]);

  const handleCreateProduct = async (productData: InsertProduct) => {
    await onCreateProduct(productData);
    setShowProductForm(false);
  };

  const handleUpdateProduct = async (productData: InsertProduct) => {
    if (editingProduct) {
      await onUpdateProduct(editingProduct.id, productData);
    }
    setShowProductForm(false);
    setEditingProduct(null);
  };

  const transformProductToFormData = (product: Product | null) => {
    if (!product) return undefined;
    return {
      nameEn: (product.name as any)?.en || '',
      nameMy: (product.name as any)?.my || '',
      descriptionEn: (product.description as any)?.en || '',
      descriptionMy: (product.description as any)?.my || '',
      quality: product.quality,
      specificationsEn: (product.specifications as any)?.en?.join('\n') || '',
      specificationsMy: (product.specifications as any)?.my?.join('\n') || '',
      isActive: product.isActive ?? true,
      stockStatus: product.stockStatus ?? true,
      existingImages: product.images || [],
    };
  };

  const getQualityBadgeClass = (quality: string) => {
    const cat = categories.find(c => c.slug === quality);
    return cat?.className || 'bg-muted text-muted-foreground';
  };

  const getQualityLabel = (quality: string) => {
    const cat = categories.find(c => c.slug === quality);
    return cat ? (cat.name as any).en : quality;
  };

  const search = searchTerm.trim().toLocaleLowerCase();
  const filteredProducts = products.filter((product) => {
    const englishName = (product.name as any)?.en || '';
    const myanmarName = (product.name as any)?.my || '';
    const matchesSearch = !search
      || `${englishName} ${myanmarName}`.toLocaleLowerCase().includes(search);
    const matchesCategory = categoryFilter === 'all' || product.quality === categoryFilter;
    const matchesStatus = statusFilter === 'all'
      || (statusFilter === 'active' ? product.isActive : !product.isActive);
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const clearFilters = () => {
    setSearchTerm('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="min-w-0 space-y-5">
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Products</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Manage your catalog, product details, and availability.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:shrink-0">
          <Button
            data-testid="button-delete-all-products"
            aria-label={`Delete all ${products.length} products`}
            variant="outline"
            onClick={onDeleteAllProducts}
            disabled={products.length === 0}
            className="min-h-11 min-w-0 border-destructive/40 px-2 text-destructive hover:bg-destructive/5 hover:text-destructive sm:px-3"
          >
            <Trash2 aria-hidden="true" className="mr-1.5 h-4 w-4 shrink-0 sm:mr-2" />
            <span className="truncate">Delete All ({products.length})</span>
          </Button>
          <Button
            data-testid="button-add-product"
            onClick={() => {
              setEditingProduct(null);
              setShowProductForm(true);
            }}
            className="min-h-11 min-w-0 px-2 sm:px-3"
          >
            <Plus aria-hidden="true" className="mr-1.5 h-4 w-4 shrink-0 sm:mr-2" />
            <span className="truncate">Add Product</span>
          </Button>
        </div>
      </header>

      {showProductForm && (
        <ProductForm
          key={editingProduct?.id ?? "new-product"}
          initialData={transformProductToFormData(editingProduct)}
          initialVideoUrls={editingProduct?.videos ?? []}
          onSubmit={editingProduct ? handleUpdateProduct : handleCreateProduct}
          isSubmitting={isSubmitting}
          onCancel={() => {
            setShowProductForm(false);
            setEditingProduct(null);
          }}
        />
      )}

      <section aria-label="Product catalog controls" className="space-y-3">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <p className="font-medium text-foreground">
            {products.length} {products.length === 1 ? 'product' : 'products'}
          </p>
          <p aria-live="polite" className="text-muted-foreground">
            {isLoading || productsError
              ? ' '
              : `${filteredProducts.length} shown · ${products.filter(product => product.isActive).length} active`}
          </p>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border bg-card p-3 sm:p-4 md:grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)_auto] md:items-center">
          <label className="relative block min-w-0">
            <span className="sr-only">Search product names in English or Myanmar</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search products…"
              aria-label="Search product names in English or Myanmar"
              data-testid="input-product-search"
              className="h-11 min-w-0 pl-9"
            />
          </label>

          <label className="block min-w-0">
            <span className="sr-only">Filter by category</span>
            <select
              aria-label="Filter by category"
              data-testid="select-category-filter"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="all">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.slug}>
                  {(category.name as any)?.en || category.slug}
                </option>
              ))}
            </select>
          </label>

          <div
            role="group"
            aria-label="Filter by product status"
            className="grid min-w-0 grid-cols-3 gap-1 rounded-lg border bg-muted/60 p-1"
          >
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <Button
                key={status}
                type="button"
                variant={statusFilter === status ? 'default' : 'ghost'}
                aria-pressed={statusFilter === status}
                data-testid={`button-product-status-${status}`}
                onClick={() => setStatusFilter(status)}
                className="min-h-11 min-w-0 px-2 text-xs sm:text-sm"
              >
                {status === 'all' ? 'All' : status === 'active' ? 'Active' : 'Inactive'}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div role="status" aria-label="Loading products" className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-24 animate-pulse rounded-xl border bg-muted/50" />
          ))}
          <span className="sr-only">Loading products…</span>
        </div>
      ) : productsError ? (
        <Card role="alert" className="border-destructive/30">
          <CardContent className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
            <AlertCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-destructive" />
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Products could not be loaded</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The catalog is temporarily unavailable. Your products have not been changed.
              </p>
            </div>
            {onRetryProducts && (
              <Button type="button" variant="outline" onClick={onRetryProducts} className="min-h-11">
                <RotateCcw aria-hidden="true" className="mr-2 h-4 w-4" />
                Try again
              </Button>
            )}
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center sm:p-10">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <Plus aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold">Your catalog is empty</h2>
              <p className="mt-1 text-sm text-muted-foreground">Add your first product to get started.</p>
            </div>
            <Button
              type="button"
              onClick={() => { setEditingProduct(null); setShowProductForm(true); }}
              className="min-h-11"
            >
              <Plus aria-hidden="true" className="mr-2 h-4 w-4" />
              Add Product
            </Button>
          </CardContent>
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center sm:p-10">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
              <Search aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold">No products match these filters</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Try another name or clear the category and status filters.
              </p>
            </div>
            <Button type="button" variant="outline" onClick={clearFilters} className="min-h-11">
              Clear filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3" aria-label="Products" data-testid="product-list">
          {filteredProducts.map((product) => {
            const productName = (product.name as any)?.en || 'Unnamed product';
            const myanmarName = (product.name as any)?.my || '';
            const imageUrl = product.images?.[0] || '';

            return (
              <Card key={product.id} data-testid={`product-card-${product.id}`} className="min-w-0 overflow-hidden">
                <CardContent className="grid min-w-0 grid-cols-[4rem_minmax(0,1fr)] gap-x-3 gap-y-3 p-3 sm:p-4 md:grid-cols-[4rem_minmax(0,1fr)_auto] md:items-center md:gap-4">
                  <ProductThumbnail src={imageUrl} name={productName} />

                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-semibold leading-snug [overflow-wrap:anywhere] sm:text-base">
                      {productName}
                    </h2>
                    {myanmarName && (
                      <p lang="my" className="mt-1 break-words text-xs leading-relaxed text-muted-foreground [overflow-wrap:anywhere] sm:text-sm">
                        {myanmarName}
                      </p>
                    )}
                    <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
                      <Badge className={`max-w-full whitespace-normal break-words ${getQualityBadgeClass(product.quality)}`}>
                        {getQualityLabel(product.quality)}
                      </Badge>
                      <Badge variant={product.isActive ? 'default' : 'secondary'}>
                        {product.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant={product.stockStatus === false ? 'outline' : 'secondary'}>
                        {product.stockStatus === false ? 'Out of stock' : 'In stock'}
                      </Badge>
                    </div>
                  </div>

                  <div className="col-span-2 flex w-full justify-end gap-2 border-t pt-2 md:col-span-1 md:w-auto md:border-0 md:pt-0">
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Edit ${productName}`}
                      data-testid={`button-edit-product-${product.id}`}
                      onClick={() => { setEditingProduct(product); setShowProductForm(true); }}
                      className="min-h-11 min-w-11 px-3"
                    >
                      <Edit aria-hidden="true" className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Delete ${productName}`}
                      data-testid={`button-delete-product-${product.id}`}
                      onClick={() => onDeleteProduct(product.id)}
                      className="min-h-11 min-w-11 border-destructive/40 px-3 text-destructive hover:bg-destructive/5 hover:text-destructive"
                    >
                      <Trash2 aria-hidden="true" className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProductThumbnail({ src, name }: { src: string; name: string }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  if (!src || failedSource === src) {
    return (
      <div
        role="img"
        aria-label={`${name} image unavailable`}
        className="grid h-16 w-16 place-items-center rounded-lg bg-muted text-muted-foreground"
      >
        <ImageOff aria-hidden="true" className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} product`}
      onError={() => setFailedSource(src)}
      className="h-16 w-16 rounded-lg bg-muted object-cover"
    />
  );
}
