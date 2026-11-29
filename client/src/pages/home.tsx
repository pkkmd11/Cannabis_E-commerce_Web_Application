import { useMemo, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { SiTelegram, SiMessenger, SiLine } from 'react-icons/si';
import { MessageCircle, Search } from 'lucide-react';
import { Footer } from '@/components/Footer';
import { ProductCard } from '@/components/ProductCard';
import { ProductDetailModal } from '@/components/ProductDetailModal';
import { useProducts, useProduct } from '@/hooks/useProducts';
import { useFaqItems } from '@/hooks/useFaq';
import { useContactInfo } from '@/hooks/useContacts';
import { Language } from '@/types';
import { useCategories } from '@/hooks/useCategories';
import { trackEvent } from '@/lib/analytics';
import { BrandCard } from '@/components/BrandCard';
import { MarketplaceNav } from '@/components/MarketplaceNav';
import { Input } from '@/components/ui/input';

function localizedSearchValues(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value && typeof value === 'object') {
    return Object.values(value).filter(
      (item): item is string => typeof item === 'string',
    );
  }
  return [];
}

export default function HomePage() {
  const [language, setLanguage] = useState<Language>('en');
  const [selectedQuality, setSelectedQuality] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminCredentials, setAdminCredentials] = useState({ username: '', password: '' });
  const [, setLocation] = useLocation();
  const [isProductRoute, productRouteParams] = useRoute<{ productId: string }>('/products/:productId');
  const selectedProductId = isProductRoute ? productRouteParams.productId : null;

  const { data: categories = [] } = useCategories();
  const { data: products = [], isLoading } = useProducts(selectedQuality);
  const { data: selectedProduct } = useProduct(selectedProductId || '');
  const { data: faqItems = [] } = useFaqItems();
  const { data: contactInfo = [] } = useContactInfo();
  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return products;

    return products.filter((product) => {
      const searchableText = [
        product.quality,
        ...localizedSearchValues(product.name),
        ...localizedSearchValues(product.description),
      ]
        .join(' ')
        .toLocaleLowerCase();

      return searchableText.includes(query);
    });
  }, [products, searchQuery]);

  const handleCategoryChange = (category: string) => {
    if (category === selectedQuality) return;
    trackEvent('category_selected', { category, language });
    setSelectedQuality(category);
  };

  const handleLanguageChange = (nextLanguage: Language) => {
    if (nextLanguage === language) return;
    trackEvent('language_changed', { from: language, to: nextLanguage });
    setLanguage(nextLanguage);
  };

  const handleAdminLogin = () => {
    setShowAdminLogin(true);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(adminCredentials),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setShowAdminLogin(false);
        sessionStorage.setItem('adminAuth', 'true');
        sessionStorage.setItem('adminUsername', data.username);
        setLocation('/admin');
      } else {
        setAdminCredentials({ username: '', password: '' });
      }
    } catch (error) {
      setAdminCredentials({ username: '', password: '' });
    }
  };

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F2E8] flex flex-col">
      <MarketplaceNav
        currentLanguage={language}
        onLanguageChange={handleLanguageChange}
        onAdminLogin={handleAdminLogin}
      />
      {/* Product Catalog */}
      <section id="products" className="scroll-mt-24 bg-[#F4F2E8] pb-10">
        <BrandCard
          categories={categories}
          selectedCategory={selectedQuality}
          currentLanguage={language}
          onCategorySelect={handleCategoryChange}
        />
        <div className="mx-auto max-w-7xl px-4 pt-1 sm:px-6 lg:px-8">
          <div className="relative mx-auto mb-5 max-w-4xl">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#365314]/55"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={
                language === 'my'
                  ? 'ထုတ်ကုန်များကို ရှာဖွေပါ'
                  : 'Search products and descriptions'
              }
              aria-label={
                language === 'my' ? 'ထုတ်ကုန်များကို ရှာဖွေပါ' : 'Search products'
              }
              className="h-14 rounded-full border-[#365314]/10 bg-white/85 pl-14 pr-5 text-base shadow-[0_8px_24px_rgba(54,83,20,0.07)] placeholder:text-[#365314]/45 focus-visible:ring-[#365314] sm:h-16 sm:text-lg"
            />
          </div>
          {/* Product Grid */}
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, index) => (
                <div key={index} className="animate-pulse">
                  <div className="bg-gray-300 rounded-lg mb-3" style={{ aspectRatio: '9/16', minHeight: '200px' }}></div>
                  <div className="h-3 bg-gray-300 rounded mb-2"></div>
                  <div className="h-2 bg-gray-300 rounded w-3/4"></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  language={language}
                  onClick={() => {
                    trackEvent('product_selected', {
                      product_id: product.id,
                      category: product.quality,
                      language,
                      location: 'catalog',
                    });
                    setLocation(`/products/${encodeURIComponent(product.id)}`);
                  }}
                />
              ))}
            </div>
          )}

          {filteredProducts.length === 0 && !isLoading && (
            <div className="text-center py-12">
              <p className="text-muted-foreground">
                {searchQuery.trim()
                  ? 'No products match your search.'
                  : 'No products found in this category.'}
              </p>
            </div>
          )}
        </div>
      </section>
      {/* About Section */}
      <section id="about" className="py-16 bg-[#F5F5DC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className={`text-3xl font-bold mb-8 ${language === 'my' ? 'font-myanmar' : ''}`}>
            {language === 'en' ? 'About Us' : 'ကျွန်ုပ်တို့အကြောင်း'}
          </h2>
          <div className="prose prose-lg mx-auto">
            <p className="text-muted-foreground mb-6 text-center text-[17px]">မင်္ဂလာပါ စတုန်နာအမျိုးတို့... DeeDo ZeeYoသည် ၂၀၂၂ခုနှစ် မှစတင်ကာ ဝိအဖူးအပွင့်များကိုစတင်ရောင်းချခဲ့ပြီး Customersများအတွက် အကောင်းဆုံးCannabisထုတ်ကုန်များကိုသာ ရောင်းချနိုင်ရန် အမြဲတမ်း အစဥ်မပြတ်ကြိုးစားလျက် ရှိပါသည်။ Customers များနှင့်လည်းခိုင်မာသော ယုံကြည်မှုကို တည်ဆောက်ထားနိုင်ပြီး အမြဲတမ်း အားပေးကူညီခဲ့ကြသော Customers များအားလုံးကို အထူးပင် ကျေးဇူးတင်ရှိပါသည်။ ဒီWebsite က ညိုရဲ့ (DeedoZeeyo)နဲ့ စတုန်နာအမျိုးတို့အမြဲတမ်းအဆက်အသွယ်ရှိနေနိုင်စေရန်ဖန်တီးထားတာကြောင့် Website Linkလေးကို မှတ်ထားဖို့လည်း စတုန်နာအမျိုးတွေကို Requestလုပ်ပါတယ်။ ဆက်လက်၍လည်း အကောင်းဆုံးဝန်ဆောင်မှု၊ အကောင်းဆုံးCannabisထုတ်ကုန်တွေသာ ပေးစွမ်းနိုင်အောင် ကြိုးစားသွားပါမယ်ရှင့်။</p>
            <p className="font-myanmar text-[#c90202]">ညို ( DeeDo ZeeYo)</p>
          </div>
        </div>
      </section>
      {/* How to Order Section */}
      <section id="how-to-order" className="py-16 bg-[#F5F5DC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className={`text-3xl font-bold text-center mb-12 ${language === 'my' ? 'font-myanmar' : ''}`}>
            {language === 'en' ? 'How to Order' : 'မှာယူပုံ'}
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {contactInfo
              .filter(contact => contact.isActive && contact.platform !== 'whatsapp')
              .sort((a, b) => {
                const order = ['telegram', 'messenger', 'line'];
                return order.indexOf(a.platform) - order.indexOf(b.platform);
              })
              .map((contact) => {
              const getPlatformConfig = () => {
                switch(contact.platform) {
                  case 'telegram':
                    return { name: 'Telegram', icon: SiTelegram, color: 'bg-blue-500', desc: 'Fast and secure messaging' };
                  case 'messenger':
                    return { name: 'Messenger', icon: SiMessenger, color: 'bg-blue-600', desc: 'Facebook messaging' };
                  case 'line':
                    return { name: 'Line', icon: SiLine, color: 'bg-green-500', desc: 'Quick messaging' };
                  default:
                    return { name: contact.platform || 'Contact', icon: MessageCircle, color: 'bg-gray-500', desc: 'Contact us' };
                }
              };
              const platformConfig = getPlatformConfig();
              const IconComponent = platformConfig.icon;
              
              return (
                <Card key={contact.platform} className="text-center shadow-lg">
                  <CardContent className="p-6">
                    <div className={`w-16 h-16 ${platformConfig.color} rounded-full flex items-center justify-center mx-auto mb-4`}>
                      <IconComponent className="text-white w-8 h-8" />
                    </div>
                    <h3 className="font-bold text-lg mb-2">{platformConfig.name}</h3>
                    <p className="text-muted-foreground text-sm mb-4">
                      {platformConfig.desc}
                    </p>
                    <div className="w-32 h-32 bg-gray-100 rounded-lg mx-auto mb-4 flex items-center justify-center">
                      {contact.qrCode ? (
                        <img 
                          src={contact.qrCode} 
                          alt={`${platformConfig.name} QR Code`}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">QR Code</span>
                      )}
                    </div>
                    <Button 
                      className={`${platformConfig.color} hover:opacity-90 text-white font-myanmar`}
                      onClick={() => {
                        if (!contact.url) return;
                        trackEvent('order_contact_clicked', {
                          platform: contact.platform,
                          location: 'how_to_order',
                          language,
                        });
                        window.open(contact.url, '_blank');
                      }}
                      disabled={!contact.url}
                    >
                      Order တင်ရန်နှိပ်ပါ
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>
      {/* FAQ Section */}
      <section id="faq" className="py-16 bg-[#F5F5DC]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className={`text-3xl font-bold text-center mb-12 ${language === 'my' ? 'font-myanmar' : ''}`}>
            {language === 'my' ? 'မေးလေ့ရှိသောမေးခွန်းများ' : 'FAQ'}
          </h2>
          <Accordion type="single" collapsible onValueChange={(value) => {
            const faq = faqItems.find((_, index) => value === `item-${index + 1}`);
            if (faq) trackEvent('faq_opened', { faq_id: faq.id, language });
          }}>
            {faqItems.length > 0 ? (
              faqItems.map((faq, index) => (
                <AccordionItem key={faq.id} value={`item-${index + 1}`}>
                  <AccordionTrigger className={language === 'my' ? 'font-myanmar' : ''}>
                    {language === 'my' && (faq.question as any)?.my 
                      ? (faq.question as any).my 
                      : (faq.question as any)?.en || 'Question not available'}
                  </AccordionTrigger>
                  <AccordionContent className={language === 'my' ? 'font-myanmar' : ''}>
                    {language === 'my' && (faq.answer as any)?.my 
                      ? (faq.answer as any).my 
                      : (faq.answer as any)?.en || 'Answer not available'}
                  </AccordionContent>
                </AccordionItem>
              ))
            ) : (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No FAQ items available.</p>
              </div>
            )}
          </Accordion>
        </div>
      </section>
      {/* Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct || null}
        language={language}
        isOpen={!!selectedProductId}
        onClose={() => setLocation('/', { replace: true })}
      />
      {/* Admin Login Modal */}
      <Dialog open={showAdminLogin} onOpenChange={setShowAdminLogin}>
        <DialogContent className="max-w-md">
          <DialogTitle className="text-2xl font-bold text-primary text-center">Admin Login</DialogTitle>
          <DialogDescription className="text-muted-foreground text-center">
            Enter your credentials to access the admin panel
          </DialogDescription>
          
          <form onSubmit={handleAdminSubmit} className="space-y-4 mt-6">
            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input 
                type="text" 
                className="w-full px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-primary" 
                value={adminCredentials.username}
                onChange={(e) => setAdminCredentials(prev => ({ ...prev, username: e.target.value }))}
                required 
                data-testid="input-admin-username"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input 
                type="password" 
                className="w-full px-3 py-2 border border-input rounded-lg focus:outline-none focus:ring-2 focus:ring-primary" 
                value={adminCredentials.password}
                onChange={(e) => setAdminCredentials(prev => ({ ...prev, password: e.target.value }))}
                required 
                data-testid="input-admin-password"
              />
            </div>
            
            <div className="flex space-x-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowAdminLogin(false)}
              >
                Cancel
              </Button>
              <Button type="submit" className="flex-1">
                Login
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      
      <Footer />
    </div>
  );
}
