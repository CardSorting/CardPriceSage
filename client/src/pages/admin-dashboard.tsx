import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Plus, Package, Trash2, Edit3, Edit, Settings, Menu, Shield, Database, Users, BarChart3, DollarSign, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";

const addProductSchema = z.object({
  cardName: z.string().min(1, "Card name is required"),
  setName: z.string().optional(),
  game: z.string().min(1, "Game is required"),
  condition: z.string().min(1, "Condition is required"),
  quantity: z.number().min(1, "Quantity must be at least 1"),
  estimatedValue: z.number().optional(),
  forSale: z.boolean().default(false),
  salePrice: z.number().optional(),
  notes: z.string().optional(),
});

const addCategorySchema = z.object({
  name: z.string().min(1, "Category name is required"),
  description: z.string().optional(),
});

type AddProductForm = z.infer<typeof addProductSchema>;
type AddCategoryForm = z.infer<typeof addCategorySchema>;

const ADMIN_SECTIONS = ["dashboard", "products", "product-categories", "add-product", "stores", "categories", "users", "analytics", "store-products", "store-category-products", "product-edit"];

interface NavItem {
  id: string;
  label: string;
  icon: string;
  children?: NavItem[];
}

const navigationItems: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "BarChart3"
  },
  {
    id: "products",
    label: "Product Management",
    icon: "Package",
    children: [
      { id: "products", label: "All Products", icon: "Package" },
      { id: "product-categories", label: "Category Overview", icon: "Database" },
      { id: "add-product", label: "Add Product", icon: "Plus" }
    ]
  },
  {
    id: "stores",
    label: "Stores",
    icon: "Database"
  },
  {
    id: "categories",
    label: "Categories",
    icon: "Database"
  },
  {
    id: "users",
    label: "Users",
    icon: "Users"
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: "BarChart3"
  }
];

function AdminSidebar({
  navigationItems,
  activeSection,
  expandedSections,
  onNavigate,
  onToggleSection
}: {
  navigationItems: NavItem[];
  activeSection: string;
  expandedSections: Set<string>;
  onNavigate: (sectionId: string) => void;
  onToggleSection: (sectionId: string) => void;
}) {
  const getIconComponent = (iconName: string) => {
    const icons: Record<string, any> = {
      BarChart3, Package, Plus, Database, Users, Settings, Shield
    };
    return icons[iconName] || Package;
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-900">
      <div className="p-6 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-red-600 rounded-lg flex items-center justify-center">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-lg">Admin Panel</h1>
            <p className="text-xs text-gray-500">System Management</p>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {navigationItems.map((section) => {
            const IconComponent = getIconComponent(section.icon);
            const isExpanded = expandedSections.has(section.id);
            const isActive = activeSection === section.id || 
              (section.children && section.children.some(child => child.id === activeSection));

            return (
              <div key={section.id}>
                <button
                  onClick={() => {
                    if (section.children) {
                      onToggleSection(section.id);
                    } else {
                      onNavigate(section.id);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <IconComponent className="h-5 w-5" />
                    <span>{section.label}</span>
                  </div>
                </button>

                {section.children && isExpanded && (
                  <div className="ml-6 mt-1 space-y-1">
                    {section.children.map((child) => {
                      const ChildIcon = getIconComponent(child.icon);
                      return (
                        <button
                          key={child.id}
                          onClick={() => onNavigate(child.id)}
                          className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                            activeSection === child.id
                              ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
                              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                          }`}
                        >
                          <ChildIcon className="h-4 w-4" />
                          <span>{child.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </ScrollArea>
    </div>
  );
}

export default function AdminDashboard() {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['products']));

  const getCurrentSection = (): string => {
    const pathSegments = location.split('/');
    
    // Check for /admin/product/edit/productId pattern
    if (pathSegments.length >= 5 && pathSegments[1] === 'admin' && pathSegments[2] === 'product' && pathSegments[3] === 'edit') {
      return 'product-edit';
    }
    // Check for /admin/store/userId/category/categoryName pattern
    if (pathSegments.length >= 6 && pathSegments[1] === 'admin' && pathSegments[2] === 'store' && pathSegments[4] === 'category') {
      return 'store-category-products';
    }
    // Check for /admin/store/userId pattern
    if (pathSegments.length >= 4 && pathSegments[1] === 'admin' && pathSegments[2] === 'store') {
      return 'store-products';
    }
    const section = pathSegments[2];
    return ADMIN_SECTIONS.includes(section) ? section : 'dashboard';
  };

  const getStoreUserId = (): string | null => {
    const pathSegments = location.split('/');
    // Extract userId from /admin/store/userId or /admin/store/userId/category/categoryName pattern
    if (pathSegments.length >= 4 && pathSegments[1] === 'admin' && pathSegments[2] === 'store') {
      return pathSegments[3];
    }
    return null;
  };

  const getCategoryName = (): string | null => {
    const pathSegments = location.split('/');
    // Extract category from /admin/store/userId/category/categoryName pattern
    if (pathSegments.length >= 6 && pathSegments[1] === 'admin' && pathSegments[2] === 'store' && pathSegments[4] === 'category') {
      return decodeURIComponent(pathSegments[5]);
    }
    return null;
  };

  const getProductId = (): string | null => {
    const pathSegments = location.split('/');
    // Extract productId from /admin/product/edit/productId pattern
    if (pathSegments.length >= 5 && pathSegments[1] === 'admin' && pathSegments[2] === 'product' && pathSegments[3] === 'edit') {
      return pathSegments[4];
    }
    return null;
  };

  const activeSection = getCurrentSection();

  // Queries
  const { data: products = [], isLoading: productsLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/products'],
    enabled: !!user
  });

  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ['/api/categories'],
    enabled: !!user
  });

  const { data: users = [], isLoading: usersLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/users'],
    enabled: !!user
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery<any>({
    queryKey: ['/api/admin/analytics'],
    enabled: !!user
  });

  // Forms
  const addProductForm = useForm<AddProductForm>({
    resolver: zodResolver(addProductSchema),
    defaultValues: {
      cardName: "",
      setName: "",
      game: "",
      condition: "",
      quantity: 1,
      estimatedValue: 0,
      forSale: false,
      salePrice: 0,
      notes: "",
    },
  });

  const addCategoryForm = useForm<AddCategoryForm>({
    resolver: zodResolver(addCategorySchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  // Mutations
  const addProductMutation = useMutation({
    mutationFn: async (data: AddProductForm) => {
      const productData = {
        ...data,
        estimatedValue: data.estimatedValue ? Math.round(data.estimatedValue * 100) : null,
        salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
      };
      return await fetch('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify(productData),
        headers: { 'Content-Type': 'application/json' },
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({ title: "Product added successfully!" });
      addProductForm.reset();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
    },
    onError: (error: any) => {
      toast({ title: "Error adding product", description: error.message, variant: "destructive" });
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (productId: number) => {
      return await fetch(`/api/admin/products/${productId}`, {
        method: 'DELETE',
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({ title: "Product deleted successfully!" });
      // Invalidate all product-related queries
      queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/analytics'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      // Invalidate all store-specific queries
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey[0] as string;
          return key?.includes('/api/admin/products') || 
                 key?.includes('/api/cards') || 
                 key?.includes('/api/marketplace');
        }
      });
    },
    onError: (error: any) => {
      toast({ title: "Error deleting product", description: error.message, variant: "destructive" });
    },
  });

  const addCategoryMutation = useMutation({
    mutationFn: async (data: AddCategoryForm) => {
      return await fetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify(data),
        headers: { 'Content-Type': 'application/json' },
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({ title: "Category created successfully!" });
      addCategoryForm.reset();
      queryClient.invalidateQueries({ queryKey: ['/api/categories'] });
    },
    onError: (error: any) => {
      toast({ title: "Error creating category", description: error.message, variant: "destructive" });
    },
  });

  const onAddProduct = (data: AddProductForm) => {
    addProductMutation.mutate(data);
  };

  const onAddCategory = (data: AddCategoryForm) => {
    addCategoryMutation.mutate(data);
  };

  const handleDeleteProduct = (productId: number) => {
    if (confirm("Are you sure you want to delete this product?")) {
      deleteProductMutation.mutate(productId);
    }
  };

  const handleNavigation = (sectionId: string) => {
    setSidebarOpen(false);
    // Use window.history to navigate to admin sections
    window.history.pushState({}, '', `/admin/${sectionId}`);
    // Trigger a re-render by updating the location state
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const handleToggleSection = (sectionId: string) => {
    setExpandedSections(prev => {
      const newSections = new Set(prev);
      if (newSections.has(sectionId)) {
        newSections.delete(sectionId);
      } else {
        newSections.add(sectionId);
      }
      return newSections;
    });
  };

  const gameOptions = [
    "Pokemon",
    "Magic: The Gathering",
    "Yu-Gi-Oh!",
    "Dragon Ball Super",
    "One Piece",
    "Digimon",
    "Flesh and Blood",
    "Accessories"
  ];

  const conditionOptions = [
    "Near Mint",
    "Lightly Played",
    "Moderately Played",
    "Heavily Played",
    "Damaged"
  ];

  const renderSectionContent = () => {
    switch (activeSection) {
      case 'dashboard':
        return <AdminOverview />;
      case 'products':
        return <ProductsManagement />;
      case 'product-categories':
        return <ProductCategoriesOverview />;
      case 'add-product':
        return <AddProductForm />;
      case 'stores':
        return <StoresManagement />;
      case 'store-products':
        return <StoreProductsManagement storeUserId={getStoreUserId()} />;
      case 'store-category-products':
        return <StoreCategoryProductsManagement storeUserId={getStoreUserId()} categoryName={getCategoryName()} />;
      case 'product-edit':
        return <ProductEditForm productId={getProductId()} />;
      case 'categories':
        return <CategoriesManagement />;
      case 'users':
        return <UsersManagement />;
      case 'analytics':
        return <AnalyticsOverview />;
      default:
        return <AdminOverview />;
    }
  };

  function AdminOverview() {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">System overview and management</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Products</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{products.length}</p>
                </div>
                <Package className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Categories</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{categories.length}</p>
                </div>
                <Database className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">For Sale</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {products.filter((p: any) => p.forSale).length}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-yellow-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Value</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    ${products.reduce((sum: number, p: any) => sum + (p.estimatedValue || 0), 0) / 100}
                  </p>
                </div>
                <BarChart3 className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  function ProductCategoriesOverview() {
    const [searchTerm, setSearchTerm] = useState<string>('');

    // Group products by game/category for overview
    const categoryStats = Object.entries(
      products.reduce((acc: any, product: any) => {
        const game = product.game || 'Unknown';
        if (!acc[game]) {
          acc[game] = {
            total: 0,
            forSale: 0,
            totalValue: 0,
            users: new Set()
          };
        }
        acc[game].total++;
        if (product.forSale) acc[game].forSale++;
        if (product.salePrice) acc[game].totalValue += product.salePrice;
        acc[game].users.add(product.userId);
        return acc;
      }, {})
    ).map(([game, stats]: [string, any]) => ({
      game,
      ...stats,
      users: stats.users.size
    }));

    // Filter categories based on search
    const filteredCategories = categoryStats.filter((category: any) => {
      if (searchTerm && !category.game.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Product Categories Overview</h1>
            <p className="text-gray-600 dark:text-gray-400">
              Overview of {filteredCategories.length} product categories
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => handleNavigation('products')} variant="outline">
              View All Products
            </Button>
            <Button onClick={() => handleNavigation('add-product')} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Product
            </Button>
          </div>
        </div>

        {/* Search */}
        <Card>
          <CardContent className="p-4">
            <div className="max-w-md">
              <Label htmlFor="category-search">Search Categories</Label>
              <Input
                id="category-search"
                placeholder="Search by game name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Category Overview Cards */}
        {filteredCategories.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {categoryStats.length === 0 ? 'No products found.' : 'No categories found matching your search.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCategories.map((category: any) => (
              <Card 
                key={category.game} 
                className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105"
                onClick={() => {
                  // Navigate to products page with game filter applied
                  window.history.pushState({}, '', `/admin/products?game=${encodeURIComponent(category.game)}`);
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                      <Package className="h-6 w-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white truncate">
                        {category.game}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {category.total} product{category.total !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                      <div className="text-xs font-medium text-green-600 dark:text-green-400 uppercase tracking-wide">
                        For Sale
                      </div>
                      <div className="text-lg font-semibold text-gray-900 dark:text-white mt-1">
                        {category.forSale}
                      </div>
                    </div>
                    
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                      <div className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                        Sellers
                      </div>
                      <div className="text-lg font-semibold text-gray-900 dark:text-white mt-1">
                        {category.users}
                      </div>
                    </div>
                  </div>
                  
                  {category.totalValue > 0 && (
                    <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                      <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                        Total Listed Value
                      </div>
                      <div className="text-lg font-semibold text-green-600 mt-1">
                        ${(category.totalValue / 100).toFixed(2)}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {category.total} total
                    </Badge>
                    {category.forSale > 0 && (
                      <Badge variant="default" className="text-xs">
                        {category.forSale} listed
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  function ProductsManagement() {
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [filterUser, setFilterUser] = useState<string>('all');
    const [filterGame, setFilterGame] = useState<string>('all');
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set());

    // Check URL parameters on component mount to pre-filter
    useEffect(() => {
      const urlParams = new URLSearchParams(window.location.search);
      const userParam = urlParams.get('user');
      const gameParam = urlParams.get('game');
      
      if (userParam) {
        setFilterUser(userParam);
      }
      if (gameParam) {
        setFilterGame(gameParam);
      }
      
      // Clear the URL parameters after setting the filters
      if (userParam || gameParam) {
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete('user');
        newUrl.searchParams.delete('game');
        window.history.replaceState({}, '', newUrl.toString());
      }
    }, []);

    // Filter products based on current filters
    const filteredProducts = products.filter((product: any) => {
      if (filterStatus !== 'all') {
        if (filterStatus === 'for-sale' && !product.forSale) return false;
        if (filterStatus === 'not-for-sale' && product.forSale) return false;
      }
      if (filterUser !== 'all' && product.userId !== filterUser) return false;
      if (filterGame !== 'all' && product.game !== filterGame) return false;
      if (searchTerm && !product.cardName.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });

    // Get unique users for filter
    const uniqueUsers = Array.from(new Set(products.map((p: any) => p.userId)))
      .map(userId => {
        const user = users.find((u: any) => u.id === userId);
        return { id: userId, name: user?.displayName || user?.email || `User ${userId}` };
      });

    // Get unique games for filter
    const uniqueGames = Array.from(new Set(products.map((p: any) => p.game).filter(Boolean)))
      .sort();

    const bulkUpdateMutation = useMutation({
      mutationFn: async ({ action, productIds }: { action: string, productIds: number[] }) => {
        return await fetch('/api/admin/products/bulk', {
          method: 'PATCH',
          body: JSON.stringify({ action, productIds }),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "Products updated successfully!" });
        setSelectedProducts(new Set());
        queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
      },
      onError: (error: any) => {
        toast({ title: "Error updating products", description: error.message, variant: "destructive" });
      },
    });

    const handleBulkAction = (action: string) => {
      if (selectedProducts.size === 0) {
        toast({ title: "No products selected", variant: "destructive" });
        return;
      }
      bulkUpdateMutation.mutate({ action, productIds: Array.from(selectedProducts) });
    };

    const toggleProductSelection = (productId: number) => {
      const newSelection = new Set(selectedProducts);
      if (newSelection.has(productId)) {
        newSelection.delete(productId);
      } else {
        newSelection.add(productId);
      }
      setSelectedProducts(newSelection);
    };

    const selectAllFiltered = () => {
      const allFilteredIds = new Set(filteredProducts.map((p: any) => p.id));
      setSelectedProducts(allFilteredIds);
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Product Management</h1>
            <p className="text-gray-600 dark:text-gray-400">
              {filteredProducts.length} of {products.length} products
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => handleNavigation('add-product')} className="bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4 mr-2" />
              Add Product
            </Button>
          </div>
        </div>

        {/* Filters and Search */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <Label htmlFor="search">Search Products</Label>
                <Input
                  id="search"
                  placeholder="Search by card name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="game-filter">Game</Label>
                <Select value={filterGame} onValueChange={setFilterGame}>
                  <SelectTrigger data-game-filter>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Games</SelectItem>
                    {uniqueGames.map((game) => (
                      <SelectItem key={game} value={game}>
                        {game}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="status-filter">Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Products</SelectItem>
                    <SelectItem value="for-sale">For Sale</SelectItem>
                    <SelectItem value="not-for-sale">Not For Sale</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="user-filter">User</Label>
                <Select value={filterUser} onValueChange={setFilterUser}>
                  <SelectTrigger data-user-filter>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    {uniqueUsers.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => {
                  setFilterStatus('all');
                  setFilterUser('all');
                  setFilterGame('all');
                  setSearchTerm('');
                }}>
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions */}
        {selectedProducts.size > 0 && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {selectedProducts.size} product(s) selected
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('approve')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('hide')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Hide
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleBulkAction('delete')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedProducts(new Set())}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {productsLoading ? (
          <div className="text-center py-8">Loading products...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No products found matching your filters.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={selectAllFiltered}>
                Select All Filtered ({filteredProducts.length})
              </Button>
            </div>
            
            {/* Product List Table */}
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-800 border-b">
                      <tr>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">
                          <input
                            type="checkbox"
                            checked={selectedProducts.size === filteredProducts.length && filteredProducts.length > 0}
                            onChange={selectAllFiltered}
                            className="mr-2"
                          />
                          Product
                        </th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Game</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Owner</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Condition</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Qty</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Price</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Status</th>
                        <th className="text-left p-4 font-medium text-gray-900 dark:text-white">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((product: any) => {
                        const user = users.find((u: any) => u.id === product.userId);
                        const isSelected = selectedProducts.has(product.id);
                        
                        return (
                          <tr key={product.id} className={`border-b hover:bg-gray-50 dark:hover:bg-gray-800 ${isSelected ? 'bg-blue-50 dark:bg-blue-900/20' : ''}`}>
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleProductSelection(product.id)}
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-gray-900 dark:text-white truncate">
                                    {product.cardName}
                                  </p>
                                  {product.setName && (
                                    <p className="text-xs text-gray-500 truncate">
                                      {product.setName}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="text-sm text-gray-900 dark:text-white">
                                {product.game || 'Unknown'}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="text-sm">
                                <p className="text-gray-900 dark:text-white">
                                  {user?.displayName || user?.email || `User ${product.userId}`}
                                </p>
                                <p className="text-xs text-gray-500">ID: {product.userId}</p>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className="text-sm text-gray-900 dark:text-white">
                                {product.condition}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className="text-sm text-gray-900 dark:text-white">
                                {product.quantity}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="text-sm">
                                {product.salePrice ? (
                                  <span className="text-green-600 font-medium">
                                    ${(product.salePrice / 100).toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                                {product.estimatedValue && (
                                  <p className="text-xs text-gray-500">
                                    Est: ${(product.estimatedValue / 100).toFixed(2)}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="p-4">
                              {product.forSale ? (
                                <Badge variant="default" className="text-xs">For Sale</Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs">Not Listed</Badge>
                              )}
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    window.open(`/product/${product.id}`, '_blank');
                                  }}
                                  className="h-8 w-8 p-0"
                                  title="View Product"
                                >
                                  <Package className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    window.location.href = `/admin/product/edit/${product.id}`;
                                  }}
                                  className="h-8 w-8 p-0"
                                  title="Edit Product"
                                >
                                  <Edit className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteProduct(product.id)}
                                  disabled={deleteProductMutation.isPending}
                                  className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                  title="Delete Product"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  function ProductEditForm({ productId }: { productId: string | null }) {
    const { toast } = useToast();
    const queryClient = useQueryClient();

    if (!productId) {
      return (
        <div className="text-center py-8 text-gray-500">
          Invalid product ID
        </div>
      );
    }

    // Get the product to edit
    const product = products.find((p: any) => p.id === parseInt(productId));
    
    if (!product) {
      return (
        <div className="text-center py-8 text-gray-500">
          Product not found
        </div>
      );
    }

    const editForm = useForm<AddProductForm>({
      resolver: zodResolver(addProductSchema),
      defaultValues: {
        cardName: product.cardName || "",
        setName: product.setName || "",
        game: product.game || "",
        condition: product.condition || "Near Mint",
        quantity: product.quantity || 1,
        estimatedValue: product.estimatedValue ? product.estimatedValue / 100 : 0,
        forSale: product.forSale || false,
        salePrice: product.salePrice ? product.salePrice / 100 : 0,
        notes: product.notes || "",
      },
    });

    const updateProductMutation = useMutation({
      mutationFn: async (data: AddProductForm) => {
        return await fetch(`/api/admin/products/${productId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...data,
            salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
            estimatedValue: data.estimatedValue || null,
          }),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "Product updated successfully!" });
        queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
        // Go back to the previous page
        window.history.back();
      },
      onError: (error: any) => {
        toast({ title: "Error updating product", description: error.message, variant: "destructive" });
      },
    });

    const onSubmit = (data: AddProductForm) => {
      updateProductMutation.mutate(data);
    };

    const productOwner = users.find((u: any) => u.id === product.userId);

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.history.back()}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back
              </Button>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              Edit Product
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Editing "{product.cardName}" owned by {productOwner?.email || 'Unknown User'}
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Product Information</CardTitle>
            <CardDescription>Update the product details below</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={editForm.control}
                    name="cardName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Card Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter card name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="setName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Set Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter set name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="game"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Game/Category *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select game/category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {gameOptions.map((game) => (
                              <SelectItem key={game} value={game}>
                                {game}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="condition"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Condition *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select condition" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {conditionOptions.map((condition) => (
                              <SelectItem key={condition} value={condition}>
                                {condition}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="1"
                            placeholder="Enter quantity"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={editForm.control}
                    name="estimatedValue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estimated Value ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <FormField
                    control={editForm.control}
                    name="forSale"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            List for sale
                          </FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>

                {editForm.watch("forSale") && (
                  <FormField
                    control={editForm.control}
                    name="salePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sale Price ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={editForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Additional notes about this card"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex gap-3">
                  <Button
                    type="submit"
                    disabled={updateProductMutation.isPending}
                    className="flex-1"
                  >
                    {updateProductMutation.isPending ? "Updating..." : "Update Product"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => window.history.back()}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    );
  }

  function AddProductForm() {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Add New Product</h1>
          <p className="text-gray-600 dark:text-gray-400">Manually add a new product to the marketplace</p>
        </div>

        <Card>
          <CardContent className="p-6">
            <Form {...addProductForm}>
              <form onSubmit={addProductForm.handleSubmit(onAddProduct)} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={addProductForm.control}
                    name="cardName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Card Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter card name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addProductForm.control}
                    name="setName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Set Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter set name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addProductForm.control}
                    name="game"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Game *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a game" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {gameOptions.map((game) => (
                              <SelectItem key={game} value={game}>
                                {game}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addProductForm.control}
                    name="condition"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Condition *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select condition" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {conditionOptions.map((condition) => (
                              <SelectItem key={condition} value={condition}>
                                {condition}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addProductForm.control}
                    name="quantity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quantity *</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="Enter quantity"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addProductForm.control}
                    name="estimatedValue"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estimated Value ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <FormField
                    control={addProductForm.control}
                    name="forSale"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            List for sale
                          </FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />
                </div>

                {addProductForm.watch("forSale") && (
                  <FormField
                    control={addProductForm.control}
                    name="salePrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sale Price ($)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            {...field}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={addProductForm.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Additional notes about this card"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full"
                  disabled={addProductMutation.isPending}
                >
                  {addProductMutation.isPending ? "Adding Product..." : "Add Product"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    );
  }

  function StoreProductsManagement({ storeUserId }: { storeUserId: string | null }) {
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set());

    if (!storeUserId) {
      return (
        <div className="text-center py-8 text-gray-500">
          Invalid store ID
        </div>
      );
    }

    // Find the store user
    const storeUser = users.find((u: any) => u.id === storeUserId);
    const storeProducts = products.filter((product: any) => product.userId === storeUserId);
    
    // Filter products based on search
    const filteredProducts = storeProducts.filter((product: any) => {
      if (searchTerm && !product.cardName.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });

    const bulkUpdateMutation = useMutation({
      mutationFn: async ({ action, productIds }: { action: string, productIds: number[] }) => {
        return await fetch('/api/admin/products/bulk', {
          method: 'PATCH',
          body: JSON.stringify({ action, productIds }),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "Products updated successfully!" });
        setSelectedProducts(new Set());
        queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
      },
      onError: (error: any) => {
        toast({ title: "Error updating products", description: error.message, variant: "destructive" });
      },
    });

    const handleBulkAction = (action: string) => {
      if (selectedProducts.size === 0) {
        toast({ title: "No products selected", variant: "destructive" });
        return;
      }
      bulkUpdateMutation.mutate({ action, productIds: Array.from(selectedProducts) });
    };

    const toggleProductSelection = (productId: number) => {
      const newSelection = new Set(selectedProducts);
      if (newSelection.has(productId)) {
        newSelection.delete(productId);
      } else {
        newSelection.add(productId);
      }
      setSelectedProducts(newSelection);
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.location.href = '/admin/stores'}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back to Stores
              </Button>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {storeUser?.storeName || 'Unnamed Store'} - Products
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Managing {filteredProducts.length} of {storeProducts.length} products for {storeUser?.email}
            </p>
          </div>
        </div>

        {/* Store Info Card */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                  Store Owner
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {storeUser?.displayName || storeUser?.email}
                </div>
                <div className="text-xs text-gray-500">ID: {storeUserId}</div>
              </div>
              
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-green-600 dark:text-green-400 uppercase tracking-wide">
                  Total Products
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {storeProducts.length}
                </div>
              </div>
              
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wide">
                  For Sale
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {storeProducts.filter((p: any) => p.forSale).length}
                </div>
              </div>
              
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                  Store Status
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {storeProducts.length > 0 ? 'Active' : 'Inactive'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Search */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="product-search">Search Products</Label>
                <Input
                  id="product-search"
                  placeholder="Search by card name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => setSearchTerm('')}>
                  Clear Search
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions */}
        {selectedProducts.size > 0 && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {selectedProducts.size} product(s) selected
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('approve')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('hide')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Hide
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleBulkAction('delete')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedProducts(new Set())}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {productsLoading ? (
          <div className="text-center py-8">Loading products...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {storeProducts.length === 0 ? 'This store has no products.' : 'No products found matching your search.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Show category cards as overview tiles */}
            {Object.entries(
              filteredProducts.reduce((acc: any, product: any) => {
                const game = product.game || 'Unknown';
                if (!acc[game]) acc[game] = [];
                acc[game].push(product);
                return acc;
              }, {})
            ).map(([game, gameProducts]: [string, any]) => (
              <Card 
                key={game} 
                className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-105"
                onClick={() => {
                  // Navigate to category-specific products page
                  window.location.href = `/admin/store/${storeUserId}/category/${encodeURIComponent(game)}`;
                }}
              >
                <CardContent className="p-6">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                      <Package className="h-6 w-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        {game}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {gameProducts.length} product{gameProducts.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-gray-400" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                      <div className="text-xs font-medium text-green-600 dark:text-green-400 uppercase tracking-wide">
                        For Sale
                      </div>
                      <div className="text-lg font-bold text-green-700 dark:text-green-300">
                        {gameProducts.filter((p: any) => p.forSale).length}
                      </div>
                    </div>
                    
                    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                      <div className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                        In Stock
                      </div>
                      <div className="text-lg font-bold text-blue-700 dark:text-blue-300">
                        {gameProducts.reduce((sum: number, p: any) => sum + p.quantity, 0)}
                      </div>
                    </div>
                  </div>
                  
                  <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>Recent products</span>
                      <span>
                        {gameProducts.slice(0, 3).map((p: any, i: number) => (
                          <span key={p.id}>
                            {i > 0 && ', '}
                            {p.cardName.length > 15 ? p.cardName.substring(0, 15) + '...' : p.cardName}
                          </span>
                        ))}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  function StoreCategoryProductsManagement({ storeUserId, categoryName }: { storeUserId: string | null, categoryName: string | null }) {
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set());

    if (!storeUserId || !categoryName) {
      return (
        <div className="text-center py-8 text-gray-500">
          Invalid store or category
        </div>
      );
    }

    // Find the store user and filter products by category
    const storeUser = users.find((u: any) => u.id === storeUserId);
    const categoryProducts = products.filter((product: any) => 
      product.userId === storeUserId && product.game === categoryName
    );
    
    // Filter products based on search
    const filteredProducts = categoryProducts.filter((product: any) => {
      if (searchTerm && !product.cardName.toLowerCase().includes(searchTerm.toLowerCase())) return false;
      return true;
    });

    const bulkUpdateMutation = useMutation({
      mutationFn: async ({ action, productIds }: { action: string, productIds: number[] }) => {
        return await fetch('/api/admin/products/bulk', {
          method: 'PATCH',
          body: JSON.stringify({ action, productIds }),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "Products updated successfully!" });
        setSelectedProducts(new Set());
        queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
      },
      onError: (error: any) => {
        toast({ title: "Error updating products", description: error.message, variant: "destructive" });
      },
    });

    const handleBulkAction = (action: string) => {
      if (selectedProducts.size === 0) {
        toast({ title: "No products selected", variant: "destructive" });
        return;
      }
      bulkUpdateMutation.mutate({ action, productIds: Array.from(selectedProducts) });
    };

    const toggleProductSelection = (productId: number) => {
      const newSelection = new Set(selectedProducts);
      if (newSelection.has(productId)) {
        newSelection.delete(productId);
      } else {
        newSelection.add(productId);
      }
      setSelectedProducts(newSelection);
    };

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.location.href = `/admin/store/${storeUserId}`}
                className="text-gray-600 hover:text-gray-900"
              >
                ← Back to Store
              </Button>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {categoryName} Products - {storeUser?.storeName || 'Unnamed Store'}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Managing {filteredProducts.length} of {categoryProducts.length} {categoryName} products for {storeUser?.email}
            </p>
          </div>
        </div>

        {/* Category Info Card */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-purple-600 dark:text-purple-400 uppercase tracking-wide">
                  Category
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {categoryName}
                </div>
              </div>
              
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-green-600 dark:text-green-400 uppercase tracking-wide">
                  Total Products
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {categoryProducts.length}
                </div>
              </div>
              
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400 uppercase tracking-wide">
                  For Sale
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {categoryProducts.filter((p: any) => p.forSale).length}
                </div>
              </div>
              
              <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-3">
                <div className="text-xs font-medium text-orange-600 dark:text-orange-400 uppercase tracking-wide">
                  Total Stock
                </div>
                <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                  {categoryProducts.reduce((sum: number, p: any) => sum + p.quantity, 0)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Search */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="product-search">Search {categoryName} Products</Label>
                <Input
                  id="product-search"
                  placeholder="Search by card name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => setSearchTerm('')}>
                  Clear Search
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Actions */}
        {selectedProducts.size > 0 && (
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {selectedProducts.size} product(s) selected
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('approve')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleBulkAction('hide')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Hide
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleBulkAction('delete')}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    Delete
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedProducts(new Set())}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {productsLoading ? (
          <div className="text-center py-8">Loading products...</div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            {categoryProducts.length === 0 ? `No ${categoryName} products found in this store.` : 'No products found matching your search.'}
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredProducts.map((product: any) => {
              const isSelected = selectedProducts.has(product.id);
              
              return (
                <Card key={product.id} className={isSelected ? 'ring-2 ring-blue-500' : ''}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleProductSelection(product.id)}
                        className="mt-2"
                      />
                      
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-gray-900 dark:text-white">
                            {product.cardName}
                          </h3>
                          {product.forSale && (
                            <Badge variant="default">For Sale</Badge>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Details:</span>
                            <p className="text-gray-900 dark:text-white">
                              {product.condition} • Qty: {product.quantity}
                            </p>
                            {product.setName && (
                              <p className="text-xs text-gray-500">Set: {product.setName}</p>
                            )}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Price:</span>
                            {product.salePrice ? (
                              <p className="text-green-600 font-medium">
                                ${(product.salePrice / 100).toFixed(2)}
                              </p>
                            ) : (
                              <p className="text-gray-500">Not for sale</p>
                            )}
                          </div>
                          <div>
                            <span className="font-medium text-gray-600 dark:text-gray-400">Added:</span>
                            <p className="text-gray-900 dark:text-white">
                              {new Date(product.createdAt).toLocaleDateString()}
                            </p>
                            {product.updatedAt !== product.createdAt && (
                              <p className="text-xs text-gray-500">
                                Updated: {new Date(product.updatedAt).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            window.open(`/product/${product.id}`, '_blank');
                          }}
                        >
                          View
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            window.location.href = `/admin/product/edit/${product.id}`;
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteProduct(product.id)}
                          disabled={deleteProductMutation.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function StoresManagement() {
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<string>('all');

    // Filter stores based on search and status
    const storesWithData = users.filter((user: any) => user.storeName || user.totalCards > 0);
    const filteredStores = storesWithData.filter((user: any) => {
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        if (!((user.storeName || '').toLowerCase().includes(searchLower) || 
              (user.email || '').toLowerCase().includes(searchLower) ||
              (user.displayName || '').toLowerCase().includes(searchLower))) {
          return false;
        }
      }
      if (filterStatus === 'active' && user.totalCards === 0) return false;
      if (filterStatus === 'inactive' && user.totalCards > 0) return false;
      return true;
    });

    const updateStoreMutation = useMutation({
      mutationFn: async ({ userId, updates }: { userId: string, updates: any }) => {
        return await fetch(`/api/admin/users/${userId}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "Store updated successfully!" });
        queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      },
      onError: (error: any) => {
        toast({ title: "Error updating store", description: error.message, variant: "destructive" });
      },
    });

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Store Management</h1>
            <p className="text-gray-600 dark:text-gray-400">
              {filteredStores.length} of {storesWithData.length} stores
            </p>
          </div>
        </div>

        {/* Filters and Search */}
        <Card>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="store-search">Search Stores</Label>
                <Input
                  id="store-search"
                  placeholder="Search by store name or owner email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="store-status-filter">Status</Label>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Stores</SelectItem>
                    <SelectItem value="active">Active (Has Products)</SelectItem>
                    <SelectItem value="inactive">Inactive (No Products)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button variant="outline" onClick={() => {
                  setSearchTerm('');
                  setFilterStatus('all');
                }}>
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {usersLoading ? (
          <div className="text-center py-8">Loading stores...</div>
        ) : filteredStores.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No stores found matching your filters.
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredStores.map((user: any) => (
              <Card key={user.id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                          <Database className="h-6 w-6 text-white" />
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                            {user.storeName || 'Unnamed Store'}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            {user.displayName || user.email}
                          </p>
                        </div>
                        <div className="ml-auto">
                          {user.totalCards > 0 ? (
                            <Badge variant="default" className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300">
                              Active
                            </Badge>
                          ) : (
                            <Badge variant="secondary">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                            Owner Email
                          </div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                            {user.email}
                          </div>
                        </div>
                        
                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                            Store Name
                          </div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                            {user.storeName || 'Not set'}
                          </div>
                        </div>
                        
                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                            Total Products
                          </div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                            {user.totalCards || 0}
                          </div>
                        </div>
                        
                        <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                          <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                            For Sale
                          </div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white mt-1">
                            {user.cardsForSale || 0}
                          </div>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <span className="font-medium text-gray-600 dark:text-gray-400">User ID:</span>
                          <p className="text-gray-900 dark:text-white font-mono">{user.id}</p>
                        </div>
                        <div>
                          <span className="font-medium text-gray-600 dark:text-gray-400">Joined:</span>
                          <p className="text-gray-900 dark:text-white">
                            {new Date(user.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div>
                          <span className="font-medium text-gray-600 dark:text-gray-400">Rating:</span>
                          <p className="text-gray-900 dark:text-white">
                            {user.rating ? `${user.rating.toFixed(1)} (${user.reviewCount} reviews)` : 'No reviews'}
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-col gap-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Navigate to store view
                          if (user.storeName) {
                            window.open(`/store/${user.storeName}`, '_blank');
                          }
                        }}
                        disabled={!user.storeName}
                      >
                        View Store
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          // Navigate to dedicated store products page
                          window.location.href = `/admin/store/${user.id}`;
                        }}
                      >
                        View Products
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  function CategoriesManagement() {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Categories</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage product categories</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Existing Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {categories.map((category: any) => (
                  <div
                    key={category.id}
                    className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-lg"
                  >
                    <div>
                      <p className="font-medium">{category.name}</p>
                      {category.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {category.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Add New Category</CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...addCategoryForm}>
                <form onSubmit={addCategoryForm.handleSubmit(onAddCategory)} className="space-y-4">
                  <FormField
                    control={addCategoryForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Category Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter category name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={addCategoryForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Enter category description"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    disabled={addCategoryMutation.isPending}
                  >
                    {addCategoryMutation.isPending ? "Creating Category..." : "Create Category"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  function UsersManagement() {
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [editingUser, setEditingUser] = useState<any>(null);

    const updateUserMutation = useMutation({
      mutationFn: async ({ userId, updates }: { userId: string, updates: any }) => {
        return await fetch(`/api/admin/users/${userId}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
          headers: { 'Content-Type': 'application/json' },
        }).then(res => res.json());
      },
      onSuccess: () => {
        toast({ title: "User updated successfully!" });
        setEditingUser(null);
        queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      },
      onError: (error: any) => {
        toast({ title: "Error updating user", description: error.message, variant: "destructive" });
      },
    });

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">User Management</h1>
            <p className="text-gray-600 dark:text-gray-400">Manage users and their store settings ({users.length} total)</p>
          </div>
        </div>

        {usersLoading ? (
          <div className="text-center py-8">Loading users...</div>
        ) : (
          <div className="grid gap-6">
            <Card>
              <CardHeader>
                <CardTitle>All Users</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {users.map((user: any) => (
                    <div key={user.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                              <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <h3 className="font-medium text-gray-900 dark:text-white">{user.displayName || user.email}</h3>
                              <p className="text-sm text-gray-500">{user.email}</p>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Store Name:</span>
                              <p className="text-gray-900 dark:text-white">{user.storeName || 'Not set'}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Total Cards:</span>
                              <p className="text-gray-900 dark:text-white">{user.totalCards || 0}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">For Sale:</span>
                              <p className="text-gray-900 dark:text-white">{user.cardsForSale || 0}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Rating:</span>
                              <p className="text-gray-900 dark:text-white">
                                {user.rating ? `${user.rating.toFixed(1)} (${user.reviewCount} reviews)` : 'No reviews'}
                              </p>
                            </div>
                          </div>

                          {editingUser?.id === user.id && (
                            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                              <div className="flex gap-3">
                                <Input
                                  placeholder="Store name"
                                  value={editingUser.storeName || ''}
                                  onChange={(e) => setEditingUser({...editingUser, storeName: e.target.value})}
                                  className="flex-1"
                                />
                                <Button 
                                  onClick={() => updateUserMutation.mutate({
                                    userId: user.id,
                                    updates: { storeName: editingUser.storeName }
                                  })}
                                  disabled={updateUserMutation.isPending}
                                >
                                  Save
                                </Button>
                                <Button 
                                  variant="outline" 
                                  onClick={() => setEditingUser(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingUser(user)}
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedUser(selectedUser?.id === user.id ? null : user)}
                          >
                            {selectedUser?.id === user.id ? 'Hide' : 'Details'}
                          </Button>
                        </div>
                      </div>

                      {selectedUser?.id === user.id && (
                        <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">User ID:</span>
                              <p className="text-gray-900 dark:text-white font-mono">{user.id}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Joined:</span>
                              <p className="text-gray-900 dark:text-white">
                                {new Date(user.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-600 dark:text-gray-400">Last Updated:</span>
                              <p className="text-gray-900 dark:text-white">
                                {new Date(user.updatedAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    );
  }

  function AnalyticsOverview() {
    if (analyticsLoading) {
      return (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics</h1>
            <p className="text-gray-600 dark:text-gray-400">Loading system analytics...</p>
          </div>
          <div className="text-center py-8">Loading analytics data...</div>
        </div>
      );
    }

    const overview = analytics?.overview || {};
    const distributions = analytics?.distributions || {};
    const trends = analytics?.trends || {};

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Analytics Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">System performance and insights</p>
        </div>
        
        {/* Overview Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Revenue</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    ${(overview.totalRevenue || 0).toFixed(2)}
                  </p>
                </div>
                <DollarSign className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{overview.totalOrders || 0}</p>
                </div>
                <Package className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Avg Order Value</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    ${(overview.avgOrderValue || 0).toFixed(2)}
                  </p>
                </div>
                <BarChart3 className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Monthly Sales Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Sales Trends (Last 6 Months)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {trends.monthlySales?.map((month: any, index: number) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium">{month.month}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{month.sales} orders</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">${(month.revenue / 100).toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Distribution Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Game Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(distributions.games || {}).map(([game, count]) => (
                  <div key={game} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{game}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ 
                            width: `${((count as number) / Math.max(...Object.values(distributions.games || {})) * 100)}%` 
                          }}
                        />
                      </div>
                      <span className="text-sm text-gray-600 dark:text-gray-400 w-8 text-right">
                        {count as number}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Card Condition Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(distributions.conditions || {}).map(([condition, count]) => (
                  <div key={condition} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{condition}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className="bg-green-600 h-2 rounded-full" 
                          style={{ 
                            width: `${((count as number) / Math.max(...Object.values(distributions.conditions || {})) * 100)}%` 
                          }}
                        />
                      </div>
                      <span className="text-sm text-gray-600 dark:text-gray-400 w-8 text-right">
                        {count as number}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      <div className="flex h-screen">
        {/* Desktop Sidebar */}
        <div className="hidden lg:flex w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700">
          <AdminSidebar
            navigationItems={navigationItems}
            activeSection={activeSection}
            expandedSections={expandedSections}
            onNavigate={handleNavigation}
            onToggleSection={handleToggleSection}
          />
        </div>

        {/* Mobile Sidebar */}
        <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
          <SheetContent side="left" className="p-0 w-64">
            <AdminSidebar
              navigationItems={navigationItems}
              activeSection={activeSection}
              expandedSections={expandedSections}
              onNavigate={handleNavigation}
              onToggleSection={handleToggleSection}
            />
          </SheetContent>
        </Sheet>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Mobile Header */}
          <div className="lg:hidden bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSidebarOpen(true)}
                >
                  <Menu className="h-5 w-5" />
                </Button>
                <h1 className="font-semibold text-lg">Admin Panel</h1>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-auto">
            <div className="p-6">
              {renderSectionContent()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}