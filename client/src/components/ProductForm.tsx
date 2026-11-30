import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import { insertProductSchema, InsertProduct } from '@shared/schema';
import {
  MAX_PRODUCT_IMAGE_UPLOAD_BYTES,
  MAX_PRODUCT_IMAGE_UPLOAD_FILES,
  MAX_PRODUCT_VIDEO_UPLOAD_BYTES,
  MAX_PRODUCT_VIDEO_UPLOAD_FILES,
} from '@shared/uploadLimits';
import { useToast } from '@/hooks/use-toast';
import { Film, ImageOff, Upload, X } from 'lucide-react';
import { z } from 'zod';
import { useState } from 'react';
import { ObjectUploader } from './ObjectUploader';
import { useCategories } from '@/hooks/useCategories';
import { getVideoPlaybackErrorMessage } from '@/lib/videoPlaybackError';
// Removed Uppy import - now using Supabase storage directly

// Create a form-specific schema that matches our form fields
const productFormSchema = z.object({
  nameEn: z.string().min(1, 'English name is required'),
  nameMy: z.string().min(1, 'Myanmar name is required'),
  descriptionEn: z.string().min(1, 'English description is required'),
  descriptionMy: z.string().min(1, 'Myanmar description is required'),
  quality: z.string().min(1, 'Category is required'),
  specificationsEn: z.string().optional(),
  specificationsMy: z.string().optional(),
  isActive: z.boolean().optional(),
  stockStatus: z.boolean().optional(),
  existingImages: z.array(z.string()).optional(),
});

type ProductFormData = z.infer<typeof productFormSchema>;

interface ProductFormProps {
  initialData?: Partial<ProductFormData>;
  initialVideoUrls?: string[];
  onSubmit: (data: InsertProduct) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}

export function ProductForm({ initialData, initialVideoUrls, onSubmit, onCancel, isSubmitting }: ProductFormProps) {
  const { toast } = useToast();
  const { data: categories = [] } = useCategories();
  const [uploadedImages, setUploadedImages] = useState<string[]>(initialData?.existingImages || []);
  const [videos, setVideos] = useState<string[]>(initialVideoUrls ?? []);
  const [hasUploadedNewVideo, setHasUploadedNewVideo] = useState(false);
  const [isCancelConfirmationOpen, setIsCancelConfirmationOpen] = useState(false);
  const [imageUploadState, setImageUploadState] = useState<"idle" | "uploading" | "failed">("idle");
  const [videoUploadState, setVideoUploadState] = useState<"idle" | "uploading" | "failed">("idle");
  const isUploadingMedia = imageUploadState === "uploading" || videoUploadState === "uploading";
  const hasUploadFailure = imageUploadState === "failed" || videoUploadState === "failed";
  
  const handleSupabaseUploadComplete = async (uploadedUrls: string[]) => {
    try {
      setUploadedImages(prev => [...prev, ...uploadedUrls]);
      
      toast({
        title: "Upload Complete",
        description: `Successfully uploaded ${uploadedUrls.length} image(s) to Supabase storage`,
      });
      
    } catch (error) {
      toast({
        title: "Upload Error",
        description: error instanceof Error ? error.message : "Failed to process uploaded files",
        variant: "destructive",
      });
    }
  };

  const handleVideoUploadComplete = (uploadedUrls: string[]) => {
    setVideos((current) => [...current, ...uploadedUrls]);
    if (uploadedUrls.length > 0) setHasUploadedNewVideo(true);
  };

  const handleCancel = () => {
    if (hasUploadedNewVideo) {
      setIsCancelConfirmationOpen(true);
      return;
    }
    onCancel();
  };
  
  const form = useForm<ProductFormData>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      nameEn: '',
      nameMy: '',
      descriptionEn: '',
      descriptionMy: '',
      quality: 'medium',
      specificationsEn: '',
      specificationsMy: '',
      isActive: true,
      stockStatus: true,
      existingImages: [],
      ...initialData,
    },
  });

  const handleSubmit = async (data: ProductFormData) => {
    if (isUploadingMedia || hasUploadFailure) {
      toast({
        title: "Finish media uploads first",
        description: "Wait for uploads to finish or retry failed files before saving.",
        variant: "destructive",
      });
      return;
    }
    try {
      // Use uploaded images only (no manual URL input)
      const allImages = uploadedImages;
      
      const productData: InsertProduct = {
        name: {
          en: data.nameEn.trim(),
          my: data.nameMy.trim(),
        },
        description: {
          en: data.descriptionEn.trim(),
          my: data.descriptionMy.trim(),
        },
        quality: data.quality,
        images: allImages,
        videos,
        specifications: {
          en: data.specificationsEn ? data.specificationsEn.split('\n').filter(Boolean) : [],
          my: data.specificationsMy ? data.specificationsMy.split('\n').filter(Boolean) : [],
        },
        isActive: data.isActive ?? true,
        stockStatus: data.stockStatus ?? true,
      };
      
      await onSubmit(productData);
      
      toast({
        title: "Success",
        description: initialData ? "Product updated successfully" : "Product created successfully",
      });
      
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Something went wrong",
        variant: "destructive",
      });
    }
  };
  
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    
    try {
      for (const file of Array.from(files)) {
        if (file.size > 20 * 1024 * 1024) { // 20MB limit
          toast({
            title: "Error",
            description: `File ${file.name} is too large. Maximum size is 20MB.`,
            variant: "destructive",
          });
          continue;
        }
        
        // For now, create a temporary URL (in production, upload to object storage)
        const tempUrl = URL.createObjectURL(file);
        setUploadedImages(prev => [...prev, tempUrl]);
        
        toast({
          title: "File uploaded",
          description: `${file.name} has been prepared for upload.`,
        });
      }
    } catch (error) {
      toast({
        title: "Upload Error",
        description: "Failed to process uploaded files",
        variant: "destructive",
      });
    }
  };
  
  const removeUploadedImage = (index: number) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };
  const removeVideo = (index: number) => {
    setVideos((current) => current.filter((_, videoIndex) => videoIndex !== index));
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl">
      <Card className="min-w-0 overflow-hidden rounded-2xl border-border bg-card shadow-sm">
      <CardHeader className="border-b border-border p-4 sm:p-6">
        <CardTitle className="text-xl sm:text-2xl">
          {initialData ? 'Edit Product' : 'Add New Product'}
        </CardTitle>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Keep product details clear and up to date for shoppers.
        </p>
      </CardHeader>
      <CardContent className="min-w-0 p-3 sm:p-6">
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            aria-busy={isSubmitting || isUploadingMedia}
            className="min-w-0 space-y-4 sm:space-y-5"
          >
            {/* Basic Information */}
            <section aria-labelledby="product-form-basic-heading" className="min-w-0 space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
              <div>
                <h3 id="product-form-basic-heading" className="font-semibold">Basic Information</h3>
                <p className="mt-1 text-sm text-muted-foreground">Use the names customers recognize in both languages.</p>
              </div>
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="nameEn"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="leading-relaxed">Product Name (English)</FormLabel>
                    <FormControl>
                      <Input className="h-11 w-full min-w-0 max-w-full" placeholder="Enter English name" {...field} data-testid="input-name-en" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="nameMy"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="font-myanmar leading-relaxed">Product Name (မြန်မာ)</FormLabel>
                    <FormControl>
                      <Input placeholder="မြန်မာအမည်ထည့်ပါ" {...field} className="h-11 w-full min-w-0 max-w-full font-myanmar leading-relaxed" data-testid="input-name-my" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            </section>

            {/* Descriptions */}
            <section aria-labelledby="product-form-descriptions-heading" className="min-w-0 space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
              <div>
                <h3 id="product-form-descriptions-heading" className="font-semibold">Descriptions</h3>
                <p className="mt-1 text-sm text-muted-foreground">Give shoppers a concise, accurate product summary.</p>
              </div>
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="descriptionEn"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="leading-relaxed">Description (English)</FormLabel>
                    <FormControl>
                      <Textarea className="min-h-28 w-full min-w-0 max-w-full resize-y leading-relaxed" placeholder="Enter English description" {...field} data-testid="textarea-description-en" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="descriptionMy"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="font-myanmar leading-relaxed">Description (မြန်မာ)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="မြန်မာဖော်ပြချက်ထည့်ပါ" {...field} className="min-h-28 w-full min-w-0 max-w-full resize-y font-myanmar leading-8" data-testid="textarea-description-my" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            </section>

            {/* Category and Availability */}
            <section aria-labelledby="product-form-category-heading" className="min-w-0 space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
              <div>
                <h3 id="product-form-category-heading" className="font-semibold">Category and Availability</h3>
                <p className="mt-1 text-sm text-muted-foreground">Keep category and stock details current.</p>
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="quality"
              render={({ field }) => (
                <FormItem className="min-w-0 space-y-2">
                  <FormLabel>Category</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger className="h-11 w-full min-w-0">
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {categories.length > 0 ? (
                        categories.map((cat) => (
                          <SelectItem key={cat.slug} value={cat.slug}>{(cat.name as any).en}</SelectItem>
                        ))
                      ) : (
                        <SelectItem value="loading" disabled>Loading categories...</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Stock Status */}
            <FormField
              control={form.control}
              name="stockStatus"
              render={({ field }) => (
                  <FormItem className="flex min-w-0 flex-row items-center justify-between gap-4 rounded-lg border bg-background p-4">
                    <div className="min-w-0 space-y-0.5">
                      <FormLabel className="leading-relaxed">Stock Status</FormLabel>
                    <FormDescription>
                      Mark this product as in stock or out of stock
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-stock-status"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
              </div>
            </section>

            {/* Product Images and Videos */}
            <section aria-labelledby="product-form-media-heading" className="min-w-0 space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
              <div>
                <h3 id="product-form-media-heading" className="font-semibold">Product Images and Videos</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Upload product images. Existing video links are preserved when you update other details.</p>
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="min-w-0 space-y-4">
                  <div className="rounded-xl border-2 border-dashed border-muted-foreground/25 bg-background p-4 sm:p-5">
                    <div className="flex min-w-0 flex-col items-center text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Upload aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <p className="mt-3 font-medium">Upload product images</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        JPG, PNG, GIF, or WebP · up to {MAX_PRODUCT_IMAGE_UPLOAD_BYTES / (1024 * 1024)} MiB per file
                      </p>
                      <ObjectUploader
                        mediaType="image"
                        maxNumberOfFiles={MAX_PRODUCT_IMAGE_UPLOAD_FILES}
                        maxFileSize={MAX_PRODUCT_IMAGE_UPLOAD_BYTES}
                        onComplete={handleSupabaseUploadComplete}
                        onUploadStateChange={setImageUploadState}
                        buttonClassName="mt-4 min-h-11 w-full sm:w-auto"
                      >
                        <Upload aria-hidden="true" className="mr-2 h-4 w-4" />
                        Upload images
                      </ObjectUploader>
                      {imageUploadState === "uploading" && (
                        <p role="status" aria-label="Uploading images" className="mt-3 text-sm text-muted-foreground">Uploading images…</p>
                      )}
                      {imageUploadState === "failed" && (
                        <p role="alert" className="mt-3 text-sm text-destructive">An image upload failed. Retry it before saving.</p>
                      )}
                    </div>
                  </div>

                  {uploadedImages.length > 0 && (
                    <div className="min-w-0 space-y-3">
                      <p className="text-sm font-medium">
                        Product images ({uploadedImages.length})
                      </p>
                      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                        {uploadedImages.map((image, index) => (
                          <ProductImagePreview
                            key={`${image}-${index}`}
                            src={image}
                            index={index}
                            isExisting={initialData?.existingImages?.includes(image) ?? false}
                            onRemove={() => removeUploadedImage(index)}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="min-w-0 space-y-3">
                  <div>
                    <h4 className="text-sm font-semibold">Product videos</h4>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      MOV, MP4 or WebM · stored as MP4 · maximum {MAX_PRODUCT_VIDEO_UPLOAD_BYTES / (1024 * 1024)} MiB per video · one per upload.
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Removing a video only removes it from this product; the stored file is not deleted.
                    </p>
                  </div>
                  <ObjectUploader
                    mediaType="video"
                    maxNumberOfFiles={MAX_PRODUCT_VIDEO_UPLOAD_FILES}
                    maxFileSize={MAX_PRODUCT_VIDEO_UPLOAD_BYTES}
                    onComplete={handleVideoUploadComplete}
                    onUploadStateChange={setVideoUploadState}
                    buttonClassName="min-h-11 w-full sm:w-auto"
                  >
                    <Upload aria-hidden="true" className="mr-2 h-4 w-4" />
                    Upload video
                  </ObjectUploader>
                  {videoUploadState === "uploading" && (
                    <p role="status" aria-label="Uploading video" className="text-sm text-muted-foreground">Uploading video…</p>
                  )}
                  {videoUploadState === "failed" && (
                    <p role="alert" className="text-sm text-destructive">Video upload failed. Your current videos are unchanged; retry before saving.</p>
                  )}
                  {videos.length > 0 ? (
                    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                      {videos.map((videoUrl, index) => (
                        <ProductVideoPreview
                          key={`${videoUrl}-${index}`}
                          src={videoUrl}
                          index={index}
                          onRemove={() => removeVideo(index)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="flex min-h-24 min-w-0 items-center gap-3 rounded-xl border border-dashed border-muted-foreground/30 bg-background p-4 text-sm text-muted-foreground">
                      <Film aria-hidden="true" className="h-5 w-5 shrink-0" />
                      <p>No product videos yet.</p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Specifications */}
            <section aria-labelledby="product-form-specifications-heading" className="min-w-0 space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
              <div>
                <h3 id="product-form-specifications-heading" className="font-semibold">Specifications</h3>
                <p className="mt-1 text-sm text-muted-foreground">Enter one specification per line.</p>
              </div>
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                control={form.control}
                name="specificationsEn"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="leading-relaxed">Specifications (English)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter specifications (one per line)" 
                        {...field}
                        className="min-h-28 w-full min-w-0 max-w-full resize-y leading-relaxed"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="specificationsMy"
                render={({ field }) => (
                  <FormItem className="min-w-0 space-y-2">
                    <FormLabel className="font-myanmar leading-relaxed">Specifications (မြန်မာ)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="စပက်ဖွင့်ခေးရှင်းများထည့်ပါ (တစ်ကြောင်းလျှင် တစ်ခု)" 
                        {...field}
                        className="min-h-28 w-full min-w-0 max-w-full resize-y font-myanmar leading-8"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            </section>

            {/* Action Buttons */}
            <div className="flex min-w-0 flex-col-reverse gap-3 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-end sm:p-5">
              <Button
                type="button"
                variant="outline"
                onClick={handleCancel}
                disabled={isSubmitting || isUploadingMedia}
                className="min-h-11 w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button 
                type="submit"
                disabled={isSubmitting || isUploadingMedia || hasUploadFailure}
                data-testid="button-create-product"
                className="min-h-11 w-full sm:w-auto"
              >
                <span aria-live="polite" aria-atomic="true">
                  {isSubmitting ? 'Saving...' : (initialData ? 'Update Product' : 'Create Product')}
                </span>
              </Button>
            </div>
          </form>
        </Form>
        <AlertDialog open={isCancelConfirmationOpen} onOpenChange={setIsCancelConfirmationOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave without saving this product?</AlertDialogTitle>
              <AlertDialogDescription>
                A newly uploaded video is already stored. If you leave now, it will not be linked to this product, and the stored file will remain in storage. It will not be deleted automatically.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep editing</AlertDialogCancel>
              <AlertDialogAction onClick={onCancel}>Leave without saving</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
      </Card>
    </div>
  );
}

function ProductImagePreview({
  src,
  index,
  isExisting,
  onRemove,
}: {
  src: string;
  index: number;
  isExisting: boolean;
  onRemove: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="group relative min-w-0">
      {failed ? (
        <div
          role="img"
          aria-label={`Image ${index + 1} preview unavailable`}
          className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border bg-muted px-2 text-center text-xs text-muted-foreground"
        >
          <ImageOff aria-hidden="true" className="h-5 w-5" />
          Preview unavailable
        </div>
      ) : (
        <img
          src={src}
          alt={`${isExisting ? 'Existing' : 'Uploaded'} product image ${index + 1}`}
          onError={() => setFailed(true)}
          className="aspect-square w-full rounded-xl border bg-muted object-cover"
        />
      )}
      {isExisting && (
        <Badge className="absolute left-2 top-2 max-w-[calc(100%-3.5rem)] truncate text-[10px]">
          Existing
        </Badge>
      )}
      <Button
        type="button"
        variant="destructive"
        size="icon"
        aria-label={`Remove image ${index + 1}`}
        onClick={onRemove}
        className="absolute right-2 top-2 h-11 w-11 rounded-full shadow-md focus-visible:ring-2"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}

function ProductVideoPreview({
  src,
  index,
  onRemove,
}: {
  src: string;
  index: number;
  onRemove: () => void;
}) {
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [previewAttempt, setPreviewAttempt] = useState(0);
  const [aspectRatio, setAspectRatio] = useState(16 / 9);

  return (
    <div className="min-w-0" data-testid={`existing-video-preview-${index}`}>
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">Video {index + 1}</p>
        <Button
          type="button"
          variant="destructive"
          size="icon"
          aria-label={`Remove video ${index + 1}`}
          onClick={onRemove}
          className="h-11 w-11 shrink-0 rounded-full shadow-sm focus-visible:ring-2"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
      {playbackError ? (
        <div
          role="alert"
          aria-label={`Saved product video ${index + 1} preview unavailable`}
          className="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-xl border bg-muted p-3 text-center text-xs text-muted-foreground"
        >
          <Film aria-hidden="true" className="h-5 w-5 shrink-0" />
          <p>{playbackError}</p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setPlaybackError(null);
              setPreviewAttempt((attempt) => attempt + 1);
            }}
          >
            Retry video
          </Button>
          <a href={src} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">
            Open video in a new tab
          </a>
        </div>
      ) : (
        <div
          className="relative mx-auto w-full min-w-0 overflow-hidden rounded-xl border bg-black"
          style={{ aspectRatio, maxWidth: `${440 * aspectRatio}px` }}
        >
          <video
            key={previewAttempt}
            src={src}
            controls
            controlsList="nodownload"
            preload="metadata"
            playsInline
            aria-label={`Saved product video ${index + 1}`}
            onLoadedMetadata={(event) => {
              const { videoWidth, videoHeight } = event.currentTarget;
              if (videoWidth > 0 && videoHeight > 0) setAspectRatio(videoWidth / videoHeight);
            }}
            onError={(event) => setPlaybackError(getVideoPlaybackErrorMessage(src, event.currentTarget.error?.code))}
            className="absolute inset-0 h-full w-full object-contain"
            data-testid={`video-preview-${index}`}
          >
            Your browser does not support the video tag.
          </video>
        </div>
      )}
      <p className="mt-2 break-all text-xs leading-relaxed text-muted-foreground">
        Removing this video removes its product link only.
      </p>
    </div>
  );
}
