import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  CircleHelp,
  Leaf,
  LogOut,
  Menu,
  Settings2,
  Tags,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import "./_group.css";
import "./Phase1.css";

type Section = {
  id: string;
  label: string;
  icon: typeof BarChart3;
  description: string;
};

const sections: Section[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: BarChart3,
    description: "A clear overview of your marketplace workspace.",
  },
  {
    id: "products",
    label: "Products",
    icon: Leaf,
    description: "Manage the products available to shoppers.",
  },
  {
    id: "categories",
    label: "Categories",
    icon: Tags,
    description: "Organize products into useful browsing groups.",
  },
  {
    id: "contacts",
    label: "Contacts",
    icon: BookOpen,
    description: "Keep marketplace contact information up to date.",
  },
  {
    id: "faq",
    label: "FAQ Management",
    icon: CircleHelp,
    description: "Maintain answers to common shopper questions.",
  },
  {
    id: "settings",
    label: "Settings",
    icon: Settings2,
    description: "Manage preferences for your admin workspace.",
  },
];

function Brand() {
  return (
    <div className="phase1-brand" aria-label="DeeDo ZeeYo admin">
      <div className="phase1-brand-mark" aria-hidden="true">
        <Leaf size={20} strokeWidth={2.15} />
      </div>
      <div className="phase1-brand-copy">
        <span className="phase1-brand-name">DeeDo ZeeYo</span>
        <span className="phase1-brand-meta">ADMIN WORKSPACE</span>
      </div>
    </div>
  );
}

function SectionNavigation({
  activeSection,
  onSectionChange,
  onLogout,
  onNavigate,
}: {
  activeSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="phase1-sidebar-inner">
      <div className="phase1-brand-wrap">
        <Brand />
      </div>

      <div className="phase1-nav-label">WORKSPACE</div>
      <nav className="phase1-nav" aria-label="Admin sections">
        {sections.map(({ id, label, icon: Icon }) => {
          const selected = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              className={`phase1-nav-item${selected ? " is-active" : ""}`}
              aria-current={selected ? "page" : undefined}
              onClick={() => {
                onSectionChange(id);
                onNavigate?.();
              }}
            >
              <Icon size={19} strokeWidth={selected ? 2.1 : 1.8} aria-hidden="true" />
              <span>{label}</span>
              {selected && <span className="phase1-active-marker" aria-hidden="true" />}
            </button>
          );
        })}
      </nav>

      <div className="phase1-sidebar-bottom">
        <div className="phase1-operator">
          <div className="phase1-operator-avatar" aria-hidden="true">DZ</div>
          <div className="phase1-operator-copy">
            <span className="phase1-operator-name">Workspace admin</span>
            <span className="phase1-operator-role">DeeDo ZeeYo</span>
          </div>
        </div>
        <div className="phase1-logout-divider" />
        <button type="button" className="phase1-logout" onClick={onLogout}>
          <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>Log out</span>
        </button>
        <p className="phase1-sidebar-footnote">Bilingual marketplace workspace</p>
      </div>
    </div>
  );
}

export function Phase1() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const active = sections.find((section) => section.id === activeSection) ?? sections[0];

  return (
    <div className="phase1-shell">
      <aside className="phase1-desktop-sidebar">
        <SectionNavigation
          activeSection={activeSection}
          onSectionChange={setActiveSection}
          onLogout={() => undefined}
        />
      </aside>

      <div className="phase1-content">
        <header className="phase1-mobile-bar">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <button type="button" className="phase1-menu-trigger" aria-label="Open navigation menu">
                <Menu size={21} strokeWidth={2} aria-hidden="true" />
              </button>
            </SheetTrigger>
            <div className="phase1-mobile-brand"><Brand /></div>
            <span className="phase1-mobile-current">{active.label}</span>
            <SheetContent side="left" className="phase1-mobile-sheet">
              <SheetHeader className="phase1-sheet-header">
                <SheetTitle className="phase1-visually-hidden">Admin navigation</SheetTitle>
                <SheetDescription className="phase1-visually-hidden">
                  Choose a section in the DeeDo ZeeYo admin workspace.
                </SheetDescription>
                <Brand />
                <span className="phase1-sheet-close-hint" aria-hidden="true">
                  <X size={15} />
                </span>
              </SheetHeader>
              <SectionNavigation
                activeSection={activeSection}
                onSectionChange={setActiveSection}
                onLogout={() => undefined}
                onNavigate={() => setMenuOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </header>

        <main className="phase1-main">
          <div className="phase1-main-inner">
            <div className="phase1-page-kicker">
              <span className="phase1-kicker-dot" aria-hidden="true" />
              ADMIN WORKSPACE
            </div>
            <div className="phase1-page-heading">
              <div>
                <h1>{active.label}</h1>
                <p>{active.description}</p>
              </div>
              <div className="phase1-language-tag" aria-label="Bilingual-ready workspace">
                <span>EN</span>
                <span className="phase1-language-separator">/</span>
                <span>MY</span>
              </div>
            </div>

            <section className="phase1-preview-surface" aria-label={`${active.label} content area`}>
              <div className="phase1-surface-topline">
                <span className="phase1-surface-label">WORKSPACE VIEW</span>
                <span className="phase1-status">
                  <span className="phase1-status-dot" aria-hidden="true" />
                  Ready
                </span>
              </div>
              <div className="phase1-surface-body">
                <div className="phase1-surface-rule" />
                <p>Section content appears here.</p>
                <span>Navigation is ready for your daily work.</span>
              </div>
            </section>
          </div>
        </main>

        <footer className="phase1-footer">
          <span>© 2026 DeeDo ZeeYo</span>
          <span className="phase1-footer-divider" aria-hidden="true" />
          <span>Admin workspace</span>
        </footer>
      </div>
    </div>
  );
}
