import { Button } from "@/components/ui/button";
import {
  BarChart3,
  BookOpen,
  Edit,
  HelpCircle,
  Images,
  Leaf,
  LogOut,
  Menu,
  Settings,
  Tags,
} from "lucide-react";

interface AdminSidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  onLogout: () => void;
  isOpen: boolean;
  onToggle: () => void;
}

const menuItems = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "products", label: "Products", icon: Leaf },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "media", label: "Media", icon: Images },
  { id: "content", label: "Content", icon: Edit },
  { id: "contacts", label: "Contacts", icon: BookOpen },
  { id: "faq", label: "FAQ Management", icon: HelpCircle },
  { id: "settings", label: "Settings", icon: Settings },
];

export function ExtractedSidebar({
  activeSection,
  onSectionChange,
  onLogout,
  isOpen,
  onToggle,
}: AdminSidebarProps) {
  const handleMenuItemClick = (sectionId: string) => {
    onSectionChange(sectionId);
    if (isOpen && window.innerWidth < 768) onToggle();
  };

  const handleLogoutClick = () => {
    onLogout();
    if (isOpen && window.innerWidth < 768) onToggle();
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="fixed left-4 top-4 z-50 bg-white/90 shadow-md backdrop-blur-sm hover:bg-white md:hidden"
        onClick={onToggle}
        data-testid="button-toggle-sidebar"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <aside
        className={`admin-sidebar fixed inset-y-0 left-0 z-40 w-64 transform bg-white shadow-sm transition-transform duration-300 ease-in-out md:static ${
          isOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        {isOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 md:hidden"
            onClick={onToggle}
          />
        )}
        <div className="relative z-40 h-full bg-white">
          <div className="border-b p-4">
            <h2 className="text-center text-lg font-bold text-primary">Admin</h2>
          </div>
          <nav aria-label="Admin sections" className="mt-8 px-4">
            <div className="space-y-2">
              {menuItems.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  variant={activeSection === id ? "default" : "ghost"}
                  className="w-full justify-start"
                  onClick={() => handleMenuItemClick(id)}
                >
                  <Icon className="mr-3 h-4 w-4" />
                  {label}
                </Button>
              ))}
            </div>
            <div className="mt-8 border-t pt-4">
              <Button
                variant="ghost"
                className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleLogoutClick}
              >
                <LogOut className="mr-3 h-4 w-4" />
                Logout
              </Button>
            </div>
          </nav>
        </div>
      </aside>
    </>
  );
}
