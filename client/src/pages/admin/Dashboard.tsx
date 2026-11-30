import {
  CheckCircle2,
  CircleHelp,
  CircleX,
  ContactRound,
  Package,
  Plus,
  Tags,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Category, ContactInfo, FaqItem, Product } from '@shared/schema';

interface DashboardProps {
  products: Product[];
  categories: Category[];
  faqItems: FaqItem[];
  contactInfo: ContactInfo[];
  productsLoading: boolean;
  categoriesLoading: boolean;
  faqLoading: boolean;
  contactsLoading: boolean;
  productsError: boolean;
  categoriesError: boolean;
  faqError: boolean;
  contactsError: boolean;
  onRetry: () => void;
  onAddProduct: () => void;
  onAddCategory: () => void;
  onAddFaq: () => void;
  onManageContacts: () => void;
}

export function Dashboard({
  products,
  categories,
  faqItems,
  contactInfo,
  productsLoading,
  categoriesLoading,
  faqLoading,
  contactsLoading,
  productsError,
  categoriesError,
  faqError,
  contactsError,
  onRetry,
  onAddProduct,
  onAddCategory,
  onAddFaq,
  onManageContacts,
}: DashboardProps) {
  const activeProducts = products.filter((product) => Boolean(product.isActive)).length;
  const configuredContacts = contactInfo.filter((contact) => Boolean(contact.url?.trim())).length;

  const metrics = [
    {
      id: 'total-products',
      label: 'Total Products',
      value: products.length,
      loading: productsLoading,
      error: productsError,
      Icon: Package,
    },
    {
      id: 'active-products',
      label: 'Active Products',
      value: activeProducts,
      loading: productsLoading,
      error: productsError,
      Icon: CheckCircle2,
    },
    {
      id: 'inactive-products',
      label: 'Inactive Products',
      value: products.length - activeProducts,
      loading: productsLoading,
      error: productsError,
      Icon: CircleX,
    },
    {
      id: 'total-categories',
      label: 'Total Categories',
      value: categories.length,
      loading: categoriesLoading,
      error: categoriesError,
      Icon: Tags,
    },
    {
      id: 'active-faqs',
      label: 'Active FAQs',
      value: faqItems.filter((item) => Boolean(item.isActive)).length,
      loading: faqLoading,
      error: faqError,
      Icon: CircleHelp,
    },
    {
      id: 'configured-contacts',
      label: 'Configured Contacts',
      value: configuredContacts,
      loading: contactsLoading,
      error: contactsError,
      Icon: ContactRound,
    },
  ];
  const hasError = metrics.some((metric) => metric.error);
  const isCatalogEmpty = !productsLoading && !productsError && products.length === 0;

  return (
    <div className="admin-dashboard min-w-0 space-y-6" data-testid="page-dashboard">
      <header className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Overview of your current product catalog and customer support setup.
        </p>
      </header>

      {hasError && (
        <div
          className="flex min-w-0 flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
          data-testid="dashboard-error"
        >
          <p className="min-w-0 text-sm">
            Some dashboard totals could not be loaded. Retry to refresh the affected data.
          </p>
          <Button type="button" variant="outline" className="min-h-11 shrink-0" onClick={onRetry}>
            Retry totals
          </Button>
        </div>
      )}

      <section aria-labelledby="dashboard-metrics-title">
        <div className="mb-3 flex min-w-0 items-center justify-between gap-3">
          <h2 id="dashboard-metrics-title" className="text-lg font-semibold tracking-tight">
            Store overview
          </h2>
          <Badge variant="outline" className="shrink-0">Store totals</Badge>
        </div>
        <div
          className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
          data-testid="dashboard-metrics"
        >
          {metrics.map(({ id, label, value, loading, error, Icon }) => (
            <Card key={id} className="min-w-0 overflow-hidden" data-testid={`dashboard-metric-${id}`}>
              <CardContent className="flex min-w-0 items-start gap-3 p-4 sm:p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm leading-snug text-muted-foreground">{label}</p>
                  {loading ? (
                    <div
                      className="mt-2 h-8 w-16 animate-pulse rounded-md bg-muted"
                      aria-hidden="true"
                      data-testid={`dashboard-metric-skeleton-${id}`}
                    />
                  ) : (
                    <p
                      className="mt-1 text-3xl font-bold leading-none tracking-tight tabular-nums text-foreground"
                      data-testid={`dashboard-metric-value-${id}`}
                    >
                      {error ? '—' : value}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        {(productsLoading || categoriesLoading || faqLoading || contactsLoading) && (
          <p className="sr-only" role="status" aria-live="polite" data-testid="dashboard-loading">
            Loading dashboard totals…
          </p>
        )}
      </section>

      {isCatalogEmpty && (
        <Card className="min-w-0 border-dashed" data-testid="dashboard-empty">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="text-base">No products yet</CardTitle>
            <CardDescription>
              Add your first product to start building the catalog.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0 sm:px-5 sm:pb-5">
            <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={onAddProduct}>
              <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add your first product
            </Button>
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="dashboard-actions-title">
        <div className="mb-3">
          <h2 id="dashboard-actions-title" className="text-lg font-semibold tracking-tight">
            Quick Actions
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Open an existing form or management section.
          </p>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-12 min-w-0 justify-start gap-3 px-4 text-left"
            onClick={onAddProduct}
            data-testid="button-dashboard-add-product"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">Add Product</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 min-w-0 justify-start gap-3 px-4 text-left"
            onClick={onAddCategory}
            disabled={categoriesLoading || categoriesError}
            data-testid="button-dashboard-add-category"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">Add Category</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 min-w-0 justify-start gap-3 px-4 text-left"
            onClick={onAddFaq}
            disabled={faqLoading || faqError}
            data-testid="button-dashboard-add-faq"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">Add FAQ</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 min-w-0 justify-start gap-3 px-4 text-left"
            onClick={onManageContacts}
            data-testid="button-dashboard-manage-contacts"
          >
            <ContactRound className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">Manage Contacts</span>
          </Button>
        </div>
      </section>
    </div>
  );
}
