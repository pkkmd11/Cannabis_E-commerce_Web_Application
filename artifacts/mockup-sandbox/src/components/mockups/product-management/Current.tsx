import "./_group.css";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Edit, Plus, Trash2 } from "lucide-react";

const categories = [
  { slug: "indoor", name: { en: "Indoor" }, className: "bg-emerald-100 text-emerald-900" },
  { slug: "exotic", name: { en: "Exotic / GACP" }, className: "bg-violet-100 text-violet-900" },
  { slug: "greenhouse", name: { en: "Greenhouse" }, className: "bg-amber-100 text-amber-900" },
];

const sampleProducts = [
  {
    id: "product-mango-haze",
    name: { en: "Mango Haze Reserve", my: "မန်ကျည်းရနံ့ မျိုးစပ်ပန်း" },
    quality: "indoor",
    isActive: true,
    images: [
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' fill='%23dce9d4'/%3E%3Ccircle cx='48' cy='48' r='29' fill='%23365414'/%3E%3C/svg%3E",
    ],
  },
  {
    id: "product-citrus-dream",
    name: { en: "Citrus Dream GACP", my: "သံပုရာအနံ့ GACP" },
    quality: "exotic",
    isActive: false,
    images: [
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'%3E%3Crect width='96' height='96' fill='%23f4e3ca'/%3E%3Ccircle cx='48' cy='48' r='29' fill='%23bd7843'/%3E%3C/svg%3E",
    ],
  },
  {
    id: "product-forest-cut",
    name: { en: "Forest Cut", my: "သစ်တောအုပ်စု" },
    quality: "greenhouse",
    isActive: true,
    images: [],
  },
];

function ProductFormPreview({ onCancel }: { onCancel: () => void }) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <p className="font-semibold">Current product form</p>
          <Button variant="outline" onClick={onCancel}>Close</Button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          This extracted reference only shows the existing list state.
        </p>
      </CardContent>
    </Card>
  );
}

export function Current() {
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<string | null>(null);

  const getQualityLabel = (quality: string) =>
    categories.find((category) => category.slug === quality)?.name.en ?? quality;
  const getQualityBadgeClass = (quality: string) =>
    categories.find((category) => category.slug === quality)?.className ?? "bg-muted text-muted-foreground";

  return (
    <main className="min-h-screen bg-cannabis-bg p-4 text-cannabis-text sm:p-8">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">Products Management</h2>
          <div className="flex gap-2">
            <Button variant="destructive" disabled>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete All (3)
            </Button>
            <Button onClick={() => { setEditingProduct(null); setShowProductForm(true); }}>
              <Plus className="mr-2 h-4 w-4" />
              Add Product
            </Button>
          </div>
        </div>

        {showProductForm ? (
          <ProductFormPreview onCancel={() => { setEditingProduct(null); setShowProductForm(false); }} />
        ) : null}

        <div className="grid grid-cols-1 gap-4">
          {sampleProducts.map((product) => (
            <Card key={product.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  {product.images.length > 0 ? (
                    <img src={product.images[0]} alt={product.name.en} className="h-20 w-20 rounded object-cover" />
                  ) : null}
                  <div className="flex-1">
                    <h3 className="font-semibold">{product.name.en}</h3>
                    <p className="text-sm text-muted-foreground">{product.name.my}</p>
                    <div className="mt-2 flex gap-2">
                      <Badge className={getQualityBadgeClass(product.quality)}>{getQualityLabel(product.quality)}</Badge>
                      <Badge variant={product.isActive ? "default" : "secondary"}>
                        {product.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Edit ${product.name.en}`}
                      onClick={() => { setEditingProduct(product.id); setShowProductForm(true); }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="destructive" size="sm" aria-label={`Delete ${product.name.en}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
        <span className="sr-only">{editingProduct}</span>
      </div>
    </main>
  );
}
