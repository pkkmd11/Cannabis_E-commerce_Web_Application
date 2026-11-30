import { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { AdminSidebar } from '@/components/AdminSidebar';
import { Footer } from '@/components/Footer';
import { ContactManagement } from '@/components/ContactManagement';
import { AdminSettings } from '@/components/AdminSettings';
import { Dashboard } from '@/pages/admin/Dashboard';
import { ProductManagement } from '@/pages/admin/ProductManagement';
import { FaqManagement } from '@/pages/admin/FaqManagement';
import { CategoryManagement } from '@/pages/admin/CategoryManagement';
import { useProducts, useCreateProduct, useUpdateProduct, useDeleteProduct } from '@/hooks/useProducts';
import { useFaqItems, useCreateFaqItem, useUpdateFaqItem, useDeleteFaqItem } from '@/hooks/useFaq';
import { useAllCategories, useCreateCategory, useUpdateCategory, useDeleteCategory } from '@/hooks/useCategories';
import { useContactInfo, useUpdateContactInfo } from '@/hooks/useContacts';
import { InsertProduct, InsertFaqItem, InsertContactInfo, InsertCategory } from '@shared/schema';
import { useAdminSession } from '@/hooks/useAdminSession';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

const adminSectionTitles: Record<string, string> = {
  dashboard: 'Dashboard',
  products: 'Products',
  categories: 'Categories',
  contacts: 'Contacts',
  faq: 'FAQ Management',
  settings: 'Settings',
};

/**
 * Admin Page Component
 * Main dashboard for managing the cannabis e-commerce application
 * Includes authentication check and delegates to section-specific components
 */
export default function AdminPage() {
  const session = useAdminSession();
  const [, setLocation] = useLocation();
  useEffect(() => {
    if (session.isSuccess && !session.data) setLocation('/');
  }, [session.isSuccess, session.data, setLocation]);
  if (session.isPending || !session.isFetchedAfterMount) return <p role="status" className="p-6">Verifying administrator session…</p>;
  if (session.isError) return (
    <div role="alert" className="p-6">
      <p>Unable to verify your session. Please check your connection.</p>
      <button onClick={() => session.refetch()} className="underline">Retry</button>
    </div>
  );
  if (!session.data?.authenticated) return null;
  return <AdminWorkspace />;
}

function AdminWorkspace() {
  const [activeSection, setActiveSection] = useState('dashboard');
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [pendingDashboardAdd, setPendingDashboardAdd] = useState<'products' | 'categories' | 'faq' | null>(null);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Data hooks
  const {
    data: products = [],
    isLoading: productsLoading,
    isError: productsError,
    refetch: retryProducts,
  } = useProducts();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const {
    data: faqItems = [],
    isLoading: faqLoading,
    isError: faqError,
    refetch: retryFaqItems,
  } = useFaqItems();
  const createFaqItem = useCreateFaqItem();
  const updateFaqItem = useUpdateFaqItem();
  const deleteFaqItem = useDeleteFaqItem();

  const {
    data: allCategories = [],
    isLoading: categoriesLoading,
    isError: categoriesError,
    refetch: retryCategories,
  } = useAllCategories();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const {
    data: contactInfo = [],
    isLoading: contactLoading,
    isError: contactError,
    refetch: retryContacts,
  } = useContactInfo();
  const updateContactInfo = useUpdateContactInfo();

  const handleDashboardAdd = (section: 'products' | 'categories' | 'faq') => {
    setPendingDashboardAdd(section);
    setActiveSection(section);
  };

  const handleDashboardAddHandled = () => setPendingDashboardAdd(null);

  const retryDashboardData = () => {
    if (productsError) void retryProducts();
    if (categoriesError) void retryCategories();
    if (faqError) void retryFaqItems();
    if (contactError) void retryContacts();
  };

  // Handlers
  const handleLogout = async () => {
    try {
      await apiRequest('POST', '/api/admin/logout');
      queryClient.clear();
      setLocation('/');
    } catch {
      toast({ title: 'Logout failed', description: 'Please retry. Your session has not been cleared.', variant: 'destructive' });
    }
  };

  const handleCreateProduct = async (productData: InsertProduct) => {
    try {
      console.log('Creating product with data:', productData);
      await createProduct.mutateAsync(productData);
      console.log('Product created successfully');
    } catch (error) {
      console.error('Error creating product:', error);
      throw error;
    }
  };

  const handleUpdateProduct = async (id: string, productData: InsertProduct) => {
    try {
      console.log('Updating product with id:', id, 'data:', productData);
      await updateProduct.mutateAsync({ id, product: productData });
      console.log('Product updated successfully');
    } catch (error) {
      console.error('Error updating product:', error);
      throw error;
    }
  };

  const handleDeleteProduct = (productId: string) => {
    if (confirm('Are you sure you want to delete this product?')) {
      deleteProduct.mutate(productId);
    }
  };

  const handleDeleteAllProducts = async () => {
    const userConfirmation = prompt(
      `⚠️ WARNING: This will delete ALL ${products.length} products permanently!\n\nThis action cannot be undone.\n\nType "DELETE ALL" to confirm:`
    );
    
    if (userConfirmation === 'DELETE ALL') {
      let successCount = 0;
      let failCount = 0;
      const failedProducts = [];

      for (const product of products) {
        try {
          await deleteProduct.mutateAsync(product.id);
          successCount++;
        } catch (error) {
          console.error(`Error deleting product ${product.id}:`, error);
          failCount++;
          failedProducts.push((product.name as any)?.en || product.id);
        }
      }

      if (failCount === 0) {
        alert(`✅ Success! All ${successCount} products have been deleted.`);
      } else if (successCount === 0) {
        alert(`❌ Failed to delete any products. Please try again or delete products individually.`);
      } else {
        alert(`⚠️ Partial success: ${successCount} products deleted, ${failCount} failed.\n\nFailed products: ${failedProducts.join(', ')}`);
      }
    }
  };

  const handleCreateFaqItem = async (faqData: InsertFaqItem) => {
    try {
      await createFaqItem.mutateAsync(faqData);
      console.log('FAQ item created successfully');
    } catch (error) {
      console.error('Error creating FAQ item:', error);
      throw error;
    }
  };

  const handleUpdateFaqItem = async (faqData: InsertFaqItem) => {
    try {
      await updateFaqItem.mutateAsync({ id: (faqData as any).id, faqItem: faqData });
      console.log('FAQ item updated successfully');
    } catch (error) {
      console.error('Error updating FAQ item:', error);
      throw error;
    }
  };

  const handleDeleteFaqItem = (id: string) => {
    deleteFaqItem.mutate(id);
  };

  const handleCreateCategory = async (categoryData: InsertCategory) => {
    try {
      await createCategory.mutateAsync(categoryData);
    } catch (error) {
      console.error('Error creating category:', error);
      throw error;
    }
  };

  const handleUpdateCategory = async (id: string, categoryData: Partial<InsertCategory>) => {
    try {
      await updateCategory.mutateAsync({ id, category: categoryData });
    } catch (error) {
      console.error('Error updating category:', error);
      throw error;
    }
  };

  const handleDeleteCategory = (id: string) => {
    if (confirm('Are you sure you want to delete this category?')) {
      deleteCategory.mutate(id);
    }
  };

  const handleUpdateContactInfo = async (platform: string, contactData: Partial<InsertContactInfo>) => {
    try {
      await updateContactInfo.mutateAsync({ platform, contactInfo: contactData });
      console.log('Contact info updated successfully');
    } catch (error) {
      console.error('Error updating contact info:', error);
      throw error;
    }
  };

  // Render the appropriate section based on activeSection state
  const renderContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return (
          <Dashboard
            products={products}
            categories={allCategories}
            faqItems={faqItems}
            contactInfo={contactInfo}
            productsLoading={productsLoading}
            categoriesLoading={categoriesLoading}
            faqLoading={faqLoading}
            contactsLoading={contactLoading}
            productsError={productsError}
            categoriesError={categoriesError}
            faqError={faqError}
            contactsError={contactError}
            onRetry={retryDashboardData}
            onAddProduct={() => handleDashboardAdd('products')}
            onAddCategory={() => handleDashboardAdd('categories')}
            onAddFaq={() => handleDashboardAdd('faq')}
            onManageContacts={() => setActiveSection('contacts')}
          />
        );
      
      case 'products':
        return (
          <ProductManagement
            products={products}
            isLoading={productsLoading}
            productsError={productsError}
            isSubmitting={createProduct.isPending || updateProduct.isPending}
            autoOpenAddForm={pendingDashboardAdd === 'products'}
            onAutoOpenHandled={handleDashboardAddHandled}
            onRetryProducts={() => { void retryProducts(); }}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onDeleteAllProducts={handleDeleteAllProducts}
          />
        );
      
      case 'categories':
        return (
          <CategoryManagement
            categories={allCategories}
            isLoading={categoriesLoading}
            isError={categoriesError}
            onRetry={() => { void retryCategories(); }}
            autoOpenAddForm={pendingDashboardAdd === 'categories'}
            onAutoOpenHandled={handleDashboardAddHandled}
            onCreateCategory={handleCreateCategory}
            onUpdateCategory={handleUpdateCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        );

      case 'faq':
        return (
          <FaqManagement
            faqItems={faqItems}
            isLoading={faqLoading}
            isError={faqError}
            isSubmitting={createFaqItem.isPending || updateFaqItem.isPending}
            onRetry={() => { void retryFaqItems(); }}
            autoOpenAddForm={pendingDashboardAdd === 'faq'}
            onAutoOpenHandled={handleDashboardAddHandled}
            onCreateFaqItem={handleCreateFaqItem}
            onUpdateFaqItem={handleUpdateFaqItem}
            onDeleteFaqItem={handleDeleteFaqItem}
          />
        );
      
      case 'contacts':
        return (
          <ContactManagement
            contactInfo={contactInfo}
            isLoading={contactLoading}
            isError={contactError}
            onRetry={() => { void retryContacts(); }}
            isUpdating={updateContactInfo.isPending}
            onUpdate={handleUpdateContactInfo}
          />
        );
      
      case 'settings':
        return <AdminSettings />;
      
      default:
        return null;
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-cannabis-bg md:pl-64">
      <AdminSidebar
        activeSection={activeSection}
        activeSectionTitle={adminSectionTitles[activeSection] ?? 'Admin'}
        onSectionChange={setActiveSection}
        onLogout={handleLogout}
        mobileOpen={mobileNavigationOpen}
        onMobileOpenChange={setMobileNavigationOpen}
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <main className="w-full min-w-0 max-w-full flex-1 px-3 py-5 sm:px-5 sm:py-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full min-w-0 max-w-7xl">
            {renderContent()}
          </div>
        </main>

        <div className="min-w-0 max-w-full">
          <Footer />
        </div>
      </div>
    </div>
  );
}
