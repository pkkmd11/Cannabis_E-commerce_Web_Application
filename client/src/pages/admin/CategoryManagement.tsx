import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Category, InsertCategory } from '@shared/schema';
import { Plus, Edit, Trash2, X } from 'lucide-react';

interface CategoryManagementProps {
  categories: Category[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  autoOpenAddForm?: boolean;
  onAutoOpenHandled?: () => void;
  onCreateCategory: (category: InsertCategory) => Promise<void>;
  onUpdateCategory: (id: string, category: Partial<InsertCategory>) => Promise<void>;
  onDeleteCategory: (id: string) => void;
}

export function CategoryManagement({
  categories,
  isLoading,
  isError,
  onRetry,
  autoOpenAddForm = false,
  onAutoOpenHandled,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory
}: CategoryManagementProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameMy, setNameMy] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);

  useEffect(() => {
    if (!autoOpenAddForm) return;
    setEditingCategory(null);
    setNameEn('');
    setNameMy('');
    setIsActive(true);
    setFormError('');
    setShowForm(true);
    onAutoOpenHandled?.();
  }, [autoOpenAddForm, onAutoOpenHandled]);

  const resetForm = () => {
    setNameEn('');
    setNameMy('');
    setIsActive(true);
    setEditingCategory(null);
    setShowForm(false);
    setFormError('');
  };

  const startEditing = (cat: Category) => {
    setEditingCategory(cat);
    setNameEn((cat.name as any)?.en || '');
    setNameMy((cat.name as any)?.my || '');
    setIsActive(cat.isActive ?? true);
    setFormError('');
    setShowForm(true);
  };

  const generateSlug = (text: string) => {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) return;

    setIsSaving(true);
    try {
      if (editingCategory) {
        await onUpdateCategory(editingCategory.id, {
          name: { en: nameEn.trim(), my: nameMy.trim() || nameEn.trim() },
          isActive,
        });
      } else {
        const nextOrder = categories.length > 0
          ? Math.max(...categories.map(c => c.order ?? 0)) + 1
          : 0;

        await onCreateCategory({
          name: { en: nameEn.trim(), my: nameMy.trim() || nameEn.trim() },
          slug: generateSlug(nameEn.trim()),
          order: nextOrder,
          isActive,
        });
      }
      resetForm();
    } catch (error) {
      console.error('Error saving category:', error);
      setFormError('Could not save this category. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      await onUpdateCategory(cat.id, {
        isActive: !cat.isActive,
      });
    } catch (error) {
      console.error('Error toggling category:', error);
      setActionError('Could not update the category status. Please try again.');
    }
  };

  return (
    <div className="admin-management min-w-0 space-y-5" data-testid="page-category-management">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Category Management</h2>
          <p className="mt-1 text-sm text-muted-foreground">Organize the categories shoppers can browse.</p>
        </div>
        {!showForm && !isLoading && !isError && (
          <Button onClick={() => { resetForm(); setShowForm(true); }} className="min-h-11 w-full shrink-0 sm:w-auto" data-testid="button-add-category">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add Category
          </Button>
        )}
      </div>

      {actionError && (
        <div className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <p className="text-sm text-foreground">{actionError}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setActionError('')}>
            Dismiss
          </Button>
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5" role="alert" data-testid="category-error">
          <p className="font-medium">Categories could not be loaded.</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={onRetry}>Retry</Button>
        </div>
      )}

      {showForm && (
        <Card className="min-w-0 max-w-full overflow-hidden" data-testid="category-form">
          <CardContent className="p-4 sm:p-6">
            <form onSubmit={handleSubmit} className="min-w-0 space-y-5">
              <div className="flex min-w-0 items-center justify-between gap-3">
                <h3 className="text-lg font-semibold">
                  {editingCategory ? 'Edit Category' : 'New Category'}
                </h3>
                <Button type="button" variant="ghost" className="min-h-11 min-w-11" onClick={resetForm} aria-label="Close category form">
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2" data-testid="category-form-grid">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="category-name-en">Name (English)</Label>
                  <Input
                    id="category-name-en"
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    placeholder="e.g. Indoor, Outdoor, Exotic"
                    className="h-11 w-full min-w-0 max-w-full"
                    required
                    data-testid="input-category-name-en"
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="category-name-my" className="font-myanmar">Name (Myanmar)</Label>
                  <Input
                    id="category-name-my"
                    value={nameMy}
                    onChange={(e) => setNameMy(e.target.value)}
                    placeholder="Myanmar name (optional, will use English if empty)"
                    className="font-myanmar h-11 w-full min-w-0 max-w-full leading-[1.72]"
                    data-testid="input-category-name-my"
                  />
                </div>
              </div>

              <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border p-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Active</p>
                  <p className="text-sm text-muted-foreground">Show this category on the website</p>
                </div>
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  aria-label="Show this category on the website"
                  data-testid="switch-category-active"
                />
              </div>

              {formError && <p className="text-sm text-destructive" role="alert">{formError}</p>}

              <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
                <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto" onClick={resetForm}>Cancel</Button>
                <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={isSaving || !nameEn.trim()} data-testid="button-save-category">
                  {isSaving ? 'Saving...' : editingCategory ? 'Update' : 'Create'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3" role="status" aria-live="polite" data-testid="category-loading">
          {Array.from({ length: 3 }, (_, index) => (
            <Card key={index} aria-hidden="true">
              <CardContent className="space-y-3 p-4">
                <div className="h-5 w-1/3 animate-pulse rounded bg-muted" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                <div className="h-10 w-full animate-pulse rounded bg-muted sm:w-1/3" />
              </CardContent>
            </Card>
          ))}
          <span className="sr-only">Loading categories…</span>
        </div>
      ) : isError ? null : categories.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
            <p className="font-medium">No categories yet</p>
            <p className="text-sm text-muted-foreground">Add your first category to organize the catalog.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="min-w-0 space-y-3" data-testid="category-list">
          {categories.map((cat) => {
            const name = cat.name as { en?: string; my?: string };
            const nameEn = name?.en || cat.slug;
            const nameMy = name?.my || '';
            const isCategoryActive = cat.isActive ?? true;

            return (
              <Card key={cat.id} className="min-w-0 overflow-hidden" data-testid={`category-card-${cat.slug}`}>
                <CardContent className="min-w-0 p-4 sm:p-5">
                  <div className="flex min-w-0 flex-col gap-4">
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words text-base font-semibold">{nameEn}</h3>
                        {nameMy && nameMy !== nameEn && (
                          <p className="font-myanmar mt-1 break-words text-sm text-muted-foreground">{nameMy}</p>
                        )}
                      </div>
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Badge variant="outline">Order {cat.order ?? 0}</Badge>
                        <Badge variant={isCategoryActive ? 'default' : 'secondary'}>
                          {isCategoryActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <Label
                          htmlFor={`category-active-${cat.id}`}
                          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
                          data-testid={`category-switch-target-${cat.slug}`}
                        >
                          <Switch
                            id={`category-active-${cat.id}`}
                            checked={isCategoryActive}
                            onCheckedChange={() => { void handleToggleActive(cat); }}
                            aria-label={`Set ${nameEn} ${isCategoryActive ? 'inactive' : 'active'}`}
                            data-testid={`switch-category-${cat.slug}`}
                          />
                        </Label>
                        <Label htmlFor={`category-active-${cat.id}`} className="cursor-pointer text-sm">
                          Show category
                        </Label>
                      </div>

                      <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex">
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 min-w-11"
                          onClick={() => startEditing(cat)}
                          aria-label={`Edit category ${nameEn}`}
                          data-testid={`button-edit-category-${cat.slug}`}
                        >
                          <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 min-w-11 text-destructive hover:text-destructive"
                          onClick={() => setCategoryToDelete(cat)}
                          aria-label={`Delete category ${nameEn}`}
                          data-testid={`button-delete-category-${cat.slug}`}
                        >
                          <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AlertDialog open={!!categoryToDelete} onOpenChange={(open) => { if (!open) setCategoryToDelete(null); }}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this category?</AlertDialogTitle>
            <AlertDialogDescription>
              {categoryToDelete
                ? `“${(categoryToDelete.name as any)?.en || categoryToDelete.slug}” will be removed from the category list.`
                : 'This category will be removed from the category list.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col-reverse sm:flex-row">
            <AlertDialogCancel className="min-h-11">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="min-h-11 bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (categoryToDelete) onDeleteCategory(categoryToDelete.id);
                setCategoryToDelete(null);
              }}
              data-testid="button-confirm-delete-category"
            >
              Delete category
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
