import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FaqForm } from '@/components/FaqForm';
import { FaqTable } from '@/components/FaqTable';
import { FaqItem, InsertFaqItem } from '@shared/schema';
import { Plus } from 'lucide-react';

interface FaqManagementProps {
  faqItems: FaqItem[];
  isLoading: boolean;
  isError: boolean;
  isSubmitting: boolean;
  onRetry: () => void;
  autoOpenAddForm?: boolean;
  onAutoOpenHandled?: () => void;
  onCreateFaqItem: (faqData: InsertFaqItem) => Promise<void>;
  onUpdateFaqItem: (faqData: InsertFaqItem) => Promise<void>;
  onDeleteFaqItem: (id: string) => void;
}

/**
 * FAQ Management Component
 * Handles CRUD operations for FAQ items
 */
export function FaqManagement({
  faqItems,
  isLoading,
  isError,
  isSubmitting,
  onRetry,
  autoOpenAddForm = false,
  onAutoOpenHandled,
  onCreateFaqItem,
  onUpdateFaqItem,
  onDeleteFaqItem
}: FaqManagementProps) {
  const [showFaqForm, setShowFaqForm] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);

  useEffect(() => {
    if (!autoOpenAddForm) return;
    setEditingFaq(null);
    setShowFaqForm(true);
    onAutoOpenHandled?.();
  }, [autoOpenAddForm, onAutoOpenHandled]);

  const handleCreateFaqItem = async (faqData: InsertFaqItem) => {
    await onCreateFaqItem(faqData);
    setShowFaqForm(false);
  };

  const handleUpdateFaqItem = async (faqData: InsertFaqItem) => {
    await onUpdateFaqItem(faqData);
    setShowFaqForm(false);
    setEditingFaq(null);
  };

  const handleEditFaqItem = (faqItem: FaqItem) => {
    setEditingFaq(faqItem);
    setShowFaqForm(true);
  };

  const handleAddFaqItem = () => {
    setEditingFaq(null);
    setShowFaqForm(true);
  };

  const transformFaqToFormData = (faqItem: FaqItem | null) => {
    if (!faqItem) return undefined;
    return {
      questionEn: (faqItem.question as any)?.en || '',
      questionMy: (faqItem.question as any)?.my || '',
      answerEn: (faqItem.answer as any)?.en || '',
      answerMy: (faqItem.answer as any)?.my || '',
      order: faqItem.order ?? 0,
      isActive: faqItem.isActive ?? true,
    };
  };

  return (
    <div className="admin-management min-w-0 space-y-5" data-testid="page-faq-management">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">FAQ Management</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage customer questions and answers in English and Myanmar.
          </p>
        </div>
        {!showFaqForm && !isLoading && !isError && (
          <Button onClick={handleAddFaqItem} className="min-h-11 w-full shrink-0 sm:w-auto" data-testid="button-add-faq">
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add FAQ Item
          </Button>
        )}
      </div>

      {showFaqForm && (
        <FaqForm
          initialData={transformFaqToFormData(editingFaq)}
          onSubmit={editingFaq ? handleUpdateFaqItem : handleCreateFaqItem}
          onCancel={() => {
            setShowFaqForm(false);
            setEditingFaq(null);
          }}
          isEditing={!!editingFaq}
          isSubmitting={isSubmitting}
        />
      )}

      {isLoading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground" role="status" aria-live="polite">
          Loading FAQ items…
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5" role="alert" data-testid="faq-error">
          <p className="font-medium text-foreground">FAQ items could not be loaded.</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={onRetry}>
            Retry
          </Button>
        </div>
      ) : (
        <FaqTable
          faqItems={faqItems}
          onEdit={handleEditFaqItem}
          onDelete={onDeleteFaqItem}
        />
      )}
    </div>
  );
}
