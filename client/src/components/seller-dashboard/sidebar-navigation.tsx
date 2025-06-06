import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  BarChart3, 
  Package, 
  ShoppingCart, 
  TrendingUp, 
  Settings,
  Users,
  FileText,
  PieChart,
  Activity,
  Target,
  Zap,
  AlertTriangle,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import { NavigationItem } from "./types";

interface SidebarNavigationProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  metrics?: {
    lowStockCount: number;
    activeListings: number;
    pendingOrders: number;
  };
}

// Navigation configuration following Single Responsibility Principle
const createNavigationStructure = (metrics: SidebarNavigationProps['metrics']): NavigationItem[] => [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'BarChart3',
    children: [
      { id: 'dashboard', label: 'Dashboard', icon: 'BarChart3' },
      { id: 'analytics', label: 'Analytics', icon: 'PieChart' },
      { id: 'reports', label: 'Reports', icon: 'FileText' }
    ]
  },
  {
    id: 'inventory',
    label: 'Inventory',
    icon: 'Package',
    badge: metrics?.lowStockCount ? `${metrics.lowStockCount}` : undefined,
    children: [
      { id: 'products', label: 'All Products', icon: 'Package' },
      { id: 'collections', label: 'Collections', icon: 'Users' },
      { id: 'transfers', label: 'Transfers', icon: 'Activity' }
    ]
  },
  {
    id: 'sales',
    label: 'Sales',
    icon: 'ShoppingCart',
    badge: metrics?.activeListings ? `${metrics.activeListings}` : undefined,
    children: [
      { id: 'orders', label: 'Orders', icon: 'ShoppingCart' },
      { id: 'abandoned', label: 'Abandoned Checkouts', icon: 'AlertTriangle' },
      { id: 'gift-cards', label: 'Gift Cards', icon: 'Target' }
    ]
  },
  {
    id: 'marketing',
    label: 'Marketing',
    icon: 'TrendingUp',
    children: [
      { id: 'campaigns', label: 'Campaigns', icon: 'Zap' },
      { id: 'automation', label: 'Automation', icon: 'Activity' },
      { id: 'seo', label: 'Search Engine Listing', icon: 'TrendingUp' }
    ]
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'Settings',
    children: [
      { id: 'general', label: 'General', icon: 'Settings' },
      { id: 'payments', label: 'Payments', icon: 'ShoppingCart' },
      { id: 'shipping', label: 'Shipping and Delivery', icon: 'Package' }
    ]
  }
];

const getIconComponent = (iconName: string) => {
  const icons = {
    BarChart3,
    Package,
    ShoppingCart,
    TrendingUp,
    Settings,
    Users,
    FileText,
    PieChart,
    Activity,
    Target,
    Zap,
    AlertTriangle
  };
  return icons[iconName as keyof typeof icons] || BarChart3;
};

export function SidebarNavigation({ activeSection, onSectionChange, metrics }: SidebarNavigationProps) {
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['overview', 'inventory']));
  
  const navigationItems = createNavigationStructure(metrics);

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const isChildActive = (item: NavigationItem): boolean => {
    if (item.children) {
      return item.children.some(child => child.id === activeSection);
    }
    return item.id === activeSection;
  };

  return (
    <div className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 h-screen flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <Package className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-lg">Card Shop</h1>
            <p className="text-xs text-gray-500">Seller Dashboard</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {navigationItems.map((section) => {
            const IconComponent = getIconComponent(section.icon);
            const isExpanded = expandedSections.has(section.id);
            const hasActiveChild = isChildActive(section);

            return (
              <div key={section.id}>
                <Button
                  variant={hasActiveChild ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-between text-left font-normal",
                    hasActiveChild && "bg-gray-100 dark:bg-gray-800"
                  )}
                  onClick={() => {
                    if (section.children) {
                      toggleSection(section.id);
                    } else {
                      onSectionChange(section.id);
                    }
                  }}
                >
                  <div className="flex items-center space-x-3">
                    <IconComponent className="h-4 w-4" />
                    <span>{section.label}</span>
                    {section.badge && (
                      <Badge variant="destructive" className="ml-auto">
                        {section.badge}
                      </Badge>
                    )}
                  </div>
                  {section.children && (
                    <div className="ml-auto">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </div>
                  )}
                </Button>

                {/* Sub-navigation */}
                {section.children && isExpanded && (
                  <div className="ml-4 mt-1 space-y-1">
                    {section.children.map((child) => {
                      const ChildIconComponent = getIconComponent(child.icon);
                      return (
                        <Button
                          key={child.id}
                          variant={child.id === activeSection ? "secondary" : "ghost"}
                          className="w-full justify-start text-left font-normal text-sm"
                          onClick={() => onSectionChange(child.id)}
                        >
                          <ChildIconComponent className="h-3 w-3 mr-3" />
                          {child.label}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="text-xs text-gray-500 text-center">
          <p>Trading Card Management</p>
          <p>Version 2.0.0</p>
        </div>
      </div>
    </div>
  );
}