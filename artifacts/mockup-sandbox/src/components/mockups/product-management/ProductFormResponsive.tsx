import "./_group.css";
import type { ReactNode } from "react";
import { Check, ChevronDown, Film, ImageOff, ImagePlus, Play, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const imageSamples = [
  { label: "Mango Haze flower close-up", color: "from-lime-100 via-green-200 to-emerald-300" },
  { label: "Mango Haze product jar", color: "from-amber-100 via-orange-200 to-rose-200" },
  { label: "Mango Haze leaf detail", color: "from-stone-100 via-green-100 to-lime-200" },
];

function Section({ number, title, description, children }: {
  number: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`form-section-${number}`} className="min-w-0 rounded-2xl border border-[#dfe4d8] bg-white p-4 shadow-[0_8px_24px_-20px_rgba(30,55,25,0.35)] sm:p-5">
      <div className="mb-4 flex min-w-0 items-start gap-3">
        <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eff4e9] text-xs font-semibold text-[#365314]">{number}</span>
        <div className="min-w-0">
          <h2 id={`form-section-${number}`} className="font-semibold tracking-tight text-[#1f2d18]">{title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#687263]">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Field({ label, value, placeholder, myanmar = false }: {
  label: string;
  value: string;
  placeholder?: string;
  myanmar?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <Label className={`block leading-relaxed text-[#293523] ${myanmar ? "font-myanmar" : ""}`}>{label}</Label>
      <Input defaultValue={value} placeholder={placeholder} className={`h-11 w-full min-w-0 max-w-full rounded-xl border-[#dfe4d8] bg-[#fdfdfb] focus-visible:ring-[#55733a] ${myanmar ? "font-myanmar leading-relaxed" : ""}`} />
    </div>
  );
}

export function ProductFormResponsive() {
  return (
    <main className="min-h-screen min-w-0 bg-[#f4f5ef] px-3 py-4 text-[#20291d] sm:px-6 sm:py-7">
      <div className="mx-auto w-full max-w-5xl min-w-0">
        <header className="mb-5 flex min-w-0 flex-wrap items-end justify-between gap-3 sm:mb-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6f805d]">Catalog workspace</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Edit product</h1>
            <p className="mt-1 text-sm text-[#687263]">Keep every detail clear and ready for shoppers.</p>
          </div>
          <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#eaf1e3] px-3 text-xs font-medium text-[#365314]">
            <Check aria-hidden="true" className="h-3.5 w-3.5" /> Edit mode
          </span>
        </header>

        <Card className="min-w-0 overflow-hidden rounded-3xl border-[#dfe4d8] bg-[#fbfcf9] shadow-[0_18px_50px_-35px_rgba(30,55,25,0.35)]">
          <CardContent className="min-w-0 space-y-4 p-3 sm:space-y-5 sm:p-6">
            <Section number="01" title="Basic information" description="Use the names customers will recognize in both languages.">
              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="Product name · English" value="Mango Haze Reserve" />
                <Field label="ထုတ်ကုန်အမည် · မြန်မာ" value="သရက်သီးရနံ့ မျိုးစပ်ပန်း" myanmar />
              </div>
            </Section>

            <Section number="02" title="Descriptions" description="A short, accurate description helps shoppers compare products.">
              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>Description · English</Label>
                  <Textarea className="min-h-28 w-full min-w-0 max-w-full resize-y rounded-xl border-[#dfe4d8] bg-[#fdfdfb] leading-relaxed" defaultValue="A smooth, balanced flower with a bright citrus finish." />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label className="font-myanmar leading-relaxed">ဖော်ပြချက် · မြန်မာ</Label>
                  <Textarea className="min-h-28 w-full min-w-0 max-w-full resize-y rounded-xl border-[#dfe4d8] bg-[#fdfdfb] font-myanmar leading-8" defaultValue="နူးညံ့မျှတသော အရသာနှင့် လန်းဆန်းသော အနံ့အရသာ။" />
                </div>
              </div>
            </Section>

            <Section number="03" title="Category and availability" description="Keep the category and stock information current.">
              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>Category</Label>
                  <button type="button" className="flex h-11 w-full min-w-0 items-center justify-between rounded-xl border border-[#dfe4d8] bg-[#fdfdfb] px-3 text-left text-sm">
                    <span className="truncate">Indoor</span><ChevronDown aria-hidden="true" className="ml-2 h-4 w-4 shrink-0 text-[#687263]" />
                  </button>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-4 rounded-xl border border-[#dfe4d8] bg-[#fdfdfb] p-3.5 sm:p-4">
                  <div className="min-w-0">
                    <p className="font-medium">Stock status</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-[#687263]">Available to order</p>
                  </div>
                  <Switch defaultChecked aria-label="In stock" className="shrink-0" />
                </div>
              </div>
            </Section>

            <Section number="04" title="Product images and videos" description="Images are uploaded here. Existing video links stay attached when you update the product.">
              <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                <div className="min-w-0 space-y-3">
                  <div className="rounded-2xl border border-dashed border-[#bbc8ae] bg-[#f7faf3] p-4 text-center sm:p-5">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#55733a] shadow-sm">
                      <Upload aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <p className="mt-3 font-medium">Product images</p>
                    <p className="mt-1 text-sm text-[#687263]">JPG, PNG, GIF, or WebP · up to 8 MB each</p>
                    <Button type="button" className="mt-4 min-h-11 w-full bg-[#365314] text-white hover:bg-[#2c4510] sm:w-auto">
                      <ImagePlus aria-hidden="true" className="mr-2 h-4 w-4" /> Upload images
                    </Button>
                  </div>
                  <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3">
                    {imageSamples.map((image, index) => (
                      <div key={image.label} className="group relative min-w-0">
                        {index === 2 ? (
                          <div role="img" aria-label={`${image.label} preview unavailable`} className="flex aspect-square w-full items-center justify-center rounded-xl border border-[#dfe4d8] bg-[#f1f3ee] text-[#72816a]">
                            <div className="flex flex-col items-center gap-1 text-xs"><ImageOff aria-hidden="true" className="h-5 w-5" />Preview unavailable</div>
                          </div>
                        ) : (
                          <div role="img" aria-label={image.label} className={`aspect-square w-full rounded-xl border border-[#dfe4d8] bg-gradient-to-br ${image.color}`} />
                        )}
                        {index === 0 && <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-medium text-[#365314]">Cover</span>}
                        <Button type="button" aria-label={`Remove image ${index + 1}`} variant="destructive" size="icon" className="absolute right-2 top-2 h-11 w-11 rounded-full shadow-md">
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="min-w-0 space-y-3">
                  <div>
                    <h3 className="text-sm font-semibold">Saved videos</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#687263]">Video uploads are not enabled here. Saved links are kept with the product.</p>
                  </div>
                  <div className="min-w-0 overflow-hidden rounded-xl border border-[#dfe4d8] bg-[#172015]">
                    <div role="img" aria-label="Saved product video preview with controls" className="relative flex aspect-video w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,_#31462d_0%,_#172015_75%)] text-white">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30">
                        <Film aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 text-xs">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15"><Play aria-hidden="true" className="h-3 w-3 fill-current" /></span>
                        <span>0:12</span>
                        <div className="h-1 flex-1 rounded-full bg-white/35"><div className="h-full w-1/3 rounded-full bg-white" /></div>
                        <span>0:36</span>
                      </div>
                    </div>
                    <div className="flex min-w-0 items-center justify-between gap-2 bg-white px-3 py-2.5 text-xs text-[#687263]">
                      <span className="min-w-0 truncate">Saved product video 1</span>
                      <span className="shrink-0 text-[#365314]">Preserved</span>
                    </div>
                  </div>
                  <div className="flex min-w-0 items-start gap-2 rounded-lg bg-[#f2f5ee] p-3 text-xs leading-relaxed text-[#596553]">
                    <Film aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#55733a]" />
                    <p className="min-w-0 break-all">All saved video URLs are submitted unchanged when product details are edited.</p>
                  </div>
                </div>
              </div>
            </Section>

            <Section number="05" title="Specifications" description="Add one specification per line in each language.">
              <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>Specifications · English</Label>
                  <Textarea className="min-h-28 w-full min-w-0 max-w-full resize-y rounded-xl border-[#dfe4d8] bg-[#fdfdfb] leading-relaxed" defaultValue={"3.5 g\nIndoor flower"} />
                </div>
                <div className="min-w-0 space-y-2">
                  <Label className="font-myanmar leading-relaxed">အသေးစိတ် · မြန်မာ</Label>
                  <Textarea className="min-h-28 w-full min-w-0 max-w-full resize-y rounded-xl border-[#dfe4d8] bg-[#fdfdfb] font-myanmar leading-8" defaultValue={"၃.၅ ဂရမ်\nအင်ဒိုးပန်း"} />
                </div>
              </div>
            </Section>

            <section aria-labelledby="form-section-actions" className="flex min-w-0 flex-col-reverse gap-3 rounded-2xl border border-[#dfe4d8] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <p id="form-section-actions" className="text-sm text-[#687263]">Your changes are saved to this product when you submit.</p>
              <div className="grid min-w-0 grid-cols-1 gap-2 sm:flex sm:justify-end">
                <Button type="button" variant="outline" className="min-h-11 w-full rounded-xl border-[#d5ddce] sm:w-auto">Cancel</Button>
                <Button type="button" className="min-h-11 w-full rounded-xl bg-[#365314] text-white hover:bg-[#2c4510] sm:w-auto">
                  <Plus aria-hidden="true" className="mr-2 h-4 w-4" /> Update Product
                </Button>
              </div>
            </section>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
