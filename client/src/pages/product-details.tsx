import { useState, useEffect } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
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
  Plus
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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
  createdAt: string;
  originalImage?: string;
}

export default function ProductDetails() {
  const [, params] = useRoute('/product/:id');
  const productId = params?.id;
  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [isWishlisted, setIsWishlisted] = useState(false);

  const { data: product, isLoading, error } = useQuery<ProductDetailsData>({
    queryKey: ['/api/marketplace/product', productId],
    enabled: !!productId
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
          
          {/* Content Skeleton */}
          <div className="max-w-7xl mx-auto px-4 py-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="w-full h-96 bg-gray-200 rounded-lg"></div>
              <div className="space-y-4">
                <div className="w-3/4 h-6 bg-gray-200 rounded"></div>
                <div className="w-1/2 h-4 bg-gray-200 rounded"></div>
                <div className="w-1/4 h-8 bg-gray-200 rounded"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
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

  const images = [
    product.cardImage,
    product.originalImage
  ].filter(Boolean);

  const currentPrice = product.salePrice || product.estimatedValue;
  const originalPrice = product.salePrice ? product.estimatedValue : null;
  const savings = originalPrice ? originalPrice - currentPrice : 0;
  const savingsPercent = originalPrice ? Math.round((savings / originalPrice) * 100) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b sticky top-0 z-50">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center space-x-3">
            <Link href="/">
              <Button variant="ghost" size="sm" className="p-2">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="font-semibold text-gray-900 truncate">Product Details</h1>
          </div>
          <div className="flex items-center space-x-2">
            <Button variant="ghost" size="sm" className="p-2">
              <Share2 className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="sm" className="p-2">
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      {/* Desktop Breadcrumb */}
      <div className="hidden lg:block bg-white border-b">
        <div className="max-w-7xl mx-auto px-8 py-4">
          <nav className="flex items-center space-x-2 text-sm text-gray-600">
            <Link href="/" className="hover:text-gray-900">Marketplace</Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-gray-900">{product.cardName}</span>
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Product Images */}
          <div className="space-y-4">
            {/* Main Image */}
            <div className="aspect-[3/4] bg-white rounded-2xl border shadow-sm overflow-hidden">
              {images.length > 0 ? (
                <img
                  src={images[selectedImage] || images[0]}
                  alt={product.cardName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Package className="h-16 w-16 text-gray-300" />
                </div>
              )}
            </div>

            {/* Thumbnail Images */}
            {images.length > 1 && (
              <div className="flex space-x-2">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImage(index)}
                    className={`w-20 h-28 rounded-lg border-2 overflow-hidden ${
                      selectedImage === index ? 'border-blue-500' : 'border-gray-200'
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
          </div>

          {/* Product Information */}
          <div className="space-y-6">
            {/* Product Title & Basic Info */}
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                    {product.game}
                  </Badge>
                  <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 leading-tight">
                    {product.cardName}
                  </h1>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsWishlisted(!isWishlisted)}
                  className="hidden lg:flex p-2"
                >
                  <Heart className={`h-6 w-6 ${isWishlisted ? 'fill-red-500 text-red-500' : ''}`} />
                </Button>
              </div>

              <div className="flex items-center space-x-4 text-sm text-gray-600">
                {product.setName !== 'Unknown' && (
                  <span>Set: {product.setName}</span>
                )}
                {product.cardNumber && (
                  <span>#{product.cardNumber}</span>
                )}
                {product.rarity && (
                  <span>Rarity: {product.rarity}</span>
                )}
              </div>
            </div>

            {/* Condition & Authenticity */}
            <div className="flex items-center space-x-4">
              <Badge className={getConditionColor(product.condition)}>
                {product.condition}
              </Badge>
              <div className="flex items-center space-x-1 text-sm text-green-600">
                <Shield className="h-4 w-4" />
                <span>Authenticated</span>
              </div>
            </div>

            {/* Pricing */}
            <div className="space-y-2">
              <div className="flex items-baseline space-x-3">
                <span className="text-3xl font-bold text-gray-900">
                  {formatPrice(currentPrice)}
                </span>
                {originalPrice && savings > 0 && (
                  <>
                    <span className="text-lg text-gray-500 line-through">
                      {formatPrice(originalPrice)}
                    </span>
                    <Badge variant="destructive" className="bg-red-100 text-red-800">
                      Save {savingsPercent}%
                    </Badge>
                  </>
                )}
              </div>
              {savings > 0 && (
                <p className="text-sm text-green-600">
                  You save {formatPrice(savings)}
                </p>
              )}
            </div>

            {/* Quantity & Stock */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">Quantity</span>
                <span className="text-sm text-green-600">
                  {product.quantity} in stock
                </span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="flex items-center border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="p-2 h-10 w-10"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="px-4 py-2 text-center min-w-[60px]">{quantity}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuantity(Math.min(product.quantity, quantity + 1))}
                    className="p-2 h-10 w-10"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3">
              <Button className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3 text-lg font-semibold">
                <ShoppingCart className="h-5 w-5 mr-2" />
                Add to Cart
              </Button>
              <Button variant="outline" className="w-full py-3 text-lg font-semibold">
                Buy Now
              </Button>
            </div>

            {/* Shipping & Returns */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center space-x-3">
                  <Truck className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="font-medium text-sm">Free Shipping</p>
                    <p className="text-xs text-gray-600">On orders over $25</p>
                  </div>
                </div>
                <Separator />
                <div className="flex items-center space-x-3">
                  <RotateCcw className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="font-medium text-sm">30-Day Returns</p>
                    <p className="text-xs text-gray-600">Easy returns & exchanges</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Seller Information */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <User className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium text-sm">{product.sellerName}</p>
                      <div className="flex items-center space-x-1">
                        <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <span className="text-xs text-gray-600">4.8 (127 reviews)</span>
                      </div>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    View Store
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Product Details Tabs */}
        <div className="mt-12">
          <Tabs defaultValue="description" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="description">Description</TabsTrigger>
              <TabsTrigger value="condition">Condition</TabsTrigger>
              <TabsTrigger value="shipping">Shipping</TabsTrigger>
            </TabsList>
            
            <TabsContent value="description" className="mt-6">
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Product Description</h3>
                  {product.description ? (
                    <p className="text-gray-700 leading-relaxed">{product.description}</p>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-gray-700">
                        This {product.cardName} card from the {product.setName !== 'Unknown' ? product.setName : product.game} set 
                        is in {product.condition.toLowerCase()} condition. A perfect addition to any collector's portfolio.
                      </p>
                      <div className="grid grid-cols-2 gap-4 mt-4">
                        <div>
                          <span className="text-sm font-medium text-gray-900">Game:</span>
                          <span className="text-sm text-gray-600 ml-2">{product.game}</span>
                        </div>
                        <div>
                          <span className="text-sm font-medium text-gray-900">Condition:</span>
                          <span className="text-sm text-gray-600 ml-2">{product.condition}</span>
                        </div>
                        {product.setName !== 'Unknown' && (
                          <div>
                            <span className="text-sm font-medium text-gray-900">Set:</span>
                            <span className="text-sm text-gray-600 ml-2">{product.setName}</span>
                          </div>
                        )}
                        {product.rarity && (
                          <div>
                            <span className="text-sm font-medium text-gray-900">Rarity:</span>
                            <span className="text-sm text-gray-600 ml-2">{product.rarity}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="condition" className="mt-6">
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Condition Details</h3>
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Badge className={getConditionColor(product.condition)}>
                        {product.condition}
                      </Badge>
                      <span className="text-sm text-gray-600">
                        Professionally graded and authenticated
                      </span>
                    </div>
                    <div className="prose prose-sm text-gray-700">
                      <p>
                        Our condition grading follows industry standards to ensure accuracy and consistency. 
                        Each card is carefully inspected for centering, corners, edges, and surface quality.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
            
            <TabsContent value="shipping" className="mt-6">
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Shipping Information</h3>
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3">
                      <Truck className="h-5 w-5 text-green-600" />
                      <div>
                        <p className="font-medium text-sm">Standard Shipping</p>
                        <p className="text-sm text-gray-600">5-7 business days • Free on orders $25+</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <MapPin className="h-5 w-5 text-blue-600" />
                      <div>
                        <p className="font-medium text-sm">Express Shipping</p>
                        <p className="text-sm text-gray-600">2-3 business days • $9.99</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Award className="h-5 w-5 text-purple-600" />
                      <div>
                        <p className="font-medium text-sm">Secure Packaging</p>
                        <p className="text-sm text-gray-600">Cards protected with top loaders and tracking</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}