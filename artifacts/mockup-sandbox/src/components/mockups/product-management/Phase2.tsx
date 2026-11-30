import "./_group.css";

import { useMemo, useState } from "react";
import { AlertCircle, Check, ChevronDown, CirclePlus, Edit3, Leaf, Plus, Search, ShieldCheck, Trash2, X } from "lucide-react";

type Category = {
  slug: string;
  label: string;
  className: string;
};

type Product = {
  id: string;
  name: { en: string; my: string };
  category: string;
  isActive: boolean;
  image?: string;
  detail: string;
};

const categoryFixtures: Category[] = [
  { slug: "indoor", label: "Indoor", className: "pm-cat-indoor" },
  { slug: "exotic", label: "Exotic / GACP", className: "pm-cat-exotic" },
  { slug: "greenhouse", label: "Greenhouse", className: "pm-cat-greenhouse" },
  { slug: "outdoor", label: "Outdoor", className: "pm-cat-outdoor" },
];

const makeArtwork = (base: string, accent: string, mark: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="${base}"/><circle cx="64" cy="64" r="41" fill="${accent}" opacity=".82"/><path d="M64 31c-11 14-17 25-17 36a17 17 0 0 0 34 0c0-11-6-22-17-36Z" fill="#f7f2e7" opacity=".84"/><path d="M64 52v31m-13-15h26" stroke="${mark}" stroke-width="3" stroke-linecap="round" opacity=".7"/></svg>`)}`;

const initialProducts: Product[] = [
  {
    id: "dz-mango-haze",
    name: { en: "Mango Haze Reserve", my: "သရက်သီးရနံ့ မျိုးစပ်ပန်း" },
    category: "indoor",
    isActive: true,
    image: makeArtwork("#e4eadc", "#739064", "#4e6445"),
    detail: "Flower · 3.5 g",
  },
  {
    id: "dz-citrus-dream",
    name: { en: "Citrus Dream GACP", my: "လိမ္မော်ရနံ့ GACP မျိုးစိတ်" },
    category: "exotic",
    isActive: false,
    image: makeArtwork("#f1e4ce", "#c78c55", "#886239"),
    detail: "Flower · 1 g",
  },
  {
    id: "dz-forest-cut",
    name: { en: "Forest Cut — Small Batch", my: "သစ်တောရနံ့ အထူးရွေးချယ်မှု" },
    category: "greenhouse",
    isActive: true,
    detail: "Flower · 3.5 g",
  },
  {
    id: "dz-silver-lime",
    name: { en: "Silver Lime No. 04", my: "ငွေရောင် သံပုရာ နံပါတ် ၀၄" },
    category: "indoor",
    isActive: true,
    image: makeArtwork("#e5e7dc", "#9b9d79", "#5f684f"),
    detail: "Flower · 1 g",
  },
  {
    id: "dz-river-stone",
    name: { en: "River Stone", my: "မြစ်ကမ်းပါး ကျောက်စရစ်" },
    category: "outdoor",
    isActive: false,
    detail: "Flower · 3.5 g",
  },
];

function categoryFor(slug: string) {
  return categoryFixtures.find((category) => category.slug === slug);
}

function StateNotice({
  kind,
  onRetry,
}: {
  kind: "empty" | "no-match" | "error";
  onRetry: () => void;
}) {
  if (kind === "error") {
    return (
      <section className="pm-notice pm-error" role="alert">
        <span className="pm-notice-icon"><AlertCircle size={20} /></span>
        <div className="pm-notice-copy">
          <h3>Products could not be loaded</h3>
          <p>The catalog service is taking a moment. Your products have not been changed.</p>
          <button type="button" className="pm-text-button" onClick={onRetry}>Try again</button>
        </div>
      </section>
    );
  }

  return (
    <section className="pm-notice">
      <span className="pm-notice-icon"><Search size={19} /></span>
      <div className="pm-notice-copy">
        <h3>{kind === "empty" ? "Your catalog is clear" : "No products match that search"}</h3>
        <p>{kind === "empty" ? "Add your first item when you are ready to build the shelf." : "Try another product name or adjust the category and status filters."}</p>
      </div>
    </section>
  );
}

export function Phase2() {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [previewState, setPreviewState] = useState<"ready" | "loading" | "error">("ready");
  const [dialog, setDialog] = useState<{ kind: "delete-one" | "delete-all" | "edit" | "add"; product?: Product } | null>(null);
  const [failedImages, setFailedImages] = useState<string[]>([]);

  const categoryOptions = useMemo(() => categoryFixtures, []);
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return products.filter((product) => {
      const matchesName = !query || `${product.name.en} ${product.name.my}`.toLocaleLowerCase().includes(query);
      const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
      const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? product.isActive : !product.isActive);
      return matchesName && matchesCategory && matchesStatus;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const closeDialog = () => setDialog(null);
  const confirmDialog = () => {
    if (dialog?.kind === "delete-one" && dialog.product) {
      setProducts((current) => current.filter((product) => product.id !== dialog.product?.id));
    } else if (dialog?.kind === "delete-all") {
      setProducts([]);
    }
    closeDialog();
  };

  const dialogTitle = dialog?.kind === "delete-one"
    ? "Delete this product?"
    : dialog?.kind === "delete-all"
      ? "Delete every product?"
      : dialog?.kind === "edit"
        ? "Edit product"
        : "Add a product";

  return (
    <main className="pm-phase2">
      <style>{`
        .pm-phase2 {
          --pm-ink: #28342b;
          --pm-muted: #70796f;
          --pm-line: #e2e6dc;
          --pm-paper: #f5f6f0;
          --pm-card: #fffefa;
          --pm-olive: #35533d;
          --pm-olive-soft: #e7eee4;
          --pm-coral: #a34e3d;
          min-height: 100vh;
          width: 100%;
          background: var(--pm-paper);
          color: var(--pm-ink);
          font-family: var(--font-sans, "Noto Sans Myanmar", sans-serif);
          padding: 28px 32px 46px;
          box-sizing: border-box;
        }
        .pm-phase2 *, .pm-phase2 *::before, .pm-phase2 *::after { box-sizing: border-box; }
        .pm-shell { width: 100%; max-width: 1120px; margin: 0 auto; }
        .pm-kicker { display: flex; align-items: center; gap: 8px; color: #6d7a68; font-size: 11px; font-weight: 700; letter-spacing: .11em; text-transform: uppercase; }
        .pm-kicker-mark { display: inline-grid; place-items: center; width: 24px; height: 24px; background: #e7ede2; color: #45634a; border-radius: 8px; }
        .pm-heading-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin: 16px 0 25px; }
        .pm-heading-row h1 { margin: 0; font-size: clamp(25px, 3vw, 32px); line-height: 1.18; letter-spacing: -.035em; font-weight: 700; color: #29372d; }
        .pm-heading-row p { margin: 7px 0 0; font-size: 13px; line-height: 1.55; color: var(--pm-muted); }
        .pm-header-actions { display: flex; align-items: center; justify-content: flex-end; gap: 9px; flex-shrink: 0; }
        .pm-button { min-height: 44px; display: inline-flex; justify-content: center; align-items: center; gap: 8px; padding: 0 15px; border-radius: 10px; border: 1px solid transparent; font: inherit; font-size: 13px; line-height: 1.2; font-weight: 650; cursor: pointer; transition: background-color .16s ease, border-color .16s ease, transform .16s ease; }
        .pm-button:active { transform: translateY(1px); }
        .pm-button:focus-visible, .pm-filter-select:focus-visible, .pm-search:focus-within, .pm-status-option:focus-visible, .pm-text-button:focus-visible { outline: 3px solid #9bb39a; outline-offset: 2px; }
        .pm-button-primary { color: #fffdf8; background: var(--pm-olive); box-shadow: 0 2px 3px #2e49331a; }
        .pm-button-primary:hover { background: #294732; }
        .pm-button-danger { color: #985143; background: #fffefa; border-color: #e9d8d2; }
        .pm-button-danger:hover:not(:disabled) { background: #fcf0ed; border-color: #dabbb1; }
        .pm-button-danger:disabled { opacity: .5; cursor: not-allowed; }
        .pm-summary { display: flex; align-items: center; gap: 8px; padding: 0 1px 13px; color: #747e71; font-size: 12px; }
        .pm-summary strong { color: #39483a; font-weight: 700; }
        .pm-summary-dot { width: 3px; height: 3px; border-radius: 50%; background: #a8b0a2; }
        .pm-panel { border: 1px solid var(--pm-line); border-radius: 15px; background: var(--pm-card); box-shadow: 0 3px 12px rgba(51, 61, 43, .035); }
        .pm-toolbar { padding: 15px; display: grid; grid-template-columns: minmax(180px, 1.5fr) minmax(145px, .8fr) auto; align-items: center; gap: 12px; }
        .pm-search { min-width: 0; height: 44px; display: flex; align-items: center; gap: 9px; padding: 0 12px; border: 1px solid #dfe4da; background: #fff; border-radius: 9px; color: #7f897c; }
        .pm-search input { min-width: 0; width: 100%; border: 0; outline: 0; background: transparent; color: #344238; font: inherit; font-size: 13px; }
        .pm-search input::placeholder { color: #9aa196; }
        .pm-filter-select { min-width: 0; width: 100%; height: 44px; padding: 0 34px 0 12px; border: 1px solid #dfe4da; border-radius: 9px; appearance: none; color: #465247; background: #fff; font: inherit; font-size: 13px; cursor: pointer; }
        .pm-select-wrap { position: relative; min-width: 0; }
        .pm-select-wrap svg { pointer-events: none; position: absolute; right: 11px; top: 14px; color: #818a7e; }
        .pm-status-filter { min-height: 44px; display: flex; align-items: center; justify-content: flex-end; gap: 3px; padding: 3px; border: 1px solid #e3e7df; border-radius: 10px; background: #f7f8f4; }
        .pm-status-option { min-height: 36px; border: 0; border-radius: 7px; background: transparent; color: #717b70; padding: 0 10px; font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
        .pm-status-option[aria-pressed="true"] { color: #304a36; background: #fffefa; box-shadow: 0 1px 3px #233a241c; }
        .pm-preview-tools { display: flex; justify-content: flex-end; align-items: center; gap: 8px; margin: 12px 1px 20px; color: #899085; font-size: 11px; }
        .pm-preview-tools span { margin-right: 2px; }
        .pm-preview-tools button { border: 0; padding: 4px 7px; border-radius: 5px; color: #697468; background: transparent; font: inherit; cursor: pointer; }
        .pm-preview-tools button[aria-pressed="true"] { color: #425940; background: #e8eee4; font-weight: 700; }
        .pm-list { display: grid; gap: 9px; }
        .pm-product-row { min-width: 0; padding: 13px 15px; display: grid; grid-template-columns: 68px minmax(0, 1fr) auto; align-items: center; gap: 14px; border: 1px solid var(--pm-line); border-radius: 12px; background: var(--pm-card); box-shadow: 0 2px 6px rgba(51, 61, 43, .025); }
        .pm-thumb { width: 68px; height: 68px; flex-shrink: 0; border-radius: 9px; object-fit: cover; background: #e9ece3; }
        .pm-thumb-fallback { display: grid; place-items: center; color: #71816f; background: linear-gradient(145deg, #ecefe7, #e1e7dc); }
        .pm-product-main { min-width: 0; }
        .pm-product-title { min-width: 0; margin: 0; color: #344238; font-size: 14px; line-height: 1.4; font-weight: 700; overflow-wrap: anywhere; }
        .pm-product-myanmar { min-width: 0; margin: 3px 0 0; color: #747d72; font-size: 12px; line-height: 1.6; overflow-wrap: anywhere; }
        .pm-product-meta { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }
        .pm-badge { min-height: 24px; display: inline-flex; justify-content: center; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 7px; font-size: 10px; line-height: 1.35; font-weight: 700; white-space: normal; }
        .pm-cat-indoor { color: #466445; background: #edf3e9; }
        .pm-cat-exotic { color: #705e43; background: #f5efe3; }
        .pm-cat-greenhouse { color: #4e6c6d; background: #eaf2f0; }
        .pm-cat-outdoor { color: #7b5d3e; background: #f5eee5; }
        .pm-status-active { color: #416448; background: #edf3ea; }
        .pm-status-inactive { color: #77776c; background: #f0f0eb; }
        .pm-status-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #648667; }
        .pm-status-inactive .pm-status-dot { background: #999a8f; }
        .pm-product-detail { margin-left: 3px; color: #92998e; font-size: 11px; }
        .pm-row-actions { display: flex; align-items: center; gap: 7px; }
        .pm-icon-button { width: 40px; height: 40px; flex: 0 0 auto; display: inline-grid; place-items: center; border: 1px solid #e1e5dd; border-radius: 9px; color: #566454; background: #fffefa; cursor: pointer; }
        .pm-icon-button:hover { color: #314d39; background: #f3f6f0; border-color: #cbd6c9; }
        .pm-icon-button.pm-delete { color: #9d5a4b; }
        .pm-icon-button.pm-delete:hover { color: #8d3e31; background: #fcf1ee; border-color: #e8cfc7; }
        .pm-notice { display: flex; gap: 14px; align-items: flex-start; padding: 26px 22px; border: 1px dashed #d8dfd3; border-radius: 13px; background: #fbfcf8; }
        .pm-error { border-style: solid; border-color: #ead6cf; background: #fffaf8; }
        .pm-notice-icon { width: 38px; height: 38px; display: grid; place-items: center; flex: 0 0 auto; border-radius: 11px; background: #edf2e9; color: #60795d; }
        .pm-error .pm-notice-icon { background: #f8e9e4; color: #a25849; }
        .pm-notice-copy h3 { margin: 0; font-size: 14px; font-weight: 700; color: #39483a; }
        .pm-notice-copy p { margin: 5px 0 0; color: #788174; font-size: 12px; line-height: 1.6; }
        .pm-text-button { margin: 9px 0 0; padding: 0; border: 0; background: transparent; color: #466749; font: inherit; font-size: 12px; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
        .pm-skeleton { height: 94px; border: 1px solid var(--pm-line); border-radius: 12px; background: linear-gradient(90deg, #f0f2ed 25%, #f7f8f4 38%, #f0f2ed 63%); background-size: 300% 100%; animation: pm-shimmer 1.5s ease-in-out infinite; }
        @keyframes pm-shimmer { 0% { background-position: 100% 0; } 100% { background-position: -100% 0; } }
        .pm-footer-note { margin-top: 16px; display: flex; align-items: center; gap: 7px; color: #818a7e; font-size: 11px; }
        .pm-footer-note svg { color: #738b6e; }
        .pm-dialog-backdrop { position: fixed; inset: 0; z-index: 40; display: grid; place-items: center; padding: 18px; background: rgba(29, 39, 31, .38); }
        .pm-dialog { width: min(100%, 410px); padding: 22px; border: 1px solid #e0e5db; border-radius: 15px; background: #fffefa; box-shadow: 0 18px 55px rgba(26, 38, 27, .2); }
        .pm-dialog-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .pm-dialog h2 { margin: 0; color: #344238; font-size: 18px; line-height: 1.3; }
        .pm-dialog p { margin: 8px 0 0; color: #758073; font-size: 13px; line-height: 1.65; }
        .pm-dialog-close { width: 36px; height: 36px; display: grid; place-items: center; border: 1px solid #e2e6dd; border-radius: 8px; color: #687365; background: transparent; cursor: pointer; }
        .pm-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 21px; }
        .pm-button-secondary { color: #4d5a4e; background: #f5f6f1; border-color: #e1e5dc; }
        .pm-dialog .pm-button { min-height: 42px; }
        @media (max-width: 767px) {
          .pm-phase2 { padding: 20px 14px 34px; }
          .pm-heading-row { display: block; margin: 14px 0 19px; }
          .pm-heading-row p { max-width: 34rem; }
          .pm-header-actions { justify-content: stretch; margin-top: 16px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
          .pm-button { padding: 0 10px; font-size: 12px; }
          .pm-toolbar { grid-template-columns: minmax(0, 1fr); gap: 9px; padding: 12px; }
          .pm-status-filter { justify-content: stretch; }
          .pm-status-option { flex: 1; }
          .pm-preview-tools { justify-content: flex-start; gap: 3px; flex-wrap: wrap; margin: 10px 1px 15px; }
          .pm-preview-tools span { width: 100%; margin-bottom: 2px; }
          .pm-list { gap: 8px; }
          .pm-product-row { grid-template-columns: 64px minmax(0, 1fr); gap: 10px 11px; padding: 12px; }
          .pm-thumb { width: 64px; height: 64px; border-radius: 8px; }
          .pm-product-title { font-size: 13px; line-height: 1.45; }
          .pm-product-myanmar { font-size: 11px; line-height: 1.55; }
          .pm-product-meta { gap: 5px; margin-top: 7px; }
          .pm-badge { font-size: 9px; padding: 3px 7px; }
          .pm-product-detail { margin-left: 0; width: 100%; }
          .pm-row-actions { grid-column: 1 / -1; justify-content: flex-end; border-top: 1px solid #eef0e9; padding-top: 9px; }
          .pm-icon-button { width: 44px; height: 44px; }
          .pm-notice { padding: 20px 16px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pm-skeleton { animation: none; }
          .pm-button { transition: none; }
        }
      `}</style>

      <div className="pm-shell">
        <div className="pm-kicker"><span className="pm-kicker-mark"><Leaf size={14} /></span> DeeDo ZeeYo <span aria-hidden="true">/</span> Store tools</div>
        <header className="pm-heading-row">
          <div>
            <h1>Products</h1>
            <p>Keep your catalog clear, current, and ready for the shelf.</p>
          </div>
          <div className="pm-header-actions">
            <button type="button" className="pm-button pm-button-danger" disabled={products.length === 0} onClick={() => setDialog({ kind: "delete-all" })}>
              <Trash2 size={15} aria-hidden="true" /> Delete All <span>({products.length})</span>
            </button>
            <button type="button" className="pm-button pm-button-primary" onClick={() => setDialog({ kind: "add" })}>
              <Plus size={16} aria-hidden="true" /> Add Product
            </button>
          </div>
        </header>

        <div className="pm-summary" aria-live="polite">
          <strong>{products.length} products</strong>
          <span className="pm-summary-dot" aria-hidden="true" />
          <span>{products.filter((product) => product.isActive).length} active</span>
          <span className="pm-summary-dot" aria-hidden="true" />
          <span>Catalog preview</span>
        </div>

        <section className="pm-panel pm-toolbar" aria-label="Product filters">
          <label className="pm-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search English or မြန်မာ"
              aria-label="Search product names in English or Myanmar"
            />
          </label>
          <label className="pm-select-wrap">
            <span className="sr-only">Filter by category</span>
            <select className="pm-filter-select" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
              <option value="all">All categories</option>
              {categoryOptions.map((category) => <option key={category.slug} value={category.slug}>{category.label}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
          <div className="pm-status-filter" role="group" aria-label="Filter by product status">
            {(["all", "active", "inactive"] as const).map((status) => (
              <button key={status} type="button" className="pm-status-option" aria-pressed={statusFilter === status} onClick={() => setStatusFilter(status)}>
                {status === "all" ? "All" : status === "active" ? "Active" : "Inactive"}
              </button>
            ))}
          </div>
        </section>

        <div className="pm-preview-tools" aria-label="Preview state controls">
          <span>Preview state</span>
          {(["ready", "loading", "error"] as const).map((state) => (
            <button key={state} type="button" aria-pressed={previewState === state} onClick={() => setPreviewState(state)}>
              {state === "ready" ? "Catalog" : state === "loading" ? "Loading" : "API error"}
            </button>
          ))}
        </div>

        {previewState === "loading" ? (
          <div className="pm-list" role="status" aria-label="Loading products">
            <div className="pm-skeleton" /><div className="pm-skeleton" /><div className="pm-skeleton" />
          </div>
        ) : previewState === "error" ? (
          <StateNotice kind="error" onRetry={() => setPreviewState("ready")} />
        ) : products.length === 0 ? (
          <StateNotice kind="empty" onRetry={() => setDialog({ kind: "add" })} />
        ) : filteredProducts.length === 0 ? (
          <StateNotice kind="no-match" onRetry={() => { setSearch(""); setCategoryFilter("all"); setStatusFilter("all"); }} />
        ) : (
          <div className="pm-list" aria-label="Products">
            {filteredProducts.map((product) => {
              const category = categoryFor(product.category);
              const imageFailed = failedImages.includes(product.id);
              return (
                <article className="pm-product-row" key={product.id}>
                  {product.image && !imageFailed ? (
                    <img
                      className="pm-thumb"
                      src={product.image}
                      alt={`${product.name.en} product preview`}
                      onError={() => setFailedImages((current) => current.includes(product.id) ? current : [...current, product.id])}
                    />
                  ) : (
                    <div className="pm-thumb pm-thumb-fallback" role="img" aria-label={`${product.name.en} image unavailable`}>
                      <Leaf size={22} strokeWidth={1.5} aria-hidden="true" />
                    </div>
                  )}
                  <div className="pm-product-main">
                    <h2 className="pm-product-title">{product.name.en}</h2>
                    <p className="pm-product-myanmar" lang="my">{product.name.my}</p>
                    <div className="pm-product-meta">
                      {category ? <span className={`pm-badge ${category.className}`}>{category.label}</span> : <span className="pm-badge">{product.category}</span>}
                      <span className={`pm-badge ${product.isActive ? "pm-status-active" : "pm-status-inactive"}`}>
                        <span className="pm-status-dot" aria-hidden="true" />{product.isActive ? "Active" : "Inactive"}
                      </span>
                      <span className="pm-product-detail">{product.detail}</span>
                    </div>
                  </div>
                  <div className="pm-row-actions">
                    <button type="button" className="pm-icon-button" aria-label={`Edit ${product.name.en}`} title="Edit product" onClick={() => setDialog({ kind: "edit", product })}>
                      <Edit3 size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className="pm-icon-button pm-delete" aria-label={`Delete ${product.name.en}`} title="Delete product" onClick={() => setDialog({ kind: "delete-one", product })}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="pm-footer-note"><ShieldCheck size={14} aria-hidden="true" /> Sample catalog only · changes stay in this preview</div>
      </div>

      {dialog && (
        <div className="pm-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDialog(); }}>
          <section className="pm-dialog" role="dialog" aria-modal="true" aria-labelledby="pm-dialog-title">
            <div className="pm-dialog-top">
              <div>
                <h2 id="pm-dialog-title">{dialogTitle}</h2>
                <p>
                  {dialog.kind === "delete-one"
                    ? `“${dialog.product?.name.en}” will be removed from this local preview.`
                    : dialog.kind === "delete-all"
                      ? `This removes all ${products.length} sample products from the preview. This cannot be undone.`
                      : dialog.kind === "edit"
                        ? "Product editing is intentionally unavailable in this mockup. The existing product form is left untouched."
                        : "Product creation is intentionally unavailable in this mockup. No product form or service is connected."}
                </p>
              </div>
              <button type="button" className="pm-dialog-close" aria-label="Close dialog" onClick={closeDialog}><X size={17} /></button>
            </div>
            <div className="pm-dialog-actions">
              {(dialog.kind === "delete-one" || dialog.kind === "delete-all") ? (
                <>
                  <button type="button" className="pm-button pm-button-secondary" onClick={closeDialog}>Cancel</button>
                  <button type="button" className="pm-button pm-button-danger" onClick={confirmDialog}><Trash2 size={15} /> Delete</button>
                </>
              ) : (
                <button type="button" className="pm-button pm-button-primary" onClick={closeDialog}>
                  {dialog.kind === "edit" ? <Check size={15} /> : <CirclePlus size={15} />}
                  Understood
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
