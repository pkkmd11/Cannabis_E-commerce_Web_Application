import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { ContactInfo, InsertContactInfo } from '@shared/schema';
import { z } from 'zod';
import { Save, Upload, X, MessageCircle, Phone, Facebook, ExternalLink, QrCode } from 'lucide-react';
import { ObjectUploader } from './ObjectUploader';

const contactFormSchema = z.object({
  url: z.string().url('Please enter a valid URL'),
  isActive: z.boolean(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

interface ContactManagementProps {
  contactInfo: ContactInfo[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onUpdate: (platform: string, data: Partial<InsertContactInfo>) => Promise<void>;
  isUpdating?: boolean;
}

interface PlatformConfig {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
  urlLabel: string;
  placeholder: string;
}

const PLATFORMS: PlatformConfig[] = [
  {
    id: 'telegram',
    name: 'Telegram',
    icon: <MessageCircle className="w-5 h-5" />,
    color: 'bg-blue-500',
    urlLabel: 'Telegram Link',
    placeholder: 'https://t.me/yourusername'
  },
  {
    id: 'messenger',
    name: 'Messenger',
    icon: <Facebook className="w-5 h-5" />,
    color: 'bg-blue-600',
    urlLabel: 'Messenger Link',
    placeholder: 'https://m.me/yourpage'
  },
  {
    id: 'line',
    name: 'Line',
    icon: <MessageCircle className="w-5 h-5" />,
    color: 'bg-green-500',
    urlLabel: 'Line Link',
    placeholder: 'https://line.me/ti/p/~username'
  }
];

function getSafeExternalHref(value?: string) {
  if (!value) return null;

  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function ContactManagement({ contactInfo, isLoading, isError, onRetry, onUpdate, isUpdating }: ContactManagementProps) {
  const { toast } = useToast();
  const [editingPlatform, setEditingPlatform] = useState<string | null>(null);
  const [uploadingQR, setUploadingQR] = useState<string | null>(null);
  const [brokenQrCodes, setBrokenQrCodes] = useState<Record<string, boolean>>({});

  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      url: '',
      isActive: true,
    },
  });

  const getContactForPlatform = (platform: string) => {
    return contactInfo.find(contact => contact.platform === platform);
  };

  const handleEdit = (platform: string) => {
    const contact = getContactForPlatform(platform);
    if (contact) {
      form.reset({
        url: contact.url,
        isActive: contact.isActive ?? true,
      });
    } else {
      form.reset({
        url: '',
        isActive: true,
      });
    }
    setEditingPlatform(platform);
  };

  const handleCancel = () => {
    setEditingPlatform(null);
    form.reset();
  };

  const handleSubmit = async (formData: ContactFormData) => {
    if (!editingPlatform) return;

    try {
      const contactData: Partial<InsertContactInfo> = {
        platform: editingPlatform,
        url: formData.url,
        isActive: formData.isActive,
      };

      await onUpdate(editingPlatform, contactData);
      setEditingPlatform(null);
      form.reset();
      
      toast({
        title: "Contact Updated",
        description: `${PLATFORMS.find(p => p.id === editingPlatform)?.name} contact information has been updated successfully`,
      });
    } catch (error) {
      toast({
        title: "Update Error",
        description: error instanceof Error ? error.message : "Failed to update contact information",
        variant: "destructive",
      });
    }
  };

  const handleQRUploadComplete = async (platform: string, uploadedUrls: string[]) => {
    if (uploadedUrls.length > 0) {
      const qrCodeUrl = uploadedUrls[0]; // Take the first uploaded image
      
      try {
        onUpdate(platform, { qrCode: qrCodeUrl });
        setUploadingQR(null);
        
        toast({
          title: "QR Code Updated",
          description: `QR code for ${PLATFORMS.find(p => p.id === platform)?.name} has been updated`,
        });
      } catch (error) {
        toast({
          title: "Update Error",
          description: error instanceof Error ? error.message : "Failed to update QR code",
          variant: "destructive",
        });
      }
    }
  };

  if (isLoading) {
    return (
      <div className="admin-management min-w-0 space-y-5" data-testid="page-contact-management">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Contact Management</h2>
          <p className="mt-1 text-sm text-muted-foreground">Manage your messaging platform links and QR codes.</p>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3" role="status" aria-live="polite" data-testid="contact-loading">
          {PLATFORMS.map((platform) => (
            <Card key={platform.id} aria-hidden="true" className="min-w-0">
              <CardContent className="space-y-4 p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 animate-pulse rounded-xl bg-muted" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
                  </div>
                </div>
                <div className="h-10 w-full animate-pulse rounded bg-muted" />
                <div className="h-28 w-full animate-pulse rounded bg-muted" />
                <div className="h-11 w-full animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="admin-management min-w-0 space-y-5" data-testid="page-contact-management">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Contact Management</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your messaging platform links and QR codes for customer contact.
        </p>
      </div>

      {isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-5" role="alert" data-testid="contact-error">
          <p className="font-medium">Contact information could not be loaded.</p>
          <p className="mt-1 text-sm text-muted-foreground">Check your connection and try again.</p>
          <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={onRetry}>Retry</Button>
        </div>
      )}

      {!isError && <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3" data-testid="contact-grid">
        {PLATFORMS.map((platform) => {
          const contact = getContactForPlatform(platform.id);
          const isEditing = editingPlatform === platform.id;
          const qrPreviewFailed = brokenQrCodes[platform.id] ?? false;
          const contactHref = getSafeExternalHref(contact?.url);

          return (
            <Card key={platform.id} className="relative min-w-0 overflow-hidden" data-testid={`contact-card-${platform.id}`}>
              <CardHeader className="min-w-0 pb-3">
                <CardTitle className="flex items-center gap-3">
                  <div className={`shrink-0 rounded-xl p-2 text-white ${platform.color}`}>
                    <span aria-hidden="true">{platform.icon}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{platform.name}</div>
                    <Badge variant={contact?.isActive ? 'default' : 'secondary'} className="mt-1" data-testid={`badge-contact-status-${platform.id}`}>
                      {contact?.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 space-y-4">
                {isEditing ? (
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="url"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{platform.urlLabel}</FormLabel>
                            <FormControl>
                              <Input
                                placeholder={platform.placeholder}
                                className="h-11 w-full min-w-0 max-w-full"
                                data-testid={`input-url-${platform.id}`}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                            <div className="space-y-0.5">
                              <FormLabel className="text-sm">Active</FormLabel>
                              <div className="text-xs text-muted-foreground">
                                Show this contact option
                              </div>
                            </div>
                            <FormControl>
                              <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid={`switch-active-${platform.id}`}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <Button
                          type="submit"
                          className="min-h-11 w-full sm:w-auto"
                          disabled={isUpdating}
                          data-testid={`button-save-${platform.id}`}
                        >
                          <Save className="w-4 h-4 mr-1" />
                          {isUpdating ? 'Saving...' : 'Save'}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 w-full sm:w-auto"
                          onClick={handleCancel}
                          data-testid={`button-cancel-${platform.id}`}
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </div>
                    </form>
                  </Form>
                ) : (
                    <div className="min-w-0 space-y-4">
                    <div>
                      <div className="text-sm font-medium text-muted-foreground mb-1">Current Link</div>
                        <div className="flex min-w-0 items-start gap-2">
                          <div className="min-w-0 flex-1 break-words text-sm [overflow-wrap:anywhere]" data-testid={`text-url-${platform.id}`}>
                          {contact?.url || 'No link set'}
                        </div>
                        {contactHref && (
                            <a
                              href={contactHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                              aria-label={`Open ${platform.name} contact link in a new tab`}
                              data-testid={`button-open-${platform.id}`}
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </a>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="text-sm font-medium text-muted-foreground mb-2">QR Code</div>
                        {contact?.qrCode && !qrPreviewFailed ? (
                          <div className="relative min-w-0">
                          <img 
                            src={contact.qrCode} 
                            alt={`${platform.name} QR Code`}
                              className="h-28 w-28 max-w-full rounded-lg border object-contain p-1"
                              onError={() => setBrokenQrCodes((previous) => ({ ...previous, [platform.id]: true }))}
                              onLoad={() => setBrokenQrCodes((previous) => ({ ...previous, [platform.id]: false }))}
                            data-testid={`img-qr-${platform.id}`}
                          />
                          <Button
                            variant="outline"
                            className="mt-2 min-h-11 w-full"
                            onClick={() => setUploadingQR(platform.id)}
                            data-testid={`button-change-qr-${platform.id}`}
                          >
                            <QrCode className="w-4 h-4 mr-1" />
                            Change QR Code
                          </Button>
                        </div>
                      ) : (
                          <div className="space-y-2">
                            {contact?.qrCode && qrPreviewFailed && (
                              <div className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 p-3 text-center text-sm text-muted-foreground" role="status" data-testid={`qr-fallback-${platform.id}`}>
                                <QrCode className="h-6 w-6" aria-hidden="true" />
                                <span>QR preview unavailable</span>
                              </div>
                            )}
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-11 w-full"
                              onClick={() => setUploadingQR(platform.id)}
                              data-testid={`button-upload-qr-${platform.id}`}
                            >
                              <Upload className="mr-1 h-4 w-4" aria-hidden="true" />
                              {contact?.qrCode ? 'Replace QR Code' : 'Upload QR Code'}
                            </Button>
                          </div>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 w-full"
                      onClick={() => handleEdit(platform.id)}
                      data-testid={`button-edit-${platform.id}`}
                    >
                      Edit {platform.name}
                    </Button>
                  </div>
                )}
              </CardContent>

              {uploadingQR === platform.id && (
                <div className="absolute inset-0 bg-background/95 backdrop-blur-sm rounded-lg p-4 flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="font-semibold">Upload QR Code for {platform.name}</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setUploadingQR(null)}
                      data-testid={`button-close-upload-${platform.id}`}
                      aria-label={`Close ${platform.name} QR uploader`}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                  <ObjectUploader
                    maxNumberOfFiles={1}
                    onComplete={(urls: string[]) => handleQRUploadComplete(platform.id, urls)}
                  >
                    <div className="text-center">
                      <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        Click to upload QR code image
                      </p>
                    </div>
                  </ObjectUploader>
                </div>
              )}
            </Card>
          );
        })}
      </div>}
    </div>
  );
}