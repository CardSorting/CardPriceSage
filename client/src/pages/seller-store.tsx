import { useState } from 'react';
import { useRoute, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, 
  Star, 
  Store, 
  MapPin, 
  Calendar, 
  Badge as BadgeIcon,
  Truck,
  Shield,
  Users,
  Package,
  Heart,
  Filter,
  Grid3X3,
  List
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface SellerData {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  profileImageUrl?: string;
  createdAt: string;
  totalCards: number;
  totalSales: number;
  rating: number;
  reviewCount: number;
}

interface SellerCard {
  id: number;
  cardName: string;
  setName: string;
  game: string;
  condition: string;
  estimatedValue: number;
  salePrice?: number;
  cardImage?: string;
  createdAt: string;
}

export default function SellerStore() {
  const [, params] = useRoute('/seller/:id');
  const sellerId = params?.id;
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const { data: seller, isLoading: sellerLoading } = useQuery<SellerData>({
    queryKey: [`/api/sellers/${sellerId}`],
    enabled: !!sellerId
  });

  const { data: sellerCards = [], isLoading: cardsLoading } = useQuery<SellerCard[]>({
    queryKey: [`/api/sellers/${sellerId}/cards`],
    enabled: !!sellerId
  });

  if (sellerLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600 mt-4">Loading seller store...</p>
        </div>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Store className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Seller Not Found</h2>
          <p className="text-gray-600 mb-4">The seller you're looking for doesn't exist.</p>
          <Link href="/marketplace">
            <Button>Back to Marketplace</Button>
          </Link>
        </div>
      </div>
    );
  }

  const memberSince = new Date(seller.createdAt).getFullYear();
  const positiveRating = seller.reviewCount > 0 ? ((seller.rating / 5) * 100).toFixed(1) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-gray-200 p-4">
        <div className="flex items-center space-x-3">
          <Link href="/marketplace">
            <Button variant="ghost" size="sm" className="p-2">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-lg font-semibold text-gray-900">Seller Store</h1>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 lg:py-12">
        {/* Desktop Back Button */}
        <div className="hidden lg:block mb-6">
          <Link href="/marketplace">
            <Button variant="ghost" className="hover:bg-gray-100">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Marketplace
            </Button>
          </Link>
        </div>

        {/* Seller Header */}
        <div className="bg-white rounded-2xl p-6 lg:p-8 shadow-sm border border-gray-100 mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-6 lg:space-y-0">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 lg:w-20 lg:h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                <Store className="h-8 w-8 lg:h-10 lg:w-10 text-white" />
              </div>
              <div>
                <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
                  {seller.firstName} {seller.lastName}
                </h1>
                <div className="flex items-center space-x-2 mt-2">
                  <div className="flex text-yellow-400">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`h-4 w-4 ${i < Math.floor(seller.rating) ? 'fill-current' : 'text-gray-300'}`} />
                    ))}
                  </div>
                  <span className="text-sm text-gray-600">
                    {seller.rating.toFixed(1)} ({seller.reviewCount} reviews)
                  </span>
                </div>
                <div className="flex items-center space-x-4 mt-2 text-sm text-gray-600">
                  <div className="flex items-center space-x-1">
                    <Calendar className="h-4 w-4" />
                    <span>Member since {memberSince}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex space-x-3">
              <Button variant="outline" className="flex-1 lg:flex-none">
                <Heart className="h-4 w-4 mr-2" />
                Follow Seller
              </Button>
            </div>
          </div>

          {/* Seller Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-gray-100">
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="font-semibold text-gray-900">{positiveRating}%</div>
              <div className="text-xs text-gray-600">Positive</div>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="font-semibold text-gray-900">{seller.totalSales}</div>
              <div className="text-xs text-gray-600">Sales</div>
            </div>
            <div className="text-center p-3 bg-gray-50 rounded-lg">
              <div className="font-semibold text-gray-900">{seller.totalCards}</div>
              <div className="text-xs text-gray-600">Listed</div>
            </div>
          </div>

          {/* Seller Badges */}
          <div className="flex flex-wrap gap-2 mt-4">
            <Badge className="bg-green-100 text-green-800">
              <BadgeIcon className="h-3 w-3 mr-1" />
              Verified Seller
            </Badge>
            <Badge className="bg-blue-100 text-blue-800">
              <Truck className="h-3 w-3 mr-1" />
              Fast Shipper
            </Badge>
            <Badge className="bg-purple-100 text-purple-800">
              <Shield className="h-3 w-3 mr-1" />
              Trusted
            </Badge>
          </div>
        </div>

        {/* Store Content */}
        <Tabs defaultValue="items" className="space-y-6">
          <div className="flex items-center justify-between">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="items">Items ({seller.totalCards})</TabsTrigger>
              <TabsTrigger value="reviews">Reviews ({seller.reviewCount})</TabsTrigger>
            </TabsList>

            <div className="hidden lg:flex items-center space-x-2">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('grid')}
              >
                <Grid3X3 className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'list' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <TabsContent value="items">
            {cardsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-gray-600 mt-4">Loading cards...</p>
              </div>
            ) : sellerCards.length > 0 ? (
              <div className={`grid gap-6 ${viewMode === 'grid' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-1'}`}>
                {sellerCards.map((card) => (
                  <Link key={card.id} href={`/product/${card.id}`}>
                    <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                      <CardContent className="p-4">
                        {card.cardImage && (
                          <div className="aspect-[3/4] bg-gray-100 rounded-lg mb-3 overflow-hidden">
                            <img
                              src={card.cardImage}
                              alt={card.cardName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <h3 className="font-semibold text-gray-900 mb-1">{card.cardName}</h3>
                        <p className="text-sm text-gray-600 mb-2">{card.setName}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-lg font-bold text-gray-900">
                            ${(card.salePrice || card.estimatedValue / 100).toFixed(2)}
                          </span>
                          <Badge variant="secondary">{card.condition}</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Package className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-900 mb-2">No Items Listed</h3>
                <p className="text-gray-600">This seller hasn't listed any cards yet.</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="reviews">
            <div className="text-center py-12">
              <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">Seller Reviews</h3>
              <p className="text-gray-600">Reviews for this seller will be displayed here.</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}