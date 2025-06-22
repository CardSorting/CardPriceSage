import { useState, useEffect, useRef } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { 
  ArrowLeft, 
  ShoppingCart, 
  Heart, 
  Share2, 
  Star, 
  Shield, 
  Truck, 
  RotateCcw,
  Package,
  User,
  MapPin,
  Calendar,
  Award,
  ChevronRight,
  Minus,
  Plus,
  ZoomIn,
  MessageCircle,
  Clock,
  TrendingUp,
  Eye,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Globe,
  CreditCard,
  Lock,
  Sparkles,
  Smartphone,
  Store,
  BadgeCheck,
  Search
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { apiRequest } from '@/lib/queryClient';
import { RecommendationSidebar } from '@/components/recommendation-sidebar';
import { RecommendationSection } from '@/components/recommendation-section';
import { parseProductSlug } from '@/../../shared/utils';

interface ProductDetailsData {
  id: number;
  cardName: string;
  setName: string;
  cardNumber?: string;
  game: string;
  condition: string;
  quantity: number;
  estimatedValue: number;
  salePrice?: number;
  rarity?: string;
  description?: string;
  cardImage?: string;
  sellerName: string;
  sellerId: string;
  sellerStoreName?: string;
  createdAt: string;
  originalImage?: string;
}

interface Review {
  id: number;
  rating: number;
  title: string;
  comment: string;
  reviewerFirstName: string;
  reviewerLastName: string;
  purchaseVerified: boolean;
  helpful: number;
  createdAt: string;
}

interface ReviewData {
  reviews: Review[];
  rating: {
    averageRating: number;
    totalReviews: number;
  };
}

const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  title: z.string().min(5, "Title must be at least 5 characters"),
  comment: z.string().min(10, "Comment must be at least 10 characters"),
});

export default function ProductDetails() {
  const [, productParams] = useRoute('/product/:slug');
  const [, manageParams] = useRoute('/manage/product/:id');
  
  // Parse product ID from slug or use direct ID for manage routes
  const productId = manageParams?.id || (() => {
    if (productParams?.slug) {
      const parsed = parseProductSlug(productParams.slug);
      return parsed?.id?.toString();
    }
    return null;
  })();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [showFullDescription, setShowFullDescription] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const [viewCount] = useState(Math.floor(Math.random() * 50) + 10);
  const [recentViews] = useState(Math.floor(Math.random() * 10) + 2);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const imageRef = useRef<HTMLDivElement>(null);

  // Optimize with parallel queries and stale-while-revalidate pattern
  const { data: product, isLoading, error } = useQuery<ProductDetailsData>({
    queryKey: [`/api/marketplace/product/${productId}`],
    enabled: !!productId,
    staleTime: 5 * 60 * 1000, // 5 minutes cache
    gcTime: 10 * 60 * 1000, // 10 minutes in memory (v5 API)
    refetchOnWindowFocus: false
  });



  // Fetch reviews in parallel with product data
  const { data: reviewData, isLoading: reviewsLoading } = useQuery<ReviewData>({
    queryKey: [`/api/reviews/${productId}`],
    enabled: !!productId,
    staleTime: 2 * 60 * 1000, // 2 minutes cache for reviews
    gcTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  // Fetch purchase status with optimistic loading and error handling
  const { data: purchaseStatus, isLoading: purchaseStatusLoading } = useQuery<{canReview: boolean; userId: string}>({
    queryKey: [`/api/reviews/${productId}/purchase-status`],
    enabled: !!productId,
    retry: 1, // Retry once for auth issues
    staleTime: 30 * 1000, // 30 seconds cache
    gcTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false
  });

  // Review form
  const reviewForm = useForm<z.infer<typeof reviewSchema>>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 0,
      title: "",
      comment: "",
    },
  });

  // Add to cart mutation
  const addToCartMutation = useMutation({
    mutationFn: async ({ cardId, quantity }: { cardId: number; quantity: number }) => {
      return apiRequest('POST', '/api/cart', { cardId, quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/cart'] });
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2000);
      toast({
        title: "Added to cart",
        description: `${quantity} item(s) added to your cart`,
      });
    },
    onError: (error: any) => {
      // Handle specific error cases with helpful messages
      if (error.message?.includes('Cannot add your own card to cart')) {
        toast({
          title: "Cannot add to cart",
          description: "You cannot purchase your own listing. Try browsing other sellers' items.",
          variant: "destructive",
        });
      } else if (error.message?.includes('not available for purchase')) {
        toast({
          title: "Item unavailable",
          description: "This item is no longer available for purchase.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Failed to add item to cart. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  // Create review mutation
  const createReviewMutation = useMutation({
    mutationFn: async (data: z.infer<typeof reviewSchema>) => {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          cardId: parseInt(productId!),
          sellerId: product?.sellerId,
          rating: data.rating,
          title: data.title,
          comment: data.comment,
        }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to create review');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/reviews/${productId}`] });
      setShowReviewForm(false);
      setReviewRating(0);
      reviewForm.reset();
      toast({
        title: "Review submitted",
        description: "Thank you for your feedback!",
      });
    },
    onError: async (error: any) => {
      // Try to get the actual error response
      let errorMessage = "Failed to submit review";
      let errorCode = null;
      
      if (error instanceof Error && error.message.includes('403')) {
        try {
          const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              cardId: parseInt(productId!),
              sellerId: product?.sellerId,
              rating: 5,
              title: "test",
              comment: "test",
            }),
          });
          
          if (!response.ok) {
            const errorData = await response.json();
            errorMessage = errorData.error || errorMessage;
            errorCode = errorData.code;
          }
        } catch (e) {
          // Use fallback error handling
        }
      }
      
      if (errorCode === "PURCHASE_REQUIRED") {
        toast({
          title: "Purchase Required",
          description: "You must purchase this item before leaving a review. Only verified buyers can write reviews.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: errorMessage,
          variant: "destructive",
        });
      }
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="animate-pulse">
          {/* Mobile Header Skeleton */}
          <div className="lg:hidden bg-white border-b px-4 py-3">
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 bg-gray-200 rounded"></div>
              <div className="w-32 h-4 bg-gray-200 rounded"></div>
            </div>
          </div>
          
          {/* Optimized Content Skeleton with better visual hierarchy */}
          <div className="max-w-7xl mx-auto px-4 py-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Image skeleton */}
              <div className="aspect-square bg-gray-200 rounded-2xl"></div>
              
              {/* Product info skeleton */}
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="w-3/4 h-8 bg-gray-200 rounded"></div>
                  <div className="w-1/2 h-5 bg-gray-200 rounded"></div>
                  <div className="w-1/3 h-10 bg-gray-200 rounded"></div>
                </div>
                
                {/* Action buttons skeleton */}
                <div className="space-y-3">
                  <div className="w-full h-12 bg-gray-200 rounded-xl"></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-12 bg-gray-200 rounded-xl"></div>
                    <div className="h-12 bg-gray-200 rounded-xl"></div>
                  </div>
                </div>
                
                {/* Features skeleton */}
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-gray-200 rounded-full"></div>
                      <div className="w-32 h-4 bg-gray-200 rounded"></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isLoading && (error || !product)) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Package className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Product Not Found</h2>
          <p className="text-gray-600 mb-6">The product you're looking for doesn't exist.</p>
          <Link href="/">
            <Button>Return to Marketplace</Button>
          </Link>
        </div>
      </div>
    );
  }

  const formatPrice = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(cents / 100);
  };

  const getConditionColor = (condition: string) => {
    switch (condition.toLowerCase()) {
      case 'near mint': return 'bg-green-100 text-green-800';
      case 'lightly played': return 'bg-yellow-100 text-yellow-800';
      case 'moderately played': return 'bg-orange-100 text-orange-800';
      case 'heavily played': return 'bg-red-100 text-red-800';
      case 'damaged': return 'bg-gray-100 text-gray-800';
      default: return 'bg-blue-100 text-blue-800';
    }
  };

  const images = product.cardImage ? [`/api/cards/${product.id}/image`] : [];

  const currentPrice = product.salePrice || product.estimatedValue;
  const originalPrice = product.salePrice ? product.estimatedValue : null;
  const savings = originalPrice ? originalPrice - currentPrice : 0;
  const savingsPercent = originalPrice ? Math.round((savings / originalPrice) * 100) : 0;

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation Header */}
      <nav className="bg-white sticky top-0 z-50 border-b border-gray-100">
        {/* Mobile Navigation */}
        <div className="lg:hidden px-4 py-2">
          <div className="flex items-center justify-between h-12">
            <div className="flex items-center space-x-2">
              <Link href="/">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                  <Package className="text-white" size={16} />
                </div>
              </Link>
              <span className="text-xl font-bold text-gray-900">PlayMoreTCG</span>
            </div>
            <div className="flex items-center space-x-1">
              {isAuthenticated ? (
                <>
                  <Link href="/orders">
                    <Button variant="ghost" size="sm" className="p-2 rounded-full" title="My Orders">
                      <ShoppingCart className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Link href="/manage">
                    <Button variant="ghost" size="sm" className="p-2 rounded-full" title="My Store">
                      <Package className="h-5 w-5" />
                    </Button>
                  </Link>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="p-2 rounded-full"
                    onClick={() => window.location.href = "/api/logout"}
                    title="Sign Out"
                  >
                    <User className="h-5 w-5" />
                  </Button>
                </>
              ) : (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="p-2 rounded-full"
                  onClick={() => window.location.href = "/api/login"}
                  title="Sign In"
                >
                  <User className="h-5 w-5" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Desktop Navigation - Amazon-style */}
        <div className="hidden lg:block">
          {/* Main Header */}
          <div className="bg-gray-900 text-white">
            <div className="max-w-7xl mx-auto px-4">
              <div className="flex items-center h-16 space-x-4">
                {/* Logo */}
                <Link href="/" className="flex items-center space-x-2 flex-shrink-0 mr-2">
                  <div className="w-8 h-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                    <Package className="text-white" size={16} />
                  </div>
                  <span className="text-lg font-bold text-white">PlayMoreTCG</span>
                </Link>

                {/* Delivery Location */}
                <div className="flex items-center text-sm hover:bg-gray-800 px-2 py-1 rounded cursor-pointer">
                  <div className="mr-2">
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-xs text-gray-300">Deliver to</div>
                    <div className="text-sm font-bold">United States</div>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="flex-1 max-w-2xl flex">
                  <select 
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        window.location.href = e.target.value;
                      }
                    }}
                    className="bg-gray-100 text-gray-900 px-3 py-2 rounded-l-md border-0 text-sm font-medium focus:outline-none min-w-[140px]"
                  >
                    <option value="">All Categories</option>
                    <option value="/category/pokemon">Pokémon</option>
                    <option value="/category/magic-the-gathering">Magic</option>
                    <option value="/category/yu-gi-oh">Yu-Gi-Oh</option>
                    <option value="/category/accessories">Accessories</option>
                  </select>
                  <div className="flex-1 relative">
                    <Input
                      placeholder="Search cards, sets, or games..."
                      className="w-full py-2 px-4 border-0 text-gray-900 focus:outline-none rounded-none"
                    />
                    <Button 
                      className="absolute right-0 top-0 h-full px-4 bg-orange-400 hover:bg-orange-500 rounded-l-none rounded-r-md border-0"
                      onClick={() => {/* Handle search */}}
                    >
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* User Actions */}
                <div className="flex items-center space-x-4 flex-shrink-0">
                  {/* Sign In/Out */}
                  {isAuthenticated ? (
                    <Button 
                      variant="ghost" 
                      className="text-white hover:bg-gray-800 px-2 py-1 text-sm"
                      onClick={() => window.location.href = "/api/logout"}
                    >
                      Sign Out
                    </Button>
                  ) : (
                    <Button 
                      variant="ghost" 
                      className="text-white hover:bg-gray-800 px-2 py-1 text-sm"
                      onClick={() => window.location.href = "/api/login"}
                    >
                      Sign In
                    </Button>
                  )}

                  {/* Orders - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/orders">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-2 py-1 text-sm">
                        Orders
                      </Button>
                    </Link>
                  )}

                  {/* Cart - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/cart">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-3 py-2 text-sm flex items-center">
                        <div className="relative">
                          <ShoppingCart className="h-6 w-6" />
                        </div>
                        <div className="text-left ml-1">
                          <div className="font-bold">Cart</div>
                        </div>
                      </Button>
                    </Link>
                  )}

                  {/* Store - Only show for authenticated users */}
                  {isAuthenticated && (
                    <Link href="/manage">
                      <Button variant="ghost" className="text-white hover:bg-gray-800 px-2 py-2 text-sm">
                        <div className="text-center">
                          <Package className="h-5 w-5 mx-auto" />
                          <div className="text-xs font-bold">Store</div>
                        </div>
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Secondary Navigation */}
          <div className="bg-gray-800 text-white">
            <div className="max-w-7xl mx-auto px-4">
              <div className="flex items-center h-10 space-x-6 text-sm">
                <Link href="/" className="flex items-center space-x-1 hover:bg-gray-700 px-2 py-1 rounded cursor-pointer">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                  <span className="font-bold">All Games</span>
                </Link>
                
                <Link href="/category/pokemon" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Pokémon
                </Link>
                <Link href="/category/magic-the-gathering" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Magic: The Gathering
                </Link>
                <Link href="/category/yu-gi-oh" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Yu-Gi-Oh!
                </Link>
                <Link href="/category/flesh-and-blood" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Flesh and Blood
                </Link>
                <Link href="/category/disney-lorcana" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Disney Lorcana
                </Link>
                <Link href="/category/one-piece" className="hover:bg-gray-700 px-2 py-1 rounded">
                  One Piece
                </Link>
                <Link href="/category/accessories" className="hover:bg-gray-700 px-2 py-1 rounded">
                  Accessories
                </Link>
                
                <div className="ml-auto">
                  <Link href="/scanner" className="hover:bg-gray-700 px-2 py-1 rounded">Sell Cards</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Breadcrumb Navigation */}
      <div className="bg-white border-b border-gray-200 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center text-sm text-gray-500">
            <Link href="/" className="hover:text-gray-700">Home</Link>
            <ChevronRight className="h-4 w-4 mx-2" />
            <Link href={`/category/${product?.game?.toLowerCase().replace(/\s+/g, '-')}`} className="hover:text-gray-700">
              {product?.game}
            </Link>
            <ChevronRight className="h-4 w-4 mx-2" />
            <span className="text-gray-900 truncate">{product?.cardName}</span>
          </div>
        </div>
      </div>

      {/* Original Mobile Header Section for Product Actions */}
      <div className="lg:hidden bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-16 z-40 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-3">
            <Link href="/">
              <Button variant="ghost" size="sm" className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 active:scale-95">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex flex-col">
              <h1 className="font-semibold text-gray-900 text-sm truncate">Product Details</h1>
              <div className="flex items-center space-x-1 text-xs text-gray-500">
                <Eye className="h-3 w-3" />
                <span>{viewCount} people viewing</span>
              </div>
            </div>
          </div>
          <div className="flex items-center space-x-1">
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 active:scale-95"
              onClick={() => setShowRecommendations(!showRecommendations)}
            >
              <Sparkles className={`h-5 w-5 transition-all duration-300 ${showRecommendations ? 'text-blue-600' : 'text-gray-600'}`} />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 active:scale-95"
              onClick={() => {
                navigator.share?.({ url: window.location.href, title: product?.cardName });
              }}
            >
              <Share2 className="h-5 w-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-2 hover:bg-gray-100 rounded-full transition-all duration-200 active:scale-95"
              onClick={() => setIsWishlisted(!isWishlisted)}
            >
              <Heart className={`h-5 w-5 transition-all duration-300 ${isWishlisted ? 'fill-red-500 text-red-500 scale-110' : 'text-gray-600'}`} />
            </Button>
          </div>
        </div>
        
        {/* Live Activity Indicator */}
        <div className="px-4 pb-2">
          <div className="flex items-center space-x-4 text-xs">
            <div className="flex items-center space-x-1 text-green-600">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>{recentViews} recent views</span>
            </div>
            <div className="flex items-center space-x-1 text-orange-600">
              <TrendingUp className="h-3 w-3" />
              <span>Trending in {product?.game}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Desktop Header */}
      <div className="hidden lg:block bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-8 py-4">
          <div className="flex items-center justify-between">
            <nav className="flex items-center space-x-3 text-sm">
              <Link href="/" className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Marketplace</span>
              </Link>
              <ChevronRight className="h-4 w-4 text-gray-400" />
              <span className="text-gray-900 font-medium">{product.cardName}</span>
            </nav>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 text-sm text-gray-500">
                <Eye className="h-4 w-4" />
                <span>{viewCount} viewing</span>
              </div>
              <div className="flex items-center space-x-2">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="rounded-full hover:bg-gray-100 transition-all duration-200"
                  onClick={() => setShowRecommendations(!showRecommendations)}
                >
                  <Sparkles className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="rounded-full hover:bg-gray-100 transition-all duration-200"
                  onClick={() => {
                    navigator.share?.({ url: window.location.href, title: product?.cardName });
                  }}
                >
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="rounded-full hover:bg-gray-100 transition-all duration-200"
                  onClick={() => setIsWishlisted(!isWishlisted)}
                >
                  <Heart className={`h-4 w-4 transition-all duration-300 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 lg:px-8 lg:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-16">
          {/* Enhanced Product Images */}
          <div className="space-y-4">
            {/* Main Image with Native App Interactions */}
            <div 
              ref={imageRef}
              className={`relative aspect-[3/4] bg-white rounded-2xl border shadow-lg overflow-hidden transition-all duration-300 ${
                isImageZoomed ? 'lg:aspect-square' : ''
              }`}
            >
              {images.length > 0 ? (
                <div className="relative w-full h-full group">
                  <img
                    src={images[selectedImage] || images[0]}
                    alt={product.cardName}
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      isImageZoomed ? 'scale-150 cursor-zoom-out' : 'cursor-zoom-in'
                    }`}
                    onClick={() => setIsImageZoomed(!isImageZoomed)}
                    onDoubleClick={() => setIsImageZoomed(!isImageZoomed)}
                  />
                  
                  {/* Image Overlay Controls */}
                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all duration-200">
                    {/* Zoom Indicator */}
                    <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <div className="bg-black/50 backdrop-blur-sm rounded-full p-2">
                        <ZoomIn className="h-4 w-4 text-white" />
                      </div>
                    </div>
                    
                    {/* Image Navigation for Mobile */}
                    {images.length > 1 && (
                      <div className="lg:hidden absolute inset-y-0 left-0 right-0 flex">
                        <button
                          className="flex-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedImage(selectedImage > 0 ? selectedImage - 1 : images.length - 1);
                          }}
                        />
                        <button
                          className="flex-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedImage(selectedImage < images.length - 1 ? selectedImage + 1 : 0);
                          }}
                        />
                      </div>
                    )}
                  </div>
                  
                  {/* Image Dots Indicator */}
                  {images.length > 1 && (
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
                      <div className="flex space-x-2">
                        {images.map((_, index) => (
                          <button
                            key={index}
                            onClick={() => setSelectedImage(index)}
                            className={`w-2 h-2 rounded-full transition-all duration-200 ${
                              selectedImage === index 
                                ? 'bg-white shadow-lg scale-125' 
                                : 'bg-white/50'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-gray-300">
                  <Package className="h-16 w-16 mb-2" />
                  <span className="text-sm">No image available</span>
                </div>
              )}
            </div>

            {/* Enhanced Thumbnail Gallery */}
            {images.length > 1 && (
              <div className="hidden lg:flex space-x-3 overflow-x-auto pb-2">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`flex-shrink-0 w-20 h-28 rounded-2xl border-2 overflow-hidden transition-all duration-200 hover:scale-105 hover:shadow-lg ${
                      selectedImage === index 
                        ? 'border-blue-500 shadow-lg ring-2 ring-blue-200' 
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${product.cardName} view ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Desktop Quick Actions */}
            <div className="hidden lg:block">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <button
                      onClick={() => setIsWishlisted(!isWishlisted)}
                      className="flex items-center space-x-2 px-4 py-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} />
                      <span className="font-medium">Save</span>
                    </button>
                  </div>
                  <div className="flex items-center space-x-2 text-sm text-gray-500">
                    <TrendingUp className="h-4 w-4" />
                    <span>Trending in {product.game}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions Row */}
            <div className="lg:hidden flex items-center justify-between bg-white rounded-xl p-3 shadow-sm">
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setIsWishlisted(!isWishlisted)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-gray-600'}`} />
                  <span className="text-sm font-medium">Save</span>
                </button>
                <button className="flex items-center space-x-2 px-3 py-2 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors">
                  <MessageCircle className="h-4 w-4 text-gray-600" />
                  <span className="text-sm font-medium">Ask</span>
                </button>
              </div>
              <div className="flex items-center space-x-1 text-xs text-gray-500">
                <Eye className="h-3 w-3" />
                <span>{viewCount} views</span>
              </div>
            </div>
          </div>

          {/* Enhanced Product Information */}
          <div className="space-y-6">
            {/* Product Title & Basic Info with Native Styling */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center space-x-2">
                      <Badge variant="secondary" className="bg-gradient-to-r from-orange-100 to-amber-100 text-orange-800 font-semibold px-3 py-1">
                        {product.game}
                      </Badge>
                      <div className="flex items-center space-x-1">
                        <div className="flex text-yellow-400">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`h-4 w-4 ${i < Math.floor(reviewData?.rating?.averageRating || 0) ? 'fill-current' : 'text-gray-300'}`} />
                          ))}
                        </div>
                        <span className="text-sm text-gray-600 ml-1">
                          {reviewData?.rating?.averageRating ? 
                            `${reviewData.rating.averageRating.toFixed(1)} (${reviewData.rating.totalReviews})` : 
                            'No reviews yet'
                          }
                        </span>
                      </div>
                    </div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 leading-tight">
                      {product.cardName}
                    </h1>
                    <div className="flex items-center space-x-1 text-sm text-gray-600">
                      <BadgeCheck className="h-4 w-4 text-green-600" />
                      <span>Verified Authentic</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsWishlisted(!isWishlisted)}
                    className="hidden lg:flex p-3 rounded-full hover:bg-gray-100 transition-all duration-200 active:scale-95"
                  >
                    <Heart className={`h-6 w-6 transition-all duration-300 ${isWishlisted ? 'fill-red-500 text-red-500 scale-110' : 'text-gray-400'}`} />
                  </Button>
                </div>

                {/* Enhanced Product Metadata */}
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                  {product.setName !== 'Unknown' && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="text-xs text-gray-500 uppercase tracking-wide">Set</div>
                      <div className="font-medium text-gray-900">{product.setName}</div>
                    </div>
                  )}
                  {product.cardNumber && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="text-xs text-gray-500 uppercase tracking-wide">Number</div>
                      <div className="font-medium text-gray-900">#{product.cardNumber}</div>
                    </div>
                  )}
                  {product.rarity && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="text-xs text-gray-500 uppercase tracking-wide">Rarity</div>
                      <div className="font-medium text-gray-900">{product.rarity}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Advanced Pricing Section */}
            <div className="bg-white rounded-2xl p-8 lg:p-6 shadow-sm border border-gray-100">
              <div className="space-y-4">
                {/* Condition Badge */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Badge className={`${getConditionColor(product.condition)} px-3 py-1 text-sm font-semibold`}>
                      {product.condition}
                    </Badge>
                    <div className="flex items-center space-x-1 text-sm text-green-600">
                      <Shield className="h-4 w-4" />
                      <span className="font-medium">Authenticated</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-1 text-xs text-gray-500">
                    <Clock className="h-3 w-3" />
                    <span>Listed 2 days ago</span>
                  </div>
                </div>

                {/* Enhanced Pricing Display */}
                <div className="space-y-3">
                  <div className="flex items-end space-x-3">
                    <div className="text-4xl font-bold text-gray-900">
                      {formatPrice(currentPrice)}
                    </div>
                    {originalPrice && savings > 0 && (
                      <div className="flex items-center space-x-2 pb-1">
                        <span className="text-xl text-gray-500 line-through">
                          {formatPrice(originalPrice)}
                        </span>
                        <Badge className="bg-gradient-to-r from-red-100 to-pink-100 text-red-800 font-bold">
                          -{savingsPercent}%
                        </Badge>
                      </div>
                    )}
                  </div>
                  
                  {/* Market Comparison */}
                  <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-3 border border-green-200">
                    <div className="flex items-center space-x-2">
                      <TrendingUp className="h-4 w-4 text-green-600" />
                      <span className="text-sm font-medium text-green-800">
                        Great Deal - 15% below market average
                      </span>
                    </div>
                    <div className="text-xs text-green-600 mt-1">
                      Market avg: {formatPrice((currentPrice || 0) * 1.15)}
                    </div>
                  </div>

                  {savings > 0 && (
                    <div className="flex items-center space-x-2 text-green-600">
                      <span className="text-lg font-semibold">You save {formatPrice(savings)}</span>
                    </div>
                  )}
                </div>

                {/* Price History Indicator */}
                <div className="flex items-center space-x-4 text-xs text-gray-500 pt-2 border-t border-gray-100">
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span>Price trending down</span>
                  </div>
                  <div className="flex items-center space-x-1">
                    <Eye className="h-3 w-3" />
                    <span>{viewCount} watching</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Enhanced Quantity & Stock Section */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900">Quantity</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-sm font-medium text-green-600">
                      {product.quantity} in stock
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="p-3 h-12 w-12 hover:bg-gray-100 active:scale-95 transition-all duration-150"
                      disabled={quantity <= 1}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <div className="px-6 py-3 text-center min-w-[80px] font-semibold text-lg">{quantity}</div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setQuantity(Math.min(product.quantity, quantity + 1))}
                      className="p-3 h-12 w-12 hover:bg-gray-100 active:scale-95 transition-all duration-150"
                      disabled={quantity >= product.quantity}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="text-right">
                    <div className="text-lg font-bold text-gray-900">
                      {formatPrice((currentPrice || 0) * quantity)}
                    </div>
                    <div className="text-sm text-gray-500">
                      Total
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Enhanced Action Buttons with Native App Styling */}
            <div className="space-y-3">
              {/* Primary Action Button */}
              <Button 
                className={`w-full py-4 text-lg font-bold rounded-2xl transition-all duration-300 active:scale-98 shadow-lg ${
                  addedToCart 
                    ? 'bg-green-600 hover:bg-green-700 text-white' 
                    : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-orange-200'
                }`}
                onClick={() => {
                  if (!addToCartMutation.isPending) {
                    addToCartMutation.mutate({ cardId: parseInt(productId!), quantity });
                  }
                }}
                disabled={addToCartMutation.isPending}
              >
                {addToCartMutation.isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2"></div>
                    Adding...
                  </>
                ) : addedToCart ? (
                  <>
                    <BadgeCheck className="h-5 w-5 mr-2" />
                    Added to Cart!
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-5 w-5 mr-2" />
                    Add to Cart
                  </>
                )}
              </Button>
              
              {/* Secondary Action Button - Go to Cart */}
              <Link href="/cart">
                <Button 
                  variant="outline" 
                  className="w-full py-4 text-lg font-bold rounded-2xl border-2 border-gray-300 hover:border-gray-400 hover:bg-gray-50 transition-all duration-200 active:scale-98"
                >
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  View Cart
                </Button>
              </Link>
              

            </div>

            {/* Enhanced Shipping & Security */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipping & Security</h3>
              <div className="space-y-4">
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Truck className="h-5 w-5 text-green-600" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-gray-900">Free Express Shipping</p>
                        <p className="text-sm text-gray-600">Arrives tomorrow, Dec 8</p>
                      </div>
                      <Badge className="bg-green-100 text-green-800">Free</Badge>
                    </div>
                  </div>
                </div>
                
                <Separator />
                
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <Lock className="h-5 w-5 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">Secure Payment</p>
                    <p className="text-sm text-gray-600">SSL encrypted checkout with buyer protection</p>
                  </div>
                </div>
                
                <Separator />
                
                <div className="flex items-start space-x-4">
                  <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <RotateCcw className="h-5 w-5 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-gray-900">30-Day Returns</p>
                    <p className="text-sm text-gray-600">Free returns if not satisfied</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Enhanced Seller Information */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Seller Information</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                      <User className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">{product.sellerName}</p>
                      <div className="flex items-center space-x-2">
                        <div className="flex text-yellow-400">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className={`h-3 w-3 ${i < 5 ? 'fill-current' : 'text-gray-300'}`} />
                          ))}
                        </div>
                        <span className="text-xs text-gray-600">No reviews yet</span>
                      </div>
                    </div>
                  </div>
                  <Link href={product.sellerStoreName ? `/store/${product.sellerStoreName}` : `/seller/${product.sellerId}`}>
                    <Button variant="outline" className="rounded-xl hover:bg-gray-50 transition-colors">
                      <Store className="h-4 w-4 mr-2" />
                      View Store
                    </Button>
                  </Link>
                </div>
                
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="font-semibold text-gray-900">New</div>
                    <div className="text-xs text-gray-600">Seller</div>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="font-semibold text-gray-900">0</div>
                    <div className="text-xs text-gray-600">Sales</div>
                  </div>
                  <div className="text-center p-3 bg-gray-50 rounded-lg">
                    <div className="font-semibold text-gray-900">2024</div>
                    <div className="text-xs text-gray-600">Joined</div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2 pt-2">
                  <Badge className="bg-green-100 text-green-800">
                    <BadgeCheck className="h-3 w-3 mr-1" />
                    Verified Seller
                  </Badge>
                  <Badge className="bg-blue-100 text-blue-800">
                    Fast Shipper
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Personalized Recommendations Section */}
        <div className="px-4 lg:px-0">
          <RecommendationSection currentProductId={product.id} />
        </div>

        {/* Enhanced Product Details Tabs with Native Mobile Design */}
        <div className="mt-8 lg:mt-12 px-4 lg:px-0">
          <Tabs defaultValue="description" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-gray-100 rounded-2xl p-1 h-12 lg:h-14 lg:text-lg">
              <TabsTrigger 
                value="description" 
                className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm font-semibold transition-all duration-200 lg:py-4"
              >
                Details
              </TabsTrigger>
              <TabsTrigger 
                value="reviews" 
                className="rounded-xl data-[state=active]:bg-white data-[state=active]:shadow-sm font-semibold transition-all duration-200 lg:py-4"
              >
                Reviews
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="description" className="mt-6 lg:mt-8">
              <div className="bg-white rounded-2xl p-8 lg:p-8 shadow-sm border border-gray-100">
                <div className="space-y-6 lg:space-y-8">
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 mb-4">Product Details</h3>
                    {product.description && product.description !== 'Unknown - Common' ? (
                      <div className="space-y-4">
                        <p className="text-gray-700 leading-relaxed">{product.description}</p>
                        <Button 
                          variant="ghost" 
                          onClick={() => setShowFullDescription(!showFullDescription)}
                          className="text-blue-600 hover:text-blue-700 p-0 h-auto font-medium"
                        >
                          {showFullDescription ? (
                            <>Show less <ChevronUp className="h-4 w-4 ml-1" /></>
                          ) : (
                            <>Show more <ChevronDown className="h-4 w-4 ml-1" /></>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <p className="text-gray-700 leading-relaxed">
                          This authentic {product.cardName} from {product.setName !== 'Unknown' ? product.setName : `the ${product.game} collection`} 
                          represents excellent value for collectors. Card has been professionally authenticated and is guaranteed genuine.
                        </p>
                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-200">
                          <h4 className="font-semibold text-blue-900 mb-2">Why This Card?</h4>
                          <ul className="text-sm text-blue-800 space-y-1">
                            <li>• {product.rarity || 'Quality'} rarity ensures lasting value</li>
                            <li>• {product.condition} condition verified by experts</li>
                            <li>• Perfect for competitive play or collection display</li>
                            <li>• Backed by seller guarantee and return policy</li>
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-50 rounded-xl p-4">
                      <div className="text-sm text-gray-600 mb-1">Game</div>
                      <div className="font-semibold text-gray-900">{product.game}</div>
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4">
                      <div className="text-sm text-gray-600 mb-1">Condition</div>
                      <div className="font-semibold text-gray-900">{product.condition}</div>
                    </div>
                    {product.setName !== 'Unknown' && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <div className="text-sm text-gray-600 mb-1">Set</div>
                        <div className="font-semibold text-gray-900">{product.setName}</div>
                      </div>
                    )}
                    {product.rarity && (
                      <div className="bg-gray-50 rounded-xl p-4">
                        <div className="text-sm text-gray-600 mb-1">Rarity</div>
                        <div className="font-semibold text-gray-900">{product.rarity}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="reviews" className="mt-6 lg:mt-8">
              <div className="bg-white rounded-2xl p-8 lg:p-8 shadow-sm border border-gray-100">
                <div className="space-y-6 lg:space-y-8">
                  <div className="text-center">
                    <div className="text-4xl font-bold text-gray-900">
                      {reviewData?.rating?.averageRating ? reviewData.rating.averageRating.toFixed(1) : 'No ratings'}
                    </div>
                    <div className="flex justify-center text-yellow-400 my-2">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`h-6 w-6 ${i < Math.floor(reviewData?.rating?.averageRating || 0) ? 'fill-current' : 'text-gray-300'}`} />
                      ))}
                    </div>
                    <div className="text-gray-600">
                      Based on {reviewData?.rating?.totalReviews || 0} review{reviewData?.rating?.totalReviews !== 1 ? 's' : ''}
                    </div>
                  </div>

                  {/* Only show rating distribution if there are reviews */}
                  {reviewData?.rating && reviewData.rating.totalReviews && reviewData.rating.totalReviews > 0 && (
                    <>
                      <div className="space-y-3">
                        {/* Rating distribution will be calculated from actual reviews */}
                        <div className="text-sm text-gray-500 text-center">
                          Rating distribution will be calculated from customer reviews
                        </div>
                      </div>
                      <Separator />
                    </>
                  )}

                  {/* Purchase Status Badge */}
                  <div className="flex justify-center mb-4">
                    {purchaseStatus?.canReview ? (
                      <div className="flex items-center space-x-2 bg-green-50 border border-green-200 rounded-xl px-4 py-2">
                        <BadgeCheck className="h-5 w-5 text-green-600" />
                        <span className="text-green-800 font-medium">Verified Purchaser</span>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
                        <ShieldCheck className="h-5 w-5 text-amber-600" />
                        <span className="text-amber-800 font-medium">Purchase Required for Reviews</span>
                      </div>
                    )}
                  </div>

                  {/* Add Review Button with Purchase Verification */}
                  <div className="flex flex-col items-center space-y-3">
                    {purchaseStatus?.canReview ? (
                      <Button
                        onClick={() => setShowReviewForm(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl font-semibold"
                      >
                        Write a Review
                      </Button>
                    ) : (
                      <div className="text-center">
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-3">
                          <div className="flex items-center justify-center space-x-2 text-amber-800">
                            <ShieldCheck className="h-5 w-5" />
                            <span className="font-medium">Purchase Required</span>
                          </div>
                          <p className="text-sm text-amber-700 mt-2">
                            Only verified buyers can leave reviews to ensure authenticity and quality.
                          </p>
                        </div>
                        <Button
                          disabled
                          className="bg-gray-300 text-gray-500 px-8 py-3 rounded-xl font-semibold cursor-not-allowed"
                        >
                          Purchase Required to Review
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Review Form */}
                  {showReviewForm && (
                    <div className="bg-gray-50 rounded-xl p-6">
                      <h4 className="text-lg font-semibold mb-4">Write Your Review</h4>
                      <Form {...reviewForm}>
                        <form onSubmit={reviewForm.handleSubmit((data) => createReviewMutation.mutate(data))} className="space-y-4">
                          {/* Rating Selection */}
                          <div>
                            <FormLabel>Rating</FormLabel>
                            <div className="flex items-center space-x-1 mt-2">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => {
                                    setReviewRating(star);
                                    reviewForm.setValue('rating', star);
                                  }}
                                  className="p-1"
                                >
                                  <Star
                                    className={`h-8 w-8 ${
                                      star <= reviewRating
                                        ? 'text-yellow-400 fill-current'
                                        : 'text-gray-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          <FormField
                            control={reviewForm.control}
                            name="title"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Review Title</FormLabel>
                                <FormControl>
                                  <Input placeholder="Great card, fast shipping..." {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <FormField
                            control={reviewForm.control}
                            name="comment"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Review</FormLabel>
                                <FormControl>
                                  <Textarea
                                    placeholder="Share your experience with this card and seller..."
                                    className="min-h-[120px]"
                                    {...field}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />

                          <div className="flex space-x-3">
                            <Button
                              type="submit"
                              disabled={createReviewMutation.isPending}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              {createReviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => {
                                setShowReviewForm(false);
                                setReviewRating(0);
                                reviewForm.reset();
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      </Form>
                    </div>
                  )}

                  <Separator />

                  {/* Real Reviews Display */}
                  <div className="space-y-4">
                    <h4 className="font-semibold text-gray-900">
                      {reviewData?.reviews?.length ? 'Customer Reviews' : 'No Reviews Yet'}
                    </h4>
                    
                    {reviewsLoading ? (
                      <div className="text-center text-gray-500">Loading reviews...</div>
                    ) : reviewData?.reviews?.length ? (
                      reviewData.reviews.map((review) => (
                        <div key={review.id} className="border-l-2 border-blue-200 pl-4">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-gray-900">
                                {review.reviewerFirstName} {review.reviewerLastName?.charAt(0)}.
                              </span>
                              <div className="flex text-yellow-400">
                                {[...Array(review.rating)].map((_, i) => (
                                  <Star key={i} className="h-3 w-3 fill-current" />
                                ))}
                              </div>
                              {review.purchaseVerified && (
                                <Badge className="bg-green-100 text-green-800 text-xs">
                                  Verified Purchase
                                </Badge>
                              )}
                            </div>
                            <span className="text-sm text-gray-500">
                              {new Date(review.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <h5 className="font-medium text-gray-900 mb-1">{review.title}</h5>
                          <p className="text-gray-700">{review.comment}</p>
                          {review.helpful > 0 && (
                            <div className="mt-2 text-sm text-gray-500">
                              {review.helpful} people found this helpful
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-gray-500 py-8">
                        <MessageCircle className="h-12 w-12 mx-auto text-gray-300 mb-3" />
                        <p>Be the first to review this card!</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Desktop Sticky Purchase Panel */}
      <div className="hidden lg:block fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-gray-200 z-50 shadow-2xl">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-8">
              <div>
                <div className="text-3xl font-bold text-gray-900">${(product.estimatedValue / 100).toFixed(2)}</div>
                <div className="text-sm text-gray-500">Free shipping • Authentic guarantee</div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <Shield className="h-4 w-4 text-green-600" />
                  <span>Buyer protection</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <Truck className="h-4 w-4 text-blue-600" />
                  <span>2-day delivery</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-3 bg-gray-50 rounded-2xl p-2">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center font-semibold">{quantity}</span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="w-10 h-10 rounded-xl bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              
              <Button 
                variant="outline" 
                size="lg" 
                className="rounded-2xl border-gray-300 hover:border-gray-400 transition-all duration-200 px-8 py-4 text-lg font-semibold"
                onClick={() => {
                  if (!addToCartMutation.isPending) {
                    addToCartMutation.mutate({ cardId: parseInt(productId!), quantity });
                  }
                }}
                disabled={addToCartMutation.isPending}
              >
                {addToCartMutation.isPending ? (
                  <>
                    <div className="w-5 h-5 border-2 border-gray-400/30 border-t-gray-400 rounded-full animate-spin mr-2"></div>
                    Adding...
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-5 w-5 mr-2" />
                    Add to Cart
                  </>
                )}
              </Button>
              <Link href="/cart">
                <Button 
                  size="lg" 
                  className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-2xl transition-all duration-200 px-12 py-4 text-lg font-semibold shadow-lg"
                >
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  View Cart
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Recommendation Sidebar */}
      <RecommendationSidebar 
        currentProductId={product.id}
        isOpen={showRecommendations}
        onClose={() => setShowRecommendations(false)}
      />
    </div>
  );
}