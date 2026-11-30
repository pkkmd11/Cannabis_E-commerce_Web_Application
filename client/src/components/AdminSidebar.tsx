import { Button } from "@/components/ui/button";
import {
  BarChart3,
  BookOpen,
  HelpCircle,
  Leaf,
  LogOut,
  Menu,
  Settings,
  Tags,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const menuItems = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "products", label: "Products", icon: Leaf },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "contacts", label: "Contacts", icon: BookOpen },
  { id: "faq", label: "FAQ Management", icon: HelpCircle },
  { id: "settings", label: "Settings", icon: Settings },
];

interface AdminSidebarProps {
  activeSection: string;
  activeSectionTitle: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

function SectionNavigation({
  activeSection,
  onSectionChange,
  onLogout,
  onMobileOpenChange,
  mobile = false,
}: Pick<AdminSidebarProps, "activeSection" | "onSectionChange" | "onLogout" | "onMobileOpenChange"> & {
  mobile?: boolean;
}) {
  const selectSection = (sectionId: string) => {
    onSectionChange(sectionId);
    if (mobile) onMobileOpenChange(false);
  };

  const logout = () => {
    onMobileOpenChange(false);
    onLogout();
  };

  return (
    <>
      <nav aria-label="Admin sections" className="min-w-0">
        <ul className="space-y-1.5">
          {menuItems.map(({ id, label, icon: Icon }) => {
            const active = activeSection === id;
            return (
              <li key={id}>
                <Button
                  type="button"
                  variant="ghost"
                  aria-current={active ? "page" : undefined}
                  data-testid={`button-nav-${id}${mobile ? "-mobile" : ""}`}
                  onClick={() => selectSection(id)}
                  className={`h-11 w-full min-w-0 justify-start rounded-lg px-3 text-left ${
                    active
                      ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon aria-hidden="true" className="mr-3 h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto border-t pt-4">
        <Button
          type="button"
          variant="ghost"
          data-testid={mobile ? "button-logout-mobile" : "button-logout"}
          onClick={logout}
          className="h-11 w-full justify-start rounded-lg px-3 text-red-700 hover:bg-red-50 hover:text-red-800"
        >
          <LogOut aria-hidden="true" className="mr-3 h-4 w-4" />
          Logout
        </Button>
      </div>
    </>
  );
}

function BrandHeading({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex min-w-0 items-center ${compact ? "gap-2" : "gap-3"}`}>
      <img
        src="/deedozeeyo-logo.png"
        alt=""
        aria-hidden="true"
        className={`${compact ? "h-9 w-9" : "h-12 w-12"} shrink-0 object-contain`}
      />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold leading-tight text-foreground">
          DeeDo ZeeYo
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Admin workspace</p>
      </div>
    </div>
  );
}

export function AdminSidebar({
  activeSection,
  activeSectionTitle,
  onSectionChange,
  onLogout,
  mobileOpen,
  onMobileOpenChange,
}: AdminSidebarProps) {
  return (
    <>
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-border bg-white px-3 py-2 shadow-sm md:hidden">
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Open admin navigation"
              aria-controls="admin-mobile-navigation"
              data-testid="button-toggle-sidebar"
              className="h-11 w-11 shrink-0"
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <BrandHeading compact />
          <p
            id="admin-current-section-title"
            aria-live="polite"
            className="ml-auto max-w-[45vw] truncate text-right text-sm font-semibold text-primary"
            data-testid="admin-current-section-title"
          >
            {activeSectionTitle}
          </p>
        </header>
        <SheetContent
          id="admin-mobile-navigation"
          side="left"
          data-testid="admin-mobile-sheet"
          overlayClassName="admin-mobile-sheet-overlay"
          closeButtonClassName="flex h-11 w-11 items-center justify-center rounded-lg opacity-100 hover:bg-muted"
          className="admin-mobile-sheet h-[100dvh] max-h-[100dvh] w-[min(20rem,86vw)] overflow-y-auto border-r border-border bg-white p-0 md:hidden motion-reduce:animate-none motion-reduce:transition-none"
        >
          <SheetHeader className="border-b px-5 py-5 pr-14 text-left">
            <BrandHeading />
            <SheetTitle className="sr-only">Admin navigation</SheetTitle>
            <SheetDescription className="sr-only">
              Choose a section to manage the DeeDo ZeeYo store.
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-[calc(100dvh-6rem)] flex-col px-3 py-4">
            <SectionNavigation
              activeSection={activeSection}
              onSectionChange={onSectionChange}
              onLogout={onLogout}
              onMobileOpenChange={onMobileOpenChange}
              mobile
            />
          </div>
        </SheetContent>
      </Sheet>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-border bg-white md:flex">
        <div className="border-b border-border px-5 py-5">
          <BrandHeading />
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-5">
          <SectionNavigation
            activeSection={activeSection}
            onSectionChange={onSectionChange}
            onLogout={onLogout}
            onMobileOpenChange={onMobileOpenChange}
          />
        </div>
      </aside>
    </>
  );
}
