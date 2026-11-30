import "./_group.css";
import { ImagePlus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

const currentImages = [
  { name: "Existing image 1", color: "from-green-100 to-lime-200" },
  { name: "Existing image 2", color: "from-orange-100 to-amber-200" },
  { name: "Existing image 3", color: "from-stone-100 to-emerald-100" },
];

export function ProductFormCurrent() {
  return (
    <main className="min-h-screen bg-background p-3 text-foreground sm:p-5">
      <Card className="mx-auto min-w-0 max-w-4xl shadow-sm">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl">Edit Product</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-6">
            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Product Name (English)</Label>
                <Input defaultValue="Mango Haze Reserve" />
              </div>
              <div className="space-y-2">
                <Label className="font-myanmar">Product Name (မြန်မာ)</Label>
                <Input className="font-myanmar" defaultValue="သရက်သီးရနံ့ မျိုးစပ်ပန်း" />
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Description (English)</Label>
                <Textarea defaultValue="A smooth, balanced flower with a bright citrus finish." />
              </div>
              <div className="space-y-2">
                <Label className="font-myanmar">Description (မြန်မာ)</Label>
                <Textarea className="font-myanmar" defaultValue="နူးညံ့မျှတသော အရသာနှင့် လန်းဆန်းသော အနံ့အရသာ။" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select defaultValue="indoor">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="indoor">Indoor</SelectItem>
                  <SelectItem value="exotic">Exotic / GACP</SelectItem>
                  <SelectItem value="greenhouse">Greenhouse</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
              <div>
                <Label>Stock Status</Label>
                <p className="text-sm text-muted-foreground">Mark this product as in stock or out of stock</p>
              </div>
              <Switch defaultChecked />
            </div>

            <div className="space-y-4">
              <Label>Product Images</Label>
              <div className="rounded-lg border-2 border-dashed border-muted-foreground/25 p-5 text-center">
                <ImagePlus className="mx-auto h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 text-sm font-medium">Upload File</p>
                <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, GIF, MP4, MOV, etc ..</p>
                <Button type="button" className="mt-4 w-full">Upload to Supabase Storage</Button>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  <p>Files must be uploaded to Supabase storage for proper functionality</p>
                  <p>Supports images and videos up to 20MB</p>
                </div>
              </div>
              <p className="text-sm font-medium">Product Images (3 total):</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {currentImages.map((image, index) => (
                  <div key={image.name} className={`group relative aspect-square rounded-lg border bg-gradient-to-br ${image.color}`}>
                    <div role="img" aria-label={image.name} className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      Product image {index + 1}
                    </div>
                    <Badge className="absolute left-1 top-1 text-[10px]">Existing</Badge>
                    <Button type="button" aria-label={`Remove image ${index + 1}`} size="icon" variant="destructive" className="absolute right-1 top-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100">
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Specifications (English)</Label>
                <Textarea rows={4} defaultValue={"3.5 g\nIndoor flower"} />
              </div>
              <div className="space-y-2">
                <Label className="font-myanmar">Specifications (မြန်မာ)</Label>
                <Textarea rows={4} className="font-myanmar" defaultValue={"၃.၅ ဂရမ်\nအင်ဒိုးပန်း"} />
              </div>
            </div>

            <div className="flex gap-4">
              <Button type="button" variant="outline">Cancel</Button>
              <Button type="button">Update Product</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
