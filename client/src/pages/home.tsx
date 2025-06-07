import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { FileUpload } from "@/components/file-upload";
import { CardAnalysis } from "@/components/card-analysis";
import { PriceAnalysis } from "@/components/price-analysis";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Search, 
  Package, 
  LogOut, 
  User, 
  Store, 
  TrendingUp, 
  DollarSign, 
  Camera, 
  BarChart3, 
  ShoppingCart,
  Plus,
  ArrowRight,
  Zap,
  Target,
  Shield,
  HelpCircle,
  Settings
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { analyzeCard, getRecentAnalyses } from "@/lib/anthropic";
import { type AnalysisResponse } from "@shared/schema";

type AnalysisStage = 'idle' | 'uploading' | 'identifying' | 'pricing' | 'complete';

export default function Home() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>('idle');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  // Get recent analyses
  const { data: recentAnalyses } = useQuery({
    queryKey: ['/api/analyses/recent'],
    enabled: false // Only fetch when needed
  });

  // Card analysis mutation
  const analysisMutation = useMutation({
    mutationFn: (file: File) => analyzeCard(file),
    onSuccess: (data) => {
      setAnalysisResult(data);
      setAnalysisStage('complete');
      toast({
        title: "Card Added to Inventory",
        description: `${data.card.name} scanned and listed for sale at $${data.pricing.current.toFixed(2)}`,
      });
    },
    onError: (error) => {
      setAnalysisStage('idle');
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setAnalysisResult(null);
  };

  const handleFileRemove = () => {
    setSelectedFile(null);
    setAnalysisResult(null);
    setAnalysisStage('idle');
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;

    setAnalysisStage('uploading');
    
    // Simulate progress through stages
    setTimeout(() => setAnalysisStage('identifying'), 500);
    setTimeout(() => setAnalysisStage('pricing'), 2000);
    
    analysisMutation.mutate(selectedFile);
  };

  const handleAddToInventory = () => {
    if (!analysisResult) return;
    
    toast({
      title: "Card Added to Inventory",
      description: `${analysisResult.card.name} added to your store inventory`,
    });
    
    // Reset for next card
    handleReset();
  };

  const handleReset = () => {
    setSelectedFile(null);
    setAnalysisResult(null);
    setAnalysisStage('idle');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 pb-20 md:pb-0">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Store className="text-white" size={20} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">CardSync Pro</h1>
                <p className="text-sm text-gray-500">Business Inventory Management</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {user ? (
                <>
                  <Link href="/manage">
                    <Button variant="outline" className="flex items-center space-x-2">
                      <BarChart3 className="h-4 w-4" />
                      <span className="hidden sm:inline">Dashboard</span>
                    </Button>
                  </Link>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">{user.firstName || user.email}</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => window.location.href = "/api/logout"}
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button onClick={() => window.location.href = "/api/auth/login"}>
                  Sign In
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <Badge className="mb-4 bg-blue-100 text-blue-800 hover:bg-blue-100">
            <Zap className="w-3 h-3 mr-1" />
            AI-Powered Inventory
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
            Scale Your Card Business with
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600"> AI Intelligence</span>
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto mb-8">
            Instantly identify, price, and list thousands of trading cards. Built for card shops, dealers, and serious collectors who need professional-grade inventory management.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button size="lg" className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 px-8 py-4 text-lg">
              <Plus className="mr-2" size={20} />
              Start Adding Inventory
            </Button>
            <Link href="/manage">
              <Button variant="outline" size="lg" className="px-8 py-4 text-lg">
                <BarChart3 className="mr-2" size={20} />
                View Dashboard
              </Button>
            </Link>
          </div>
        </div>

        {/* Value Proposition Cards */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Zap className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Lightning Fast Scanning</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Scan and identify cards in under 3 seconds. Our AI recognizes over 500,000 cards across Pokemon, Magic, Yu-Gi-Oh, and more.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-cyan-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <TrendingUp className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Real-Time Market Pricing</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Get live pricing from TCGPlayer, eBay, and other major marketplaces. Set competitive prices and maximize your profits.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="text-center hover:shadow-xl transition-all duration-300 border-0 shadow-lg">
            <CardHeader>
              <div className="w-16 h-16 bg-gradient-to-r from-purple-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Target className="text-white" size={32} />
              </div>
              <CardTitle className="text-xl">Smart Inventory Management</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-base">
                Track condition, set prices, and organize by game, set, or rarity. Perfect for both online and physical stores.
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Quick Action Section */}
        <div className="bg-white rounded-2xl shadow-xl border-0 p-8 mb-16">
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Add Cards to Your Inventory</h2>
            <p className="text-gray-600 text-lg">Scan individual cards or bulk upload your collection</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Upload Section */}
            <div className="space-y-6">
              <FileUpload
                onFileSelect={handleFileSelect}
                onFileRemove={handleFileRemove}
                selectedFile={selectedFile}
                isUploading={analysisMutation.isPending}
                uploadProgress={analysisStage === 'uploading' ? 25 : analysisStage === 'identifying' ? 50 : analysisStage === 'pricing' ? 75 : 100}
              />

              {selectedFile && !analysisMutation.isPending && analysisStage !== 'complete' && (
                <Button
                  onClick={handleAnalyze}
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 py-4 text-lg"
                  disabled={analysisMutation.isPending}
                >
                  <Camera className="mr-2" size={20} />
                  Scan & Add to Inventory
                </Button>
              )}
            </div>

            {/* Results Section */}
            <div className="space-y-6">
              <CardAnalysis
                card={analysisResult?.card}
                isAnalyzing={analysisMutation.isPending}
                analysisStage={analysisStage}
              />

              {analysisResult && (
                <div className="space-y-4">
                  <PriceAnalysis
                    pricing={analysisResult.pricing}
                    onReset={handleReset}
                  />
                  <div className="flex gap-3">
                    <Button 
                      onClick={handleAddToInventory}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      <Plus className="mr-2" size={16} />
                      Add to Inventory
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={handleReset}
                      className="flex-1"
                    >
                      Scan Another
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Business Features */}
        <div className="mb-16">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Built for Card Businesses</h2>
            <p className="text-xl text-gray-600">Everything you need to manage and grow your trading card business</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="text-center p-6">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Package className="text-blue-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Bulk Operations</h3>
              <p className="text-sm text-gray-600">Process hundreds of cards at once with batch scanning and pricing updates</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="text-green-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Multi-Platform Sync</h3>
              <p className="text-sm text-gray-600">Sync inventory with eBay, TCGPlayer, and your online store</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <BarChart3 className="text-purple-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Analytics Dashboard</h3>
              <p className="text-sm text-gray-600">Track sales, profit margins, and inventory turnover</p>
            </div>

            <div className="text-center p-6">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                <Shield className="text-orange-600" size={24} />
              </div>
              <h3 className="font-semibold text-gray-900 mb-2">Condition Tracking</h3>
              <p className="text-sm text-gray-600">Accurate condition assessment and grading for optimal pricing</p>
            </div>
          </div>
        </div>

        {/* CTA Section */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-center text-white">
          <h2 className="text-3xl font-bold mb-4">Ready to Transform Your Card Business?</h2>
          <p className="text-xl mb-8 opacity-90">Join thousands of successful card dealers using AI to scale their operations</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {user ? (
              <Link href="/manage">
                <Button size="lg" variant="secondary" className="px-8 py-4 text-lg">
                  <BarChart3 className="mr-2" size={20} />
                  Go to Dashboard
                </Button>
              </Link>
            ) : (
              <Button 
                size="lg" 
                variant="secondary" 
                className="px-8 py-4 text-lg"
                onClick={() => window.location.href = "/api/auth/login"}
              >
                <Store className="mr-2" size={20} />
                Start Your Free Trial
              </Button>
            )}
            <Button size="lg" variant="outline" className="border-white text-white hover:bg-white hover:text-blue-600 px-8 py-4 text-lg">
              <DollarSign className="mr-2" size={20} />
              View Pricing
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <Store className="text-white" size={16} />
                </div>
                <span className="font-bold text-gray-900">CardSync Pro</span>
              </div>
              <p className="text-gray-600 text-sm">Professional trading card inventory management for serious businesses.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Platform</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Inventory Management</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Pricing Intelligence</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Market Analytics</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Business</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Pricing Plans</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Enterprise</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Success Stories</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Support</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Help Center</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Contact Sales</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Training</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-gray-200 mt-8 pt-6 text-center">
            <p className="text-sm text-gray-500">&copy; 2024 CardSync Pro. Built for card business professionals.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
