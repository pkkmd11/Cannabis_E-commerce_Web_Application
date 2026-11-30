import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Upload } from "lucide-react";
import { fitDimensionsWithinLimit } from "@/lib/shareImage";
import { throwIfResNotOk } from "@/lib/queryClient";

// Image optimization utilities
const MAX_DIMENSION = 2048; // 2048x2048 for optimal e-commerce display
const COMPRESSION_QUALITY = 0.85; // 85% quality for good balance
const TARGET_FILE_SIZE = 300 * 1024; // 300KB target

// Upload retry configuration
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000; // 1 second delay between retries

// Helper function to check if an error is retryable
function isRetryableError(error: any): boolean {
  const errorMessage = error?.message?.toLowerCase() || '';
  const errorStatus = error?.status || error?.statusCode;
  
  if ([400, 408, 413, 415, 422].includes(errorStatus)) return false;
  // Retry on timeout, network, and connection errors
  return (
    errorMessage.includes('timeout') ||
    errorMessage.includes('timed out') ||
    errorMessage.includes('network') ||
    errorMessage.includes('connection') ||
    errorStatus === 544 || // Supabase timeout status
    errorStatus === 503 || // Service unavailable
    errorStatus === 504 || // Gateway timeout
    errorStatus === 429 || // Upload capacity is temporarily busy
    errorStatus === 500    // Storage failure may be temporary
  );
}

// Helper function to delay execution
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getSafeUploadError(error: unknown, mediaType: "image" | "video"): string {
  const status = typeof error === "object" && error !== null && "status" in error
    ? (error as { status?: number }).status
    : undefined;
  if (status === 401) return "Your admin session expired. Sign in and try again.";
  if (status === 415) {
    return mediaType === "video"
      ? "Unsupported video format. Select a MOV, MP4 or WebM file."
      : "Unsupported image format. Select a JPEG, PNG, GIF or WebP file.";
  }
  if (status === 408) return "Video conversion took too long. Try a shorter video.";
  if (status === 422) return "The video could not be converted. Check the file and try again.";
  if (status === 413 || status === 400) return "The file was rejected. Check its format and size.";
  if (status === 429) return "Uploads are busy. Wait a moment and try again.";
  return "Upload failed. Check your connection and try again.";
}

function compressImage(
  file: File,
  preserveAspectRatio = false,
  onImageDimensions?: (dimensions: { width: number; height: number }) => void,
): Promise<{ blob: Blob; originalSize: number; compressedSize: number; dimensions: string }> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      onImageDimensions?.({ width: img.width, height: img.height });

      if (preserveAspectRatio) {
        const { width, height } = fitDimensionsWithinLimit(
          img.width,
          img.height,
          MAX_DIMENSION,
        );
        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);

        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Failed to compress image'));
            return;
          }

          const compressedSize = blob.size;
          const dimensions = `${width}x${height}px`;
          if (compressedSize > TARGET_FILE_SIZE) {
            canvas.toBlob((smallerBlob) => {
              if (!smallerBlob) {
                reject(new Error('Failed to compress image'));
                return;
              }
              resolve({
                blob: smallerBlob,
                originalSize: file.size,
                compressedSize: smallerBlob.size,
                dimensions,
              });
            }, 'image/jpeg', Math.max(0.5, COMPRESSION_QUALITY - 0.1));
          } else {
            resolve({
              blob,
              originalSize: file.size,
              compressedSize,
              dimensions,
            });
          }
        }, 'image/jpeg', COMPRESSION_QUALITY);
        return;
      }

      // Calculate optimal dimensions (square aspect ratio)
      let { width, height } = img;
      const originalSize = file.size;
      
      // Resize to fit within MAX_DIMENSION while maintaining aspect ratio
      if (width > height) {
        if (width > MAX_DIMENSION) {
          height = (height * MAX_DIMENSION) / width;
          width = MAX_DIMENSION;
        }
      } else {
        if (height > MAX_DIMENSION) {
          width = (width * MAX_DIMENSION) / height;
          height = MAX_DIMENSION;
        }
      }
      
      // For e-commerce, we want square images - crop to square
      const size = Math.min(width, height);
      canvas.width = size;
      canvas.height = size;
      
      // Draw image centered and cropped to square
      const offsetX = (img.width - size) / 2;
      const offsetY = (img.height - size) / 2;
      
      ctx?.drawImage(img, offsetX, offsetY, size, size, 0, 0, size, size);
      
      // Try different quality levels to hit target file size
      let quality = COMPRESSION_QUALITY;
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to compress image'));
          return;
        }
        
        const compressedSize = blob.size;
        const dimensions = `${size}x${size}px`;
        
        // If still too large, try lower quality
        if (compressedSize > TARGET_FILE_SIZE && quality > 0.5) {
          quality = Math.max(0.5, quality - 0.1);
          canvas.toBlob((newBlob) => {
            if (!newBlob) {
              reject(new Error('Failed to compress image'));
              return;
            }
            resolve({
              blob: newBlob,
              originalSize,
              compressedSize: newBlob.size,
              dimensions
            });
          }, 'image/jpeg', quality);
        } else {
          resolve({
            blob,
            originalSize,
            compressedSize,
            dimensions
          });
        }
      }, 'image/jpeg', quality);
    };
    
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = URL.createObjectURL(file);
  });
}

interface ObjectUploaderProps {
  mediaType?: "image" | "video";
  maxNumberOfFiles?: number;
  maxFileSize?: number;
  onComplete?: (uploadedUrls: string[]) => void;
  onUploadStateChange?: (state: "idle" | "uploading" | "failed") => void;
  onImageDimensions?: (dimensions: { width: number; height: number }) => void;
  preserveAspectRatio?: boolean;
  buttonClassName?: string;
  children: ReactNode;
}

/** Uploads selected images or videos through the authenticated application upload route. */
export function ObjectUploader({
  mediaType = "image",
  maxNumberOfFiles = 1,
  maxFileSize = 8 * 1024 * 1024,
  onComplete,
  onUploadStateChange,
  onImageDimensions,
  preserveAspectRatio = false,
  buttonClassName,
  children,
}: ObjectUploaderProps) {
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = `upload-${mediaType}-${useId().replace(/:/g, "")}`;
  const { toast } = useToast();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    if (files.length > maxNumberOfFiles) {
      onUploadStateChange?.("failed");
      toast({
        title: "Too many files",
        description: `Select no more than ${maxNumberOfFiles} ${mediaType === "video" ? "video" : "image"} file(s) at a time.`,
        variant: "destructive",
      });
      event.target.value = "";
      return;
    }

    setIsUploading(true);
    onUploadStateChange?.("uploading");

    try {
      const uploadedUrls: string[] = [];
      let hadFailures = false;

      for (const file of files) {
        // Check file size
        if (file.size > maxFileSize) {
          hadFailures = true;
          toast({
            title: "File too large",
            description: `${file.name} exceeds the ${Math.round(maxFileSize / (1024 * 1024))} MiB ${mediaType} limit`,
            variant: "destructive",
          });
          continue;
        }

        const extensionMimeTypes: Record<string, string> = {
          mov: "video/quicktime",
          mp4: "video/mp4",
          webm: "video/webm",
        };
        const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
        const acceptedVideoTypes = ["video/mp4", "video/webm", "video/quicktime", "video/x-quicktime"];
        const inferredVideoType = acceptedVideoTypes.includes(file.type)
          ? file.type
          : (!file.type || file.type === "application/octet-stream")
            ? extensionMimeTypes[extension]
            : undefined;
        const acceptedImageTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
        if (mediaType === "video" ? !inferredVideoType : !acceptedImageTypes.includes(file.type)) {
          hadFailures = true;
          toast({
            title: "Invalid file type",
            description: mediaType === "video"
              ? `${file.name} must be a MOV, MP4 or WebM video`
              : `${file.name} must be a JPEG, PNG, GIF or WebP image`,
            variant: "destructive",
          });
          continue;
        }

        let fileToUpload: File | Blob = file;
        let uploadFileName = file.name;
        let optimizationMessage = '';

        // Some mobile browsers leave the MIME type blank for MOV files. Infer from
        // the extension; the server still validates the actual container signature.
        if (mediaType === "video" && inferredVideoType && file.type !== inferredVideoType) {
          fileToUpload = new File([file], file.name, { type: inferredVideoType });
        }

        // Optimize images automatically
        if (mediaType === "image") {
          try {
            toast({
              title: "Optimizing image...",
              description: `Processing ${file.name} for best web performance`,
            });

            const { blob, originalSize, compressedSize, dimensions } = await compressImage(
              file,
              preserveAspectRatio,
              onImageDimensions,
            );
            fileToUpload = blob;
            uploadFileName = file.name.replace(/\.(jpg|jpeg|png|gif|webp)$/i, '.jpg'); // Convert to JPEG
            
            const savingsPercent = Math.round(((originalSize - compressedSize) / originalSize) * 100);
            optimizationMessage = `Optimized: ${formatFileSize(originalSize)} → ${formatFileSize(compressedSize)} (${savingsPercent}% smaller, ${dimensions})`;
            
            toast({
              title: "Image optimized!",
              description: optimizationMessage,
              duration: 3000,
            });
          } catch (compressionError) {
            toast({
              title: "Optimization failed",
              description: `Using original image for ${file.name}`,
            });
            // Continue with original file if compression fails
          }
        }

        // Upload to R2 via backend API with retry logic
        let attemptCount = 0;
        let uploadSuccess = false;
        
        // Retry loop for uploads
        while (attemptCount < MAX_RETRY_ATTEMPTS && !uploadSuccess) {
          attemptCount++;
          
          try {
            const formData = new FormData();
            formData.append('files', fileToUpload, uploadFileName);

            const response = await fetch('/api/upload', {
              method: 'POST',
              headers: mediaType === "video" ? { "X-Upload-Kind": "video" } : undefined,
              credentials: 'include',
              body: formData,
            });

            await throwIfResNotOk(response);

            const result = await response.json();
            
            if (result.urls && result.urls.length > 0) {
              uploadedUrls.push(...result.urls);
              uploadSuccess = true;
            } else {
              throw new Error('No URLs returned from upload');
            }
          } catch (error: any) {
            const shouldRetry = mediaType === "video" ? isRetryableError(error) : true;
            if (attemptCount < MAX_RETRY_ATTEMPTS && shouldRetry) {
              toast({
                title: "Upload retry",
                description: `Connection issue detected. Retrying ${file.name} (attempt ${attemptCount + 1}/${MAX_RETRY_ATTEMPTS})...`,
              });
              await delay(RETRY_DELAY_MS * attemptCount);
            } else {
              hadFailures = true;
              toast({
                title: "Upload failed",
                description: getSafeUploadError(error, mediaType),
                variant: "destructive",
              });
            }
          }
        }

        if (!uploadSuccess) hadFailures = true;
      }

      if (uploadedUrls.length > 0) {
        toast({
          title: "Upload successful!",
          description: `Uploaded ${uploadedUrls.length} ${mediaType} ${uploadedUrls.length === 1 ? "file" : "files"} to storage`,
        });
        onComplete?.(uploadedUrls);
      }
      onUploadStateChange?.(hadFailures || uploadedUrls.length === 0 ? "failed" : "idle");
    } catch (error) {
      onUploadStateChange?.("failed");
      toast({
        title: "Upload error",
        description: getSafeUploadError(error, mediaType),
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      // Reset the input
      event.target.value = '';
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple={mediaType === "image"}
        accept={mediaType === "video" ? "video/quicktime,.mov,video/mp4,video/webm" : "image/jpeg,image/png,image/gif,image/webp"}
        onChange={handleFileSelect}
        aria-label={`Select product ${mediaType} files`}
        data-testid={`input-upload-${mediaType}`}
        className="sr-only"
        tabIndex={-1}
      />
      <Button 
        type="button" 
        onClick={() => inputRef.current?.click()}
        className={buttonClassName}
        data-testid={mediaType === "video" ? "button-upload-video" : "button-upload-files"}
        disabled={isUploading}
      >
        {isUploading ? (
          <>
            <Upload className="w-4 h-4 mr-2 animate-spin" />
            Uploading...
          </>
        ) : (
          children
        )}
      </Button>
    </div>
  );
}