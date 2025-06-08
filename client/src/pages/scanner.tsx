import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { FileUpload } from "@/components/file-upload";
import { CardAnalysis } from "@/components/card-analysis";
import { PriceAnalysis } from "@/components/price-analysis";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Camera, 
  Plus, 
  ArrowLeft,
  Package,
  Store,
  Home
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { analyzeCard } from "@/lib/anthropic";
import { apiRequest } from "@/lib/queryClient";
import { type AnalysisResponse } from "@shared/schema";

type AnalysisStage = 'idle' | 'uploading' | 'identifying' | 'pricing' | 'complete';

export default function Scanner() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>('idle');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Card analysis mutation
  const analysisMutation = useMutation({
    mutationFn: (file: File) => analyzeCard(file),
    onSuccess: (data) => {
      setAnalysisResult(data);
      setAnalysisStage('complete');
      toast({
        title: "Card Analyzed Successfully",
        description: `${data.card.name} identified and priced`,
      });
    },
    onError: (error) => {
      setAnalysisStage('idle');
      toast({
        title: "Analysis Failed",
        description: "Could not analyze the card. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Add to collection mutation
  const addToCollectionMutation = useMutation({
    mutationFn: async (analysisId: number) => {
      const response = await fetch('/api/collections/add-from-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ analysisId }),
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to add card to collection');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Card Added to Collection",
        description: `${analysisResult?.card.name} added to your collection`,
      });
      // Invalidate cache to refresh collection data
      queryClient.invalidateQueries({ queryKey: ['/api/cards'] });
      queryClient.invalidateQueries({ queryKey: ['/api/marketplace'] });
      handleReset();
    },
    onError: (error) => {
      toast({
        title: "Failed to Add Card",
        description: "Could not add the card to your collection. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setAnalysisResult(null);
    setAnalysisStage('idle');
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

  const handleAddToCollection = () => {
    if (!analysisResult?.analysisId) return;
    
    addToCollectionMutation.mutate(analysisResult.analysisId);
  };

  const handleReset = () => {
    setSelectedFile(null);
    setAnalysisResult(null);
    setAnalysisStage('idle');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 pb-20 md:pb-0">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur-sm shadow-sm border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top navigation bar */}
          <div className="flex items-center justify-between py-3 border-b border-gray-50">
            <Link to="/" className="flex items-center text-gray-600 hover:text-gray-900 transition-colors">
              <ArrowLeft size={20} className="mr-2" />
              <span className="text-sm font-medium">Back</span>
            </Link>
            
            <div className="flex items-center space-x-2">
              <Link to="/">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 px-3 text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                >
                  <Home size={16} className="mr-1.5" />
                  <span className="hidden sm:inline">Browse</span>
                </Button>
              </Link>
              <Link to="/manage">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 px-3 text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                >
                  <Store size={16} className="mr-1.5" />
                  <span className="hidden sm:inline">Sell</span>
                </Button>
              </Link>
            </div>
          </div>
          
          {/* Main header content */}
          <div className="py-6">
            <div className="text-center">
              <div className="flex items-center justify-center space-x-3 mb-3">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                  <Camera className="text-white" size={24} />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Scan Card</h1>
                </div>
              </div>
              <p className="text-gray-500 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
                Instantly identify and price your trading cards with AI-powered analysis
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Scanner Interface */}
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Mobile-first single column layout */}
          <div className="p-6 sm:p-8">
            {/* Upload Section - Always shown first on mobile */}
            <div className="space-y-6">
              <div className="text-center sm:text-left">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">Upload Your Card</h2>
                <p className="text-gray-500 text-sm">Take a photo or select from your device</p>
              </div>
              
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
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 py-4 text-base font-medium rounded-2xl shadow-lg transition-all duration-200 active:scale-98"
                  disabled={analysisMutation.isPending}
                >
                  <Camera className="mr-2" size={20} />
                  Analyze Card
                </Button>
              )}
            </div>

            {/* Results Section - Appears below upload on mobile */}
            {(analysisMutation.isPending || analysisResult) && (
              <div className="mt-8 pt-8 border-t border-gray-100">
                <div className="text-center sm:text-left mb-6">
                  <h2 className="text-xl font-semibold text-gray-900 mb-2">Analysis Results</h2>
                  <p className="text-gray-500 text-sm">AI-powered identification and pricing</p>
                </div>
                
                <CardAnalysis
                  card={analysisResult?.card}
                  isAnalyzing={analysisMutation.isPending}
                  analysisStage={analysisStage}
                />

                {analysisResult && (
                  <div className="space-y-4 mt-6">
                    <PriceAnalysis
                      pricing={analysisResult.pricing}
                      onReset={handleReset}
                    />
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Button 
                        onClick={handleAddToCollection}
                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-2xl py-4 font-medium shadow-lg transition-all duration-200 active:scale-98"
                        disabled={addToCollectionMutation.isPending}
                      >
                        <Plus className="mr-2" size={18} />
                        {addToCollectionMutation.isPending ? 'Adding...' : 'Add to Collection'}
                      </Button>
                      
                      <Button 
                        variant="outline" 
                        onClick={handleReset}
                        className="w-full rounded-2xl py-4 font-medium border-gray-200 hover:bg-gray-50 transition-all duration-200 active:scale-98"
                      >
                        Scan Another
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tips Section - Only shown when no analysis in progress */}
            {!analysisMutation.isPending && !analysisResult && (
              <div className="mt-8 pt-8 border-t border-gray-100">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl p-6">
                  <div className="flex items-start space-x-3">
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <Camera size={16} className="text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-blue-900 mb-3">Tips for Best Results</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-blue-800">
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>Good, even lighting</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>Card flat and straight</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>Avoid shadows and glare</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>Include entire card</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>Clean background</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                          <span>High resolution image</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}