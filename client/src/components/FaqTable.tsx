import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Edit, Trash2, HelpCircle, ArrowUpDown } from 'lucide-react';
import { FaqItem } from '@shared/schema';

interface FaqTableProps {
  faqItems: FaqItem[];
  onEdit: (faqItem: FaqItem) => void;
  onDelete: (id: string) => void;
}

export function FaqTable({ faqItems, onEdit, onDelete }: FaqTableProps) {
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  // Sort FAQ items by order field
  const sortedFaqItems = [...faqItems].sort((a, b) => {
    const orderA = a.order || 0;
    const orderB = b.order || 0;
    return sortOrder === 'asc' ? orderA - orderB : orderB - orderA;
  });

  const toggleSort = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };

  const handleDelete = (id: string, question: string) => {
    if (confirm(`Are you sure you want to delete this FAQ?\n\n"${question}"\n\nThis action cannot be undone.`)) {
      onDelete(id);
    }
  };

  return (
    <div className="min-w-0 w-full max-w-full">
      <div className="space-y-3 md:hidden" data-testid="faq-card-list">
        {sortedFaqItems.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 p-8 text-center">
              <HelpCircle className="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
              <p className="font-medium">No FAQ items yet</p>
              <p className="text-sm text-muted-foreground">Add your first question and answer to get started.</p>
            </CardContent>
          </Card>
        ) : (
          sortedFaqItems.map((faqItem, index) => {
            const questionEn = (faqItem.question as any)?.en || 'Question';
            const questionMy = (faqItem.question as any)?.my || '';
            const answerEn = (faqItem.answer as any)?.en || '';
            const answerMy = (faqItem.answer as any)?.my || '';

            return (
              <Card key={faqItem.id} className="min-w-0 overflow-hidden" data-testid={`faq-card-${index}`}>
                <CardHeader className="space-y-3 p-4 pb-3">
                  <div className="min-w-0">
                    <CardTitle className="break-words text-base leading-snug">{questionEn}</CardTitle>
                    {questionMy && (
                      <p className="font-myanmar mt-1 break-words text-sm text-muted-foreground">
                        {questionMy}
                      </p>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <Badge variant="outline" aria-label={`Display order ${faqItem.order ?? 0}`}>
                      Order {faqItem.order ?? 0}
                    </Badge>
                    <Badge variant={faqItem.isActive ? 'default' : 'secondary'}>
                      {faqItem.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="min-w-0 space-y-3 px-4 pb-4 pt-0">
                  {answerEn && (
                    <p className="break-words text-sm leading-relaxed text-foreground/80 line-clamp-3">
                      {answerEn}
                    </p>
                  )}
                  {answerMy && (
                    <p className="font-myanmar break-words text-sm text-muted-foreground line-clamp-3">
                      {answerMy}
                    </p>
                  )}
                  <div className="flex gap-2 border-t pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 min-w-11 flex-1"
                      onClick={() => onEdit(faqItem)}
                      aria-label={`Edit FAQ: ${questionEn}`}
                      data-testid={`button-edit-faq-${index}`}
                    >
                      <Edit className="mr-2 h-4 w-4" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 min-w-11 flex-1 text-destructive hover:text-destructive"
                      onClick={() => handleDelete(faqItem.id, questionEn)}
                      aria-label={`Delete FAQ: ${questionEn}`}
                      data-testid={`button-delete-faq-${index}`}
                    >
                      <Trash2 className="mr-2 h-4 w-4" aria-hidden="true" />
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <div className="hidden min-w-0 max-w-full md:block" data-testid="faq-desktop-table">
        <Card className="min-w-0 overflow-hidden">
          <CardContent className="min-w-0 p-0">
            <div className="max-w-full overflow-x-auto" data-testid="faq-table-scroll">
              <table className="w-full min-w-[44rem] divide-y divide-border">
                <caption className="sr-only">Frequently asked questions, sorted by display order</caption>
                <thead className="bg-muted/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Question
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Answer Preview
                  </th>
                  <th 
                    scope="col"
                    aria-sort={sortOrder === 'asc' ? 'ascending' : 'descending'}
                    className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground"
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      className="-ml-3 min-h-11 gap-1 px-3 text-xs font-semibold uppercase tracking-wider"
                      onClick={toggleSort}
                      aria-label={`Sort by display order, currently ${sortOrder === 'asc' ? 'ascending' : 'descending'}`}
                      data-testid="header-order"
                    >
                      Order
                      <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                    </Button>
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {sortedFaqItems.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <HelpCircle className="h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
                        <span className="font-medium">No FAQ items yet</span>
                        <span className="text-sm">Add your first question and answer to get started.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  sortedFaqItems.map((faqItem, index) => {
                    const questionEn = (faqItem.question as any)?.en || 'Question';
                    const questionMy = (faqItem.question as any)?.my || '';
                    const answerEn = (faqItem.answer as any)?.en || '';
                    const answerMy = (faqItem.answer as any)?.my || '';
                    
                    // Create preview of answer (first 100 characters)
                    const answerPreview = answerEn.length > 100 
                      ? answerEn.substring(0, 100) + '...' 
                      : answerEn;
                    
                    return (
                      <tr key={faqItem.id} data-testid={`row-faq-${index}`}>
                        <td className="max-w-[18rem] px-4 py-4">
                          <div className="min-w-0">
                            <div className="break-words text-sm font-medium text-foreground line-clamp-2" data-testid={`text-question-en-${index}`}>
                              {questionEn}
                            </div>
                            <div className="font-myanmar mt-1 break-words text-sm text-muted-foreground line-clamp-2" data-testid={`text-question-my-${index}`}>
                              {questionMy}
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[24rem] px-4 py-4">
                          <div className="min-w-0">
                            <div className="break-words text-sm text-muted-foreground line-clamp-3" data-testid={`text-answer-preview-${index}`}>
                              {answerPreview}
                            </div>
                            {answerMy && (
                              <div className="font-myanmar mt-1 break-words text-sm text-muted-foreground/80 line-clamp-2" data-testid={`text-answer-my-${index}`}>
                                {answerMy.length > 100 ? answerMy.substring(0, 100) + '...' : answerMy}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Badge variant="outline" data-testid={`badge-order-${index}`}>
                            {faqItem.order || 0}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${
                            faqItem.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-100 text-slate-700'
                          }`} data-testid={`badge-status-${index}`}>
                            {faqItem.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right text-sm font-medium">
                          <div className="flex justify-end space-x-2">
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-11 min-w-11"
                              onClick={() => onEdit(faqItem)}
                              aria-label={`Edit FAQ: ${questionEn}`}
                              data-testid={`button-edit-${index}`}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-11 min-w-11 text-destructive hover:text-destructive"
                              onClick={() => handleDelete(faqItem.id, questionEn)}
                              aria-label={`Delete FAQ: ${questionEn}`}
                              data-testid={`button-delete-${index}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
      <p className="sr-only" aria-live="polite" data-testid="faq-sort-announcement">
        FAQs sorted by display order, {sortOrder === 'asc' ? 'ascending' : 'descending'}.
      </p>
    </div>
  );
}