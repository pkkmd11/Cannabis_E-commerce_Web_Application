import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { X, ChevronLeft, ChevronRight, MessageCircle, Share2 } from 'lucide-react';
import { SiTelegram, SiMessenger, SiLine, SiWhatsapp } from 'react-icons/si';
import { Product } from '@shared/schema';
import { Language } from '@/types';
import { useContactInfo } from '@/hooks/useContacts';
import { useCategories } from '@/hooks/useCategories';
import { trackEvent } from '@/lib/analytics';
import { useToast } from '@/hooks/use-toast';
import { getVideoPlaybackErrorMessage } from '@/lib/videoPlaybackError';

const BADGE_COLORS = [
  'bg-emerald-600 text-white',
  'bg-blue-600 text-white',
  'bg-purple-600 text-white',
  'bg-amber-600 text-white',
  'bg-rose-600 text-white',
  'bg-teal-600 text-white',
  'bg-indigo-600 text-white',
  'bg-orange-600 text-white',
];

function getCategoryBadgeClass(slug: string, className: string | null | undefined): string {
  if (className) return className;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = slug.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length];
}

interface ProductDetailModalProps {
  product: Product | null;
  language: Language;
  isOpen: boolean;
  onClose: () => void;
}

export function ProductDetailModal({ product, language, isOpen, onClose }: ProductDetailModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [videoPlaybackError, setVideoPlaybackError] = useState<{ index: number; message: string } | null>(null);
  const { data: contactInfo = [] } = useContactInfo();
  const { data: categories = [] } = useCategories();
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen) {
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';
      document.body.style.overflow = 'hidden';
      
      return () => {
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        document.body.style.overflow = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isOpen]);

  if (!product) return null;

  const name = (product.name as any)?.[language] || 'Product Name';
  const description = (product.description as any)?.[language] || 'Product Description';
  const specifications = (product.specifications as any)?.[language] || [];
  
  const qualityTier = categories.find(cat => cat.slug === product.quality);
  const qualityLabel = qualityTier ? (qualityTier.name as any)[language] : product.quality;
  
  // Combine images and videos into a single media array
  const images = product.images || [];
  const videos = product.videos || [];
  const mediaItems = [...images, ...videos].filter(Boolean);
  
  const nextImage = () => {
    setVideoPlaybackError(null);
    setCurrentImageIndex((prev) => (prev + 1) % mediaItems.length);
  };
  
  const prevImage = () => {
    setVideoPlaybackError(null);
    setCurrentImageIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length);
  };
  
  // Helper function to check if a URL is a video
  const isVideoUrl = (url: string | undefined) => {
    if (!url) return false;
    return url.match(/\.(mp4|webm|ogg|mov)$/i) !== null;
  };

  const generateContactMessage = () => {
    const productName = (product.name as any)?.en || 'Product';
    return encodeURIComponent(`I'm interested in ${productName}`);
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/products/${encodeURIComponent(product.id)}`;
    const shareTitle = (product.name as any)?.en || 'Product';
    const shareText = (product.description as any)?.en || '';

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url });
        return;
      } catch (error) {
        if ((error as Error).name === 'AbortError') return;
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const input = document.createElement('textarea');
        input.value = url;
        input.setAttribute('readonly', '');
        input.style.position = 'absolute';
        input.style.left = '-9999px';
        document.body.appendChild(input);
        input.select();
        const copied = document.execCommand('copy');
        input.remove();
        if (!copied) throw new Error('Copy failed');
      }
      toast({ title: 'Product link copied', description: url });
    } catch {
      toast({
        title: 'Unable to copy link',
        description: 'You can copy the product URL from your browser address bar.',
        variant: 'destructive',
      });
    }
  };

  const getContactUrl = (contact: any) => {
    if (!contact.url) return '#';
    
    const message = generateContactMessage();
    const baseUrl = contact.url;
    
    // Add message parameter for platforms that support it
    if (contact.platform === 'telegram' && baseUrl.includes('t.me')) {
      return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}text=${message}`;
    } else if (contact.platform === 'whatsapp' && baseUrl.includes('wa.me')) {
      return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}text=${message}`;
    }
    
    return baseUrl;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-full max-h-[90vh] p-0 overflow-hidden" aria-describedby="product-description">
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <div className="flex flex-col md:flex-row h-full">
          {/* Media Gallery (Images and Videos) */}
          <div className="md:w-1/2 bg-gray-100 relative">
            <div className="h-80 md:h-full flex items-center justify-center p-4">
              {mediaItems.length > 0 && (
                <>
                  {isVideoUrl(mediaItems[currentImageIndex]) ? (
                    <div className="relative flex max-h-full max-w-full flex-col items-center">
                      <video
                        src={mediaItems[currentImageIndex]}
                        className="max-h-80 max-w-full object-contain md:max-h-[70vh]"
                        controls
                        controlsList="nodownload"
                        preload="metadata"
                        playsInline
                        aria-label={`${name} video ${currentImageIndex + 1}`}
                        onError={(event) => setVideoPlaybackError({
                          index: currentImageIndex,
                          message: getVideoPlaybackErrorMessage(
                            mediaItems[currentImageIndex],
                            event.currentTarget.error?.code,
                          ),
                        })}
                        data-testid={`video-player-${currentImageIndex}`}
                      >
                        Your browser does not support the video tag.
                      </video>
                      {videoPlaybackError?.index === currentImageIndex && (
                        <p role="alert" className="mt-2 max-w-full text-center text-sm text-destructive">
                          {videoPlaybackError.message}
                        </p>
                      )}
                    </div>
                  ) : (
                    <img
                      src={mediaItems[currentImageIndex]}
                      alt={`${name} - Media ${currentImageIndex + 1}`}
                      className="max-w-full max-h-full object-contain md:w-full md:h-full md:object-cover"
                      data-testid={`image-viewer-${currentImageIndex}`}
                    />
                  )}
                  
                  {mediaItems.length > 1 && (
                    <>
                      <Button
                        variant="outline"
                        size="icon"
                        className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                        onClick={prevImage}
                        data-testid="button-prev-media"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="icon"
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                        onClick={nextImage}
                        data-testid="button-next-media"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                      
                      {/* Media indicators */}
                      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex space-x-2">
                        {mediaItems.map((_, index) => (
                          <div
                            key={index}
                            className={`w-2 h-2 rounded-full transition-all ${
                              index === currentImageIndex 
                                ? 'bg-white' 
                                : 'bg-white/50'
                            }`}
                            data-testid={`indicator-${index}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            
            <Button
              variant="outline"
              size="icon"
              className="absolute top-2 right-2 md:top-4 md:right-4 bg-white/80 hover:bg-white z-10"
              onClick={onClose}
              data-testid="button-close-modal"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* Product Details */}
          <div 
            className="md:w-1/2 p-6 pb-8 overflow-y-auto max-h-[calc(90vh-20rem)] md:max-h-full overscroll-contain"
            style={{ 
              WebkitOverflowScrolling: 'touch',
              touchAction: 'pan-y'
            }}
          >
            <div className="mb-4">
              <Badge className={getCategoryBadgeClass(product.quality, qualityTier?.className)}>
                {qualityLabel}
              </Badge>
            </div>
            
            <div className="mb-4 flex items-start justify-between gap-3">
              <h2 className="text-2xl font-bold">{name}</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleShare}
                aria-label="Share product"
                data-testid="button-share-product"
              >
                <Share2 className="h-4 w-4" />
                <span>Share</span>
              </Button>
            </div>
            <p className={`text-muted-foreground mb-6 ${
              language === 'my' ? 'font-myanmar' : ''
            }`}>
              {description}
            </p>
            
            {specifications.length > 0 && (
              <div className="mb-6">
                <h4 className="font-medium mb-2">Specifications</h4>
                <ul className="text-muted-foreground text-sm space-y-1">
                  {specifications.map((spec: string, index: number) => (
                    <li key={index} className={language === 'my' ? 'font-myanmar' : ''}>
                      • {spec}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Contact Action Buttons */}
            <div className="space-y-3">
              <h4 className="font-medium">Contact to Order</h4>
              <div className="grid grid-cols-1 gap-2">
                {contactInfo.filter(contact => contact.isActive && contact.url).map((contact) => {
                  const getPlatformConfig = () => {
                    switch(contact.platform) {
                      case 'telegram':
                        return { name: 'Telegram', icon: SiTelegram, color: 'bg-blue-500' };
                      case 'whatsapp':
                        return { name: 'WhatsApp', icon: SiWhatsapp, color: 'bg-green-500' };
                      case 'messenger':
                        return { name: 'Messenger', icon: SiMessenger, color: 'bg-blue-600' };
                      case 'line':
                        return { name: 'Line', icon: SiLine, color: 'bg-green-500' };
                      default:
                        return { name: contact.platform, icon: MessageCircle, color: 'bg-gray-500' };
                    }
                  };
                  const platformConfig = getPlatformConfig();
                  const IconComponent = platformConfig.icon;
                  
                  return (
                    <Button
                      key={contact.id}
                      asChild
                      className={`${platformConfig.color} hover:opacity-90 text-white font-myanmar`}
                    >
                      <a
                        href={getContactUrl(contact)}
                        onClick={() => trackEvent('order_contact_clicked', {
                          platform: contact.platform,
                          location: 'product_detail',
                          product_id: product.id,
                          category: product.quality,
                          language,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-center space-x-2"
                      >
                        <IconComponent className="w-5 h-5" />
                        <span>Order တင်ရန်နှိပ်ပါ</span>
                      </a>
                    </Button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
