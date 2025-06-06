import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { FileUpload } from "@/components/file-upload";
import { CardAnalysis } from "@/components/card-analysis";
import { PriceAnalysis } from "@/components/price-analysis";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Search, Settings, HelpCircle, Package, LogOut, User } from "lucide-react";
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

  const handleExport = () => {
    if (!analysisResult) return;
    
    const exportData = {
      card: analysisResult.card,
      pricing: analysisResult.pricing,
      timestamp: new Date().toISOString(),
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `card-analysis-${analysisResult.card.name.replace(/\s+/g, '-').toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Report Exported",
      description: "Analysis report downloaded successfully",
    });
  };

  const handleReset = () => {
    setSelectedFile(null);
    setAnalysisResult(null);
    setAnalysisStage('idle');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-0">
      {/* Mobile Header */}
      <header className="md:hidden bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <Search className="text-white" size={16} />
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900">Card Scanner</h1>
                <p className="text-xs text-gray-500">AI Analysis</p>
              </div>
            </div>
            {user && (
              <div className="flex items-center space-x-2">
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => window.location.href = "/api/logout"}
                  className="p-2"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Header */}
      <header className="hidden md:block bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center">
                <Search className="text-white" size={20} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Card Price Fetcher</h1>
                <p className="text-sm text-gray-500">AI-Powered Trading Card Analysis</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {user && (
                <>
                  <Link href="/manage">
                    <Button variant="outline" className="flex items-center space-x-2">
                      <Package className="h-4 w-4" />
                      <span>Seller Dashboard</span>
                    </Button>
                  </Link>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <User className="h-4 w-4" />
                    <span>{user.firstName || user.email}</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => window.location.href = "/api/logout"}
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              )}
              <Button variant="ghost" size="sm">
                <HelpCircle size={18} />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Hero - Simplified */}
      <div className="md:hidden px-4 py-6 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Scan Any Trading Card
        </h2>
        <p className="text-sm text-gray-600">
          Upload an image for instant AI identification and pricing
        </p>
      </div>

      {/* Desktop Hero */}
      <main className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Identify Any Trading Card <span className="text-blue-600">Instantly</span>
          </h2>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Upload your trading card image and get instant identification with current market prices powered by AI vision and real-time web search.
          </p>
        </div>

        {/* Main Interface */}
        <div className="grid lg:grid-cols-2 gap-8 mb-12">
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
              <div className="flex justify-center">
                <Button
                  onClick={handleAnalyze}
                  className="bg-blue-600 hover:bg-blue-700 px-8 py-3 text-lg"
                  disabled={analysisMutation.isPending}
                >
                  <Search className="mr-2" size={20} />
                  Analyze Card & Get Price
                </Button>
              </div>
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
              <PriceAnalysis
                pricing={analysisResult.pricing}
                onExport={handleExport}
                onReset={handleReset}
              />
            )}
          </div>
        </div>
      </main>

      {/* Mobile Main Interface */}
      <div className="md:hidden px-4 space-y-6">
        <FileUpload
          onFileSelect={handleFileSelect}
          onFileRemove={handleFileRemove}
          selectedFile={selectedFile}
          isUploading={analysisMutation.isPending}
          uploadProgress={analysisStage === 'uploading' ? 25 : analysisStage === 'identifying' ? 50 : analysisStage === 'pricing' ? 75 : 100}
        />

        {selectedFile && !analysisMutation.isPending && analysisStage !== 'complete' && (
          <div className="flex justify-center">
            <Button
              onClick={handleAnalyze}
              className="bg-blue-600 hover:bg-blue-700 w-full py-3 text-lg"
              disabled={analysisMutation.isPending}
            >
              <Search className="mr-2" size={20} />
              Analyze Card & Get Price
            </Button>
          </div>
        )}

        <CardAnalysis
          card={analysisResult?.card}
          isAnalyzing={analysisMutation.isPending}
          analysisStage={analysisStage}
        />

        {analysisResult && (
          <PriceAnalysis
            pricing={analysisResult.pricing}
            onExport={handleExport}
            onReset={handleReset}
          />
        )}

        {/* Mobile Quick Tips */}
        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900 mb-2">Quick Tips</h3>
          <ul className="text-xs text-gray-600 space-y-1">
            <li>• Ensure good lighting</li>
            <li>• Keep the card flat</li>
            <li>• Avoid shadows and glare</li>
          </ul>
        </div>
      </div>

      {/* Desktop API Demo Section */}
      <div className="hidden md:block max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* API Demo Section */}
        <Card className="mb-12">
          <CardContent className="p-8">
            <div className="max-w-4xl mx-auto">
              <div className="text-center mb-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-2">API Integration</h3>
                <p className="text-gray-600">Integrate card identification into your own applications</p>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                    <Search className="text-blue-600 mr-2" size={16} />
                    Example Request
                  </h4>
                  <div className="bg-gray-900 rounded-lg p-4">
                    <pre className="text-green-400 text-sm overflow-x-auto">
{`POST /api/claude/chat
Content-Type: multipart/form-data

{
  "image": [uploaded_file],
  "message": "What is this card and how much is it worth?"
}`}
                    </pre>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center">
                    <Settings className="text-blue-600 mr-2" size={16} />
                    Example Response
                  </h4>
                  <div className="bg-gray-900 rounded-lg p-4">
                    <pre className="text-blue-400 text-sm overflow-x-auto">
{`{
  "card": {
    "name": "Charizard",
    "set": "Base Set",
    "number": "4/102",
    "rarity": "Rare Holo"
  },
  "pricing": {
    "current": 450,
    "range": {"low": 380, "high": 520},
    "confidence": 92
  }
}`}
                    </pre>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex justify-center space-x-4">
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <Search className="mr-2" size={16} />
                  View Documentation
                </Button>
                <Button variant="outline">
                  <Settings className="mr-2" size={16} />
                  Get API Key
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                  <Search className="text-white" size={16} />
                </div>
                <span className="font-bold text-gray-900">Card Price Fetcher</span>
              </div>
              <p className="text-gray-600 text-sm">AI-powered trading card identification and market price analysis.</p>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Product</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Features</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">API Documentation</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Pricing</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Support</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><a href="#" className="hover:text-blue-600 transition-colors">Help Center</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Contact Us</a></li>
                <li><a href="#" className="hover:text-blue-600 transition-colors">Status</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Connect</h4>
              <div className="flex space-x-3">
                <a href="#" className="text-gray-400 hover:text-blue-600 transition-colors">
                  <i className="fab fa-twitter"></i>
                </a>
                <a href="#" className="text-gray-400 hover:text-blue-600 transition-colors">
                  <i className="fab fa-github"></i>
                </a>
                <a href="#" className="text-gray-400 hover:text-blue-600 transition-colors">
                  <i className="fab fa-discord"></i>
                </a>
              </div>
            </div>
          </div>
          
          <div className="border-t border-gray-200 mt-8 pt-6 text-center">
            <p className="text-sm text-gray-500">&copy; 2024 Card Price Fetcher. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
