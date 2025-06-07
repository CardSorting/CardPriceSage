import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Star, 
  TrendingUp, 
  Eye, 
  Sparkles,
  ChevronRight,
  ArrowRight
} from "lucide-react";

interface RecommendedCard {
  id: number;
  cardName: string;
  setName: string;
  game: string;
  estimatedValue: number;
  cardImage?: string;
  rarity?: string;
  condition: string;
  confidence: number;
  reason: string;
  trending: boolean;
  priceChange: number;
  viewCount: number;
}

interface RecommendationData {
  forYou: RecommendedCard[];
  trending: RecommendedCard[];
  similarCollectors: RecommendedCard[];
  priceAlerts: RecommendedCard[];
}

interface RecommendationSectionProps {
  currentProductId: number;
}

export function RecommendationSection({ currentProductId }: RecommendationSectionProps) {
  const { data: recommendations, isLoading } = useQuery<RecommendationData>({
    queryKey: ['/api/recommendations', currentProductId],
    enabled: !!currentProductId
  });

  const formatPrice = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(cents / 100);
  };

  // Get the top recommendations from "For You" category, fallback to trending
  const topRecommendations = recommendations?.forYou?.slice(0, 3) || 
                            recommendations?.trending?.slice(0, 3) || 
                            [];

  if (isLoading) {
    return (
      <div className="mt-8 lg:mt-10">
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
          <div className="flex items-center space-x-3 mb-6">
            <div className="w-10 h-10 bg-gray-200 rounded-full animate-pulse"></div>
            <div>
              <div className="h-5 bg-gray-200 rounded w-40 animate-pulse mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-60 animate-pulse"></div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-32 bg-gray-200 rounded-xl mb-3"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!recommendations || topRecommendations.length === 0) {
    return (
      <div className="mt-8 lg:mt-10">
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-2xl p-6 border border-blue-100">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Building Your Recommendations</h3>
              <p className="text-sm text-gray-600">Add more cards to your collection for personalized suggestions</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 lg:mt-10">
      <div className="bg-white rounded-2xl p-6 lg:p-8 border border-gray-100 shadow-sm">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900">Recommended for You</h3>
              <p className="text-sm text-gray-600">Based on your collection and interests</p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
          >
            View All
            <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>

        {/* Recommendations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {topRecommendations.map((card) => (
            <Link key={card.id} href={`/product/${card.id}`}>
              <Card className="hover:shadow-lg transition-all duration-200 cursor-pointer border border-gray-200 hover:border-blue-300 group">
                <CardContent className="p-4">
                  {/* Card Image */}
                  <div className="aspect-[3/4] bg-gray-100 rounded-xl overflow-hidden mb-4 relative">
                    {card.cardImage ? (
                      <img
                        src={card.cardImage}
                        alt={card.cardName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400">
                        <Star className="h-8 w-8" />
                      </div>
                    )}
                    
                    {/* Trending Badge */}
                    {card.trending && (
                      <Badge className="absolute top-2 right-2 bg-red-500 text-white text-xs">
                        Hot
                      </Badge>
                    )}
                    
                    {/* Confidence Score */}
                    <div className="absolute bottom-2 left-2">
                      <Badge variant="secondary" className="bg-white/90 text-gray-700 text-xs">
                        {card.confidence}% match
                      </Badge>
                    </div>
                  </div>

                  {/* Card Info */}
                  <div className="space-y-2">
                    <div>
                      <h4 className="font-semibold text-gray-900 truncate group-hover:text-blue-600 transition-colors">
                        {card.cardName}
                      </h4>
                      <p className="text-xs text-gray-600 truncate">
                        {card.setName} • {card.game}
                      </p>
                    </div>

                    {/* Price and Stats */}
                    <div className="flex items-center justify-between">
                      <div className="text-lg font-bold text-gray-900">
                        {formatPrice(card.estimatedValue)}
                      </div>
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <Eye className="h-3 w-3" />
                        <span>{card.viewCount}</span>
                      </div>
                    </div>

                    {/* Price Change */}
                    {card.priceChange !== 0 && (
                      <div className={`flex items-center space-x-1 text-xs ${
                        card.priceChange > 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        <TrendingUp className="h-3 w-3" />
                        <span>
                          {card.priceChange > 0 ? '+' : ''}{card.priceChange}%
                        </span>
                      </div>
                    )}

                    {/* Recommendation Reason */}
                    <div className="pt-2 border-t border-gray-100">
                      <p className="text-xs text-gray-600 truncate">
                        {card.reason}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Show More Button */}
        {recommendations && (recommendations.forYou?.length > 3 || recommendations.trending?.length > 3) && (
          <div className="mt-6 text-center">
            <Button 
              variant="outline" 
              className="rounded-xl px-8 py-2 border-gray-300 hover:border-blue-400 hover:text-blue-600"
            >
              Show More Recommendations
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}