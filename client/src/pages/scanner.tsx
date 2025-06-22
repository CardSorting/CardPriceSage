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
  Home,
  Zap,
  CheckCircle,
  RotateCcw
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
      <header className="bg-white/95 backdrop-blur-sm border-b border-gray-100 md:sticky md:top-0 md:z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top navigation bar */}
          <div className="flex items-center justify-between py-4">
            <Link 
              to="/" 
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-all duration-200 hover:scale-105 active:scale-95"
            >
              <div className="w-8 h-8 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center transition-colors">
                <ArrowLeft size={16} />
              </div>
              <span className="text-sm font-medium">Back</span>
            </Link>
            
            {/* Navigation pills */}
            <div className="flex items-center bg-gray-50 rounded-full p-1">
              <Link to="/">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 px-4 rounded-full text-gray-600 hover:text-gray-900 hover:bg-white hover:shadow-sm transition-all duration-200"
                >
                  <Home size={14} className="mr-1.5" />
                  <span className="text-xs font-medium">Browse</span>
                </Button>
              </Link>
              <Link to="/manage">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-8 px-4 rounded-full text-gray-600 hover:text-gray-900 hover:bg-white hover:shadow-sm transition-all duration-200"
                >
                  <Store size={14} className="mr-1.5" />
                  <span className="text-xs font-medium">Sell</span>
                </Button>
              </Link>
            </div>
          </div>
          
          {/* Main header content */}
          <div className="pb-6 pt-2">
            <div className="text-center">
              <div className="flex items-center justify-center space-x-4 mb-4">
                <div className="relative">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-500 via-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
                    <Camera className="text-white" size={26} />
                  </div>
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                    <Zap className="text-white" size={12} />
                  </div>
                </div>
                <div className="text-left">
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">Card Scanner</h1>
                  <p className="text-gray-500 text-sm mt-1">AI-powered identification</p>
                </div>
              </div>
              
              {/* Status indicator */}
              <div className="inline-flex items-center space-x-2 bg-green-50 border border-green-200 rounded-full px-4 py-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-green-700 text-sm font-medium">Ready to scan</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Scanner Interface */}
        <div className="bg-white rounded-3xl shadow-lg border border-gray-100 overflow-hidden">
          {/* Progress steps indicator */}
          <div className="px-6 pt-6 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-center space-x-2 mb-6">
              <div className={`flex items-center space-x-2 ${selectedFile ? 'text-green-600' : 'text-gray-400'}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${selectedFile ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'}`}>
                  {selectedFile ? <CheckCircle size={16} /> : '1'}
                </div>
                <span className="text-xs font-medium hidden sm:inline">Upload</span>
              </div>
              <div className={`w-8 h-0.5 ${selectedFile ? 'bg-green-200' : 'bg-gray-200'}`}></div>
              <div className={`flex items-center space-x-2 ${analysisResult ? 'text-green-600' : analysisMutation.isPending ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${analysisResult ? 'bg-green-100 text-green-600' : analysisMutation.isPending ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                  {analysisResult ? <CheckCircle size={16} /> : analysisMutation.isPending ? <Zap size={16} /> : '2'}
                </div>
                <span className="text-xs font-medium hidden sm:inline">Analyze</span>
              </div>
              <div className={`w-8 h-0.5 ${analysisResult ? 'bg-green-200' : 'bg-gray-200'}`}></div>
              <div className={`flex items-center space-x-2 ${analysisResult ? 'text-blue-600' : 'text-gray-400'}`}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${analysisResult ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
                  3
                </div>
                <span className="text-xs font-medium hidden sm:inline">Collect</span>
              </div>
            </div>
          </div>

          {/* Mobile-first single column layout */}
          <div className="px-6 pb-6 sm:px-8 sm:pb-8">
            {/* Upload Section - Always shown first on mobile */}
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  {!selectedFile ? 'Upload Your Card' : 
                   analysisMutation.isPending ? 'Analyzing Card...' : 
                   analysisResult ? 'Analysis Complete!' : 'Ready to Analyze'}
                </h2>
                <p className="text-gray-500 text-sm">
                  {!selectedFile ? 'Take a photo or select from your device' :
                   analysisMutation.isPending ? 'AI is identifying your card and finding pricing data' :
                   analysisResult ? 'Review the results and add to your collection' : 'Start the AI analysis process'}
                </p>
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
                  <Zap className="mr-2" size={20} />
                  Start AI Analysis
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
                    
                    <div className="space-y-3">
                      <Button 
                        onClick={handleAddToCollection}
                        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-2xl py-4 font-medium shadow-lg transition-all duration-200 active:scale-98"
                        disabled={addToCollectionMutation.isPending}
                      >
                        <Plus className="mr-2" size={18} />
                        {addToCollectionMutation.isPending ? 'Adding to Collection...' : 'Add to My Collection'}
                      </Button>
                      
                      <div className="grid grid-cols-2 gap-3">
                        <Button 
                          variant="outline" 
                          onClick={handleReset}
                          className="rounded-2xl py-3 font-medium border-gray-200 hover:bg-gray-50 transition-all duration-200 active:scale-98"
                        >
                          <RotateCcw className="mr-1.5" size={16} />
                          Scan Again
                        </Button>
                        
                        <Link to="/collection">
                          <Button 
                            variant="outline"
                            className="w-full rounded-2xl py-3 font-medium border-blue-200 text-blue-600 hover:bg-blue-50 hover:border-blue-300 transition-all duration-200 active:scale-98"
                          >
                            <Package className="mr-1.5" size={16} />
                            View Collection
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Enhanced Tips Section - Only shown when no analysis in progress */}
            {!analysisMutation.isPending && !analysisResult && (
              <div className="mt-8 pt-8 border-t border-gray-100">
                <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-2xl p-6 border border-blue-100">
                  <div className="text-center mb-4">
                    <div className="inline-flex items-center justify-center w-10 h-10 bg-blue-100 rounded-2xl mb-3">
                      <Camera size={20} className="text-blue-600" />
                    </div>
                    <h3 className="font-semibold text-blue-900 text-lg">Photography Tips</h3>
                    <p className="text-blue-700 text-sm mt-1">Follow these guidelines for optimal scan results</p>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">1</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-blue-900 text-sm">Lighting</h4>
                          <p className="text-blue-700 text-xs">Even, natural light works best</p>
                        </div>
                      </div>
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">2</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-blue-900 text-sm">Positioning</h4>
                          <p className="text-blue-700 text-xs">Keep card flat and straight</p>
                        </div>
                      </div>
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">3</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-blue-900 text-sm">Background</h4>
                          <p className="text-blue-700 text-xs">Use clean, contrasting surface</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">4</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-purple-900 text-sm">Framing</h4>
                          <p className="text-purple-700 text-xs">Include entire card in frame</p>
                        </div>
                      </div>
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">5</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-purple-900 text-sm">Quality</h4>
                          <p className="text-purple-700 text-xs">Avoid shadows and glare</p>
                        </div>
                      </div>
                      <div className="flex items-start space-x-3 p-3 bg-white/60 rounded-xl">
                        <div className="w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <span className="text-white text-xs font-bold">6</span>
                        </div>
                        <div>
                          <h4 className="font-medium text-purple-900 text-sm">Resolution</h4>
                          <p className="text-purple-700 text-xs">High resolution for accuracy</p>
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