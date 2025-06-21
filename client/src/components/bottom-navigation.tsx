import { Link, useLocation } from "wouter";
import { Search, Package, Home, User, ShoppingCart, ClipboardList, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  onClick?: () => void;
}

export function BottomNavigation() {
  const [location] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const isAdmin = user?.id === "20999260";

  const authenticatedNavItems = [
    {
      href: "/",
      icon: Home,
      label: "Home",
      active: location === "/",
    },
    {
      href: "/scanner",
      icon: Search,
      label: "Scanner",
      active: location === "/scanner",
    },
    {
      href: "/collection",
      icon: Package,
      label: "Collection",
      active: location === "/collection",
    },
    {
      href: "/orders",
      icon: ClipboardList,
      label: "Orders",
      active: location === "/orders",
    },
    {
      href: "/manage",
      icon: ShoppingCart,
      label: "Seller",
      active: location.startsWith("/manage"),
    },
  ];

  if (isAdmin) {
    authenticatedNavItems.push({
      href: "/admin",
      icon: Settings,
      label: "Admin",
      active: location === "/admin",
    });
  }

  const navItems: NavItem[] = isAuthenticated ? authenticatedNavItems : [
    {
      href: "/",
      icon: Home,
      label: "Home",
      active: location === "/",
    },
    {
      href: "/games",
      icon: Package,
      label: "Games",
      active: location === "/games" || location.startsWith("/game/"),
    },
    {
      href: "#",
      icon: User,
      label: "Sign In",
      active: false,
      onClick: () => window.location.href = "/api/login",
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className={cn(
        "grid h-16",
        isAuthenticated ? (isAdmin ? "grid-cols-6" : "grid-cols-5") : "grid-cols-3"
      )}>
        {navItems.map((item) => {
          if (item.onClick) {
            return (
              <div
                key={item.label}
                onClick={item.onClick}
                className={cn(
                  "flex flex-col items-center justify-center h-full text-xs font-medium transition-colors cursor-pointer",
                  item.active
                    ? "text-blue-600 bg-blue-50"
                    : "text-gray-600 hover:text-gray-900"
                )}
              >
                <item.icon className={cn("h-5 w-5 mb-1", item.active ? "text-blue-600" : "text-gray-600")} />
                <span>{item.label}</span>
              </div>
            );
          }
          
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex flex-col items-center justify-center h-full text-xs font-medium transition-colors cursor-pointer",
                  item.active
                    ? "text-blue-600 bg-blue-50"
                    : "text-gray-600 hover:text-gray-900"
                )}
              >
                <item.icon className={cn("h-5 w-5 mb-1", item.active ? "text-blue-600" : "text-gray-600")} />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}