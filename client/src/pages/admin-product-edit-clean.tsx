import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRoute } from "wouter";
import { Form } from "@/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Package, DollarSign, BarChart3, Settings, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

// Import separated components
import { ProductEditHeader } from "@/components/admin/product-edit/ProductEditHeader";
import { ProductStatusSidebar } from "@/components/admin/product-edit/ProductStatusSidebar";
import { ProductImageManager } from "@/components/admin/product-edit/ProductImageManager";
import { GeneralInfoTab } from "@/components/admin/product-edit/GeneralInfoTab";
import { PricingTab } from "@/components/admin/product-edit/PricingTab";
import { InventoryTab } from "@/components/admin/product-edit/InventoryTab";
import { SEOTab } from "@/components/admin/product-edit/SEOTab";
import { AdvancedTab } from "@/components/admin/product-edit/AdvancedTab";

// Enhanced product schema with SEO and additional fields
const productEditSchema = z.object({
  // Basic Information
  cardName: z.string().min(1, "Product title is required"),
  setName: z.string().optional(),
  game: z.string().min(1, "Game is required"),
  condition: z.string().min(1, "Condition is required"),
  rarity: z.string().optional(),
  cardNumber: z.string().optional(),
  
  // Inventory & Pricing
  quantity: z.number().min(0, "Quantity cannot be negative"),
  estimatedValue: z.number().optional(),
  salePrice: z.number().optional(),
  compareAtPrice: z.number().optional(),
  costPrice: z.number().optional(),
  trackQuantity: z.boolean().default(true),
  continueSellingWhenOutOfStock: z.boolean().default(false),
  
  // Sales & Visibility
  forSale: z.boolean().default(false),
  isActive: z.boolean().default(true),
  featuredProduct: z.boolean().default(false),
  allowBackorders: z.boolean().default(false),
  
  // Product Details
  description: z.string().optional(),
  notes: z.string().optional(),
  personalNotes: z.string().optional(),
  
  // SEO & Marketing
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  searchKeywords: z.string().optional(),
  
  // Categorization
  categoryId: z.number().optional(),
  tags: z.array(z.string()).default([]),
  
  // Shipping & Fulfillment
  requiresShipping: z.boolean().default(true),
  weight: z.number().optional(),
  dimensions: z.object({
    length: z.number().optional(),
    width: z.number().optional(),
    height: z.number().optional(),
  }).optional(),
  
  // Advanced Settings
  allowReviews: z.boolean().default(true),
  showInSearch: z.boolean().default(true),
  minimumQuantity: z.number().min(1).default(1),
  maximumQuantity: z.number().optional(),
});

type ProductEditForm = z.infer<typeof productEditSchema>;

export default function AdminProductEditClean() {
  const [match, params] = useRoute("/admin/product/edit/:productId");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("general");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");

  const productId = params?.productId;

  // Fetch product data
  const { data: product, isLoading: productLoading } = useQuery({
    queryKey: ['/api/admin/products', productId],
    enabled: !!productId,
  });

  // Fetch users for owner info
  const { data: users = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/users'],
  });

  const form = useForm<ProductEditForm>({
    resolver: zodResolver(productEditSchema),
    defaultValues: {
      cardName: "",
      setName: "",
      game: "",
      condition: "Near Mint",
      quantity: 1,
      estimatedValue: 0,
      forSale: false,
      isActive: true,
      featuredProduct: false,
      trackQuantity: true,
      continueSellingWhenOutOfStock: false,
      allowBackorders: false,
      description: "",
      notes: "",
      personalNotes: "",
      requiresShipping: true,
      allowReviews: true,
      showInSearch: true,
      minimumQuantity: 1,
      tags: [],
    },
  });

  // Set form values when product data loads
  useEffect(() => {
    if (product) {
      const productData = Array.isArray(product) ? product[0] : product;
      if (productData && typeof productData === 'object') {
        form.reset({
          cardName: productData.cardName || "",
          setName: productData.setName || "",
          game: productData.game || "",
          condition: productData.condition || "Near Mint",
          rarity: productData.rarity || "",
          cardNumber: productData.cardNumber || "",
          quantity: productData.quantity || 1,
          estimatedValue: productData.estimatedValue ? productData.estimatedValue / 100 : 0,
          salePrice: productData.salePrice ? productData.salePrice / 100 : 0,
          forSale: productData.forSale || false,
          isActive: true,
          featuredProduct: false,
          trackQuantity: true,
          continueSellingWhenOutOfStock: false,
          allowBackorders: false,
          description: productData.description || "",
          notes: productData.notes || "",
          personalNotes: productData.personalNotes || "",
          requiresShipping: true,
          allowReviews: true,
          showInSearch: true,
          minimumQuantity: 1,
          tags: [],
        });
        
        if (productData.cardImage) {
          setImagePreview(productData.cardImage);
        }
      }
    }
  }, [product, form]);

  const updateProductMutation = useMutation({
    mutationFn: async (data: ProductEditForm) => {
      const response = await fetch(`/api/admin/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          salePrice: data.salePrice ? Math.round(data.salePrice * 100) : null,
          estimatedValue: data.estimatedValue ? Math.round(data.estimatedValue * 100) : null,
          compareAtPrice: data.compareAtPrice ? Math.round(data.compareAtPrice * 100) : null,
          costPrice: data.costPrice ? Math.round(data.costPrice * 100) : null,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to update product');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Product updated successfully!" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/products'] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error updating product", 
        description: error.message, 
        variant: "destructive" 
      });
    },
  });

  const onSubmit = (data: ProductEditForm) => {
    updateProductMutation.mutate({ ...data, tags });
  };

  const handleSave = () => {
    form.handleSubmit(onSubmit)();
  };

  const handleBack = () => {
    window.history.back();
  };

  if (productLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg">Loading product...</div>
        </div>
      </div>
    );
  }

  if (!product || (Array.isArray(product) && product.length === 0)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <div className="text-lg">Product not found</div>
        </div>
      </div>
    );
  }

  const productData = Array.isArray(product) ? product[0] : product;
  const productOwner = users.find((u: any) => u.id === productData.userId);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <ProductEditHeader
        productName={productData.cardName || "Unknown Product"}
        ownerEmail={productOwner?.email || "Unknown User"}
        productId={productId || ""}
        onSave={handleSave}
        onBack={handleBack}
        isSaving={updateProductMutation.isPending}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <Form {...form}>
              <form id="product-edit-form" onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                    <TabsTrigger value="general" className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      General
                    </TabsTrigger>
                    <TabsTrigger value="pricing" className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Pricing
                    </TabsTrigger>
                    <TabsTrigger value="inventory" className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4" />
                      Inventory
                    </TabsTrigger>
                    <TabsTrigger value="seo" className="flex items-center gap-2">
                      <Search className="h-4 w-4" />
                      SEO
                    </TabsTrigger>
                    <TabsTrigger value="advanced" className="flex items-center gap-2">
                      <Settings className="h-4 w-4" />
                      Advanced
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="general" className="space-y-6">
                    <GeneralInfoTab 
                      form={form} 
                      tags={tags} 
                      setTags={setTags} 
                      newTag={newTag} 
                      setNewTag={setNewTag} 
                    />
                  </TabsContent>

                  <TabsContent value="pricing" className="space-y-6">
                    <PricingTab form={form} />
                  </TabsContent>

                  <TabsContent value="inventory" className="space-y-6">
                    <InventoryTab form={form} />
                  </TabsContent>

                  <TabsContent value="seo" className="space-y-6">
                    <SEOTab form={form} productId={productId || ""} />
                  </TabsContent>

                  <TabsContent value="advanced" className="space-y-6">
                    <AdvancedTab form={form} />
                  </TabsContent>
                </Tabs>
              </form>
            </Form>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="space-y-6">
              <ProductStatusSidebar 
                form={form} 
                productData={productData} 
                ownerEmail={productOwner?.email || "Unknown User"} 
              />
              
              <ProductImageManager 
                currentImage={imagePreview}
                onImageChange={setImagePreview}
                productName={productData.cardName || "Product"}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}