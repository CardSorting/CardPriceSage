import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Star, 
  TrendingUp, 
  Eye, 
  Heart, 
  ChevronRight, 
  Sparkles, 
  Target,
  Clock,
  Award,
  X
} from "lucide-react";
import { Link } from "wouter";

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

interface RecommendationSidebarProps {
  currentProductId?: number;
  isOpen: boolean;
  onClose: () => void;
}

export function RecommendationSidebar({ currentProductId, isOpen, onClose }: RecommendationSidebarProps) {
  const [activeTab, setActiveTab] = useState<'forYou' | 'trending' | 'similar' | 'alerts'>('forYou');

  const { data: recommendations, isLoading } = useQuery<RecommendationData>({
    queryKey: ['/api/recommendations', currentProductId],
    enabled: isOpen
  });

  if (!isOpen) return null;

  const formatPrice = (cents: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(cents / 100);
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 90) return 'text-green-600';
    if (confidence >= 70) return 'text-yellow-600';
    return 'text-gray-600';
  };

  const getReasonIcon = (reason: string) => {
    if (reason.includes('collection')) return <Target className="h-4 w-4" />;
    if (reason.includes('trending')) return <TrendingUp className="h-4 w-4" />;
    if (reason.includes('similar')) return <Award className="h-4 w-4" />;
    return <Sparkles className="h-4 w-4" />;
  };

  const tabs = [
    { key: 'forYou', label: 'For You', icon: <Sparkles className="h-4 w-4" /> },
    { key: 'trending', label: 'Trending', icon: <TrendingUp className="h-4 w-4" /> },
    { key: 'similar', label: 'Similar', icon: <Award className="h-4 w-4" /> },
    { key: 'alerts', label: 'Price Alerts', icon: <Clock className="h-4 w-4" /> }
  ];

  const getCurrentData = () => {
    if (!recommendations) return [];
    switch (activeTab) {
      case 'forYou': return recommendations.forYou || [];
      case 'trending': return recommendations.trending || [];
      case 'similar': return recommendations.similarCollectors || [];
      case 'alerts': return recommendations.priceAlerts || [];
      default: return [];
    }
  };

  return (
    <div className="fixed inset-0 z-50 lg:relative lg:inset-auto">
      {/* Mobile Overlay */}
      <div 
        className="lg:hidden fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Sidebar */}
      <div className="fixed right-0 top-0 h-full w-full max-w-sm bg-white shadow-2xl lg:shadow-none lg:border-l lg:border-gray-200 lg:relative lg:w-80 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
          <div className="flex items-center space-x-2">
            <Sparkles className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-900">Recommendations</h2>
          </div>
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={onClose}
            className="rounded-full hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 bg-white">
          <div className="flex overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`flex items-center space-x-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-blue-600 text-blue-600 bg-blue-50'
                    : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="flex space-x-3">
                    <div className="w-16 h-20 bg-gray-200 rounded-lg"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/4"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {getCurrentData().length === 0 ? (
                <div className="text-center py-8">
                  <div className="text-gray-400 mb-2">
                    {activeTab === 'forYou' && <Sparkles className="h-8 w-8 mx-auto" />}
                    {activeTab === 'trending' && <TrendingUp className="h-8 w-8 mx-auto" />}
                    {activeTab === 'similar' && <Award className="h-8 w-8 mx-auto" />}
                    {activeTab === 'alerts' && <Clock className="h-8 w-8 mx-auto" />}
                  </div>
                  <p className="text-gray-600 text-sm">
                    {activeTab === 'forYou' && 'Building personalized recommendations...'}
                    {activeTab === 'trending' && 'No trending cards available'}
                    {activeTab === 'similar' && 'Connect with collectors to see recommendations'}
                    {activeTab === 'alerts' && 'Set up price alerts for cards you want'}
                  </p>
                </div>
              ) : (
                getCurrentData().map((card) => (
                  <Link key={card.id} href={`/product/${card.id}`}>
                    <Card className="hover:shadow-md transition-all duration-200 cursor-pointer border border-gray-200 hover:border-blue-300">
                      <CardContent className="p-4">
                        <div className="flex space-x-3">
                          {/* Card Image */}
                          <div className="flex-shrink-0">
                            <div className="w-16 h-20 bg-gray-100 rounded-lg overflow-hidden">
                              {card.cardImage ? (
                                <img
                                  src={card.cardImage}
                                  alt={card.cardName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400">
                                  <Star className="h-6 w-6" />
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Card Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-gray-900 truncate">
                                  {card.cardName}
                                </h3>
                                <p className="text-xs text-gray-600 truncate">
                                  {card.setName} • {card.game}
                                </p>
                              </div>
                              {card.trending && (
                                <Badge variant="secondary" className="ml-2 bg-red-100 text-red-700 text-xs">
                                  Hot
                                </Badge>
                              )}
                            </div>

                            {/* Price and Stats */}
                            <div className="flex items-center justify-between mt-2">
                              <div className="text-sm font-bold text-gray-900">
                                {formatPrice(card.estimatedValue)}
                              </div>
                              <div className="flex items-center space-x-2 text-xs text-gray-500">
                                <Eye className="h-3 w-3" />
                                <span>{card.viewCount}</span>
                              </div>
                            </div>

                            {/* Price Change */}
                            {card.priceChange !== 0 && (
                              <div className={`flex items-center space-x-1 mt-1 text-xs ${
                                card.priceChange > 0 ? 'text-green-600' : 'text-red-600'
                              }`}>
                                <TrendingUp className="h-3 w-3" />
                                <span>
                                  {card.priceChange > 0 ? '+' : ''}{card.priceChange}%
                                </span>
                              </div>
                            )}

                            {/* Recommendation Reason */}
                            <div className="flex items-center space-x-1 mt-2">
                              {getReasonIcon(card.reason)}
                              <span className="text-xs text-gray-600 truncate">
                                {card.reason}
                              </span>
                              <div className={`text-xs font-medium ${getConfidenceColor(card.confidence)}`}>
                                {card.confidence}%
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 p-4 bg-gray-50">
          <div className="text-center">
            <p className="text-xs text-gray-600 mb-2">
              Recommendations powered by AI analysis
            </p>
            <Button variant="outline" size="sm" className="w-full">
              Customize Preferences
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}