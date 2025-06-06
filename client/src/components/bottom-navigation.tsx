import { Link, useLocation } from "wouter";
import { Search, Package, Home, User, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

export function BottomNavigation() {
  const [location] = useLocation();
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return null; // Don't show navigation for unauthenticated users
  }

  const navItems = [
    {
      href: "/",
      icon: Search,
      label: "Scanner",
      active: location === "/",
    },
    {
      href: "/collection",
      icon: Package,
      label: "Collection",
      active: location === "/collection",
    },
    {
      href: "/manage",
      icon: ShoppingCart,
      label: "Seller",
      active: location.startsWith("/manage"),
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="grid grid-cols-3 h-16">
        {navItems.map((item) => (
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
        ))}
      </div>
    </nav>
  );
}