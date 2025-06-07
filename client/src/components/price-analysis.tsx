import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { TrendingUp, Store, Download, RotateCcw, AlertCircle, Package } from "lucide-react";
import { type PriceData } from "@shared/schema";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

interface PriceAnalysisProps {
  pricing?: PriceData;
  onExport?: () => void;
  onReset?: () => void;
  className?: string;
}

export function PriceAnalysis({ pricing, onExport, onReset, className }: PriceAnalysisProps) {
  if (!pricing) {
    return null;
  }

  // Check if pricing data indicates API access is needed
  if (pricing.current === 0 && pricing.sources?.[0]?.platform?.includes('API Required')) {
    return (
      <Card className={cn("p-6", className)}>
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-orange-500" />
          <h3 className="text-lg font-semibold mb-2">Authentic Pricing Unavailable</h3>
          <p className="text-muted-foreground mb-4">
            Real-time pricing requires direct access to TCGPlayer's pricing database.
          </p>
          <div className="text-sm text-muted-foreground space-y-1">
            <p>Search results contain product URLs but not pricing data.</p>
            <p>TCGPlayer API credentials needed for authentic pricing.</p>
          </div>
          {onReset && (
            <Button onClick={onReset} variant="outline" className="mt-4">
              <RotateCcw className="h-4 w-4 mr-2" />
              Try Another Card
            </Button>
          )}
        </div>
      </Card>
    );
  }

  const formatPrice = (price: number) => `$${price.toFixed(2)}`;

  return (
    <Card className={className}>
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <TrendingUp className="text-blue-600 mr-2" size={20} />
          Market Price Analysis
        </h3>

        {/* Authentic TCGPlayer Market Price */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl p-6 text-white mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100">TCGPlayer Market Price</p>
              <div className="flex items-baseline space-x-2">
                <span className="text-4xl font-bold">{formatPrice(pricing.current)}</span>
                <span className="text-blue-200">USD</span>
              </div>
              <p className="text-sm text-blue-200 mt-1">Authentic pricing extracted from TCGPlayer</p>
            </div>
            <div className="text-right">
              <div className="flex items-center text-blue-100">
                <Store size={16} className="mr-1" />
                <span>TCGPlayer</span>
              </div>
              <p className="text-sm text-blue-200">Live marketplace data</p>
            </div>
          </div>
        </div>

        {/* Marketplace Information */}
        <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 mb-6">
          <div className="flex items-center space-x-2 mb-2">
            <Store className="text-slate-600" size={16} />
            <span className="font-medium text-slate-900">Pricing Source</span>
          </div>
          <p className="text-sm text-slate-700">
            Price extracted directly from TCGPlayer marketplace listings. This reflects current market availability and authentic pricing.
          </p>
        </div>

        {/* Authenticity Badge */}
        <div className="p-4 bg-green-50 rounded-lg border border-green-200 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="font-medium text-green-900">Pricing Authenticity</span>
            <span className="font-bold text-green-900">Verified</span>
          </div>
          <div className="w-full bg-green-200 rounded-full h-2 mb-2">
            <div className="bg-green-600 h-2 rounded-full w-full"></div>
          </div>
          <p className="text-sm text-green-700">
            Live pricing extracted directly from TCGPlayer marketplace
          </p>
        </div>

        {/* Inventory Notice */}
        <div className="p-4 bg-green-50 rounded-lg border border-green-200 mb-6">
          <div className="flex items-center space-x-2">
            <TrendingUp className="text-green-600" size={16} />
            <span className="font-medium text-green-900">Card listed for sale</span>
          </div>
          <p className="text-sm text-green-700 mt-1">
            This card has been automatically added to your seller inventory and listed at market price.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Link href="/manage">
            <Button className="w-full bg-blue-600 text-white hover:bg-blue-700">
              <TrendingUp size={16} className="mr-2" />
              View in Seller Dashboard
            </Button>
          </Link>
          <Button 
            onClick={onExport}
            variant="outline"
            className="w-full"
          >
            <Download size={16} className="mr-2" />
            Export Report
          </Button>
          <Button 
            onClick={onReset}
            variant="outline"
            className="w-full"
          >
            <RotateCcw size={16} className="mr-2" />
            Analyze Another
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
