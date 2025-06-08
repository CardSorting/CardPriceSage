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
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="relative">
            {/* Navigation buttons */}
            <div className="absolute left-0 top-0 flex space-x-2">
              <Link to="/">
                <Button variant="outline" size="sm" className="flex items-center">
                  <Home className="mr-1" size={16} />
                  Marketplace
                </Button>
              </Link>
              <Link to="/manage">
                <Button variant="outline" size="sm" className="flex items-center">
                  <Store className="mr-1" size={16} />
                  Seller Dashboard
                </Button>
              </Link>
            </div>
            
            {/* Centered content */}
            <div className="text-center">
              <div className="flex items-center justify-center space-x-3 mb-2">
                <div className="w-12 h-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                  <Camera className="text-white" size={24} />
                </div>
                <h1 className="text-2xl font-bold text-gray-900">Card Scanner</h1>
              </div>
              <p className="text-gray-600">Upload your card for AI identification and authentic Leading Marketplace pricing</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">


        {/* Scanner Interface */}
        <Card className="max-w-4xl mx-auto bg-white shadow-xl border-0">
          <CardContent className="p-8">
            <div className="grid lg:grid-cols-2 gap-8">
              {/* Upload Section */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Upload Card Image</h3>
                  <FileUpload
                    onFileSelect={handleFileSelect}
                    onFileRemove={handleFileRemove}
                    selectedFile={selectedFile}
                    isUploading={analysisMutation.isPending}
                    uploadProgress={analysisStage === 'uploading' ? 25 : analysisStage === 'identifying' ? 50 : analysisStage === 'pricing' ? 75 : 100}
                  />
                </div>

                {selectedFile && !analysisMutation.isPending && analysisStage !== 'complete' && (
                  <Button
                    onClick={handleAnalyze}
                    className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 py-4 text-lg"
                    disabled={analysisMutation.isPending}
                  >
                    <Camera className="mr-2" size={20} />
                    Analyze Card
                  </Button>
                )}

                {/* Tips */}
                <div className="bg-blue-50 rounded-lg p-4">
                  <h4 className="font-semibold text-blue-900 mb-2">📸 Tips for Best Results</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Ensure good, even lighting</li>
                    <li>• Keep the card flat and straight</li>
                    <li>• Avoid shadows, glare, and reflections</li>
                    <li>• Include the entire card in the frame</li>
                    <li>• Use a clean, contrasting background</li>
                  </ul>
                </div>
              </div>

              {/* Results Section */}
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Analysis Results</h3>
                  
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
                          className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                          size="lg"
                          disabled={addToCollectionMutation.isPending}
                        >
                          <Plus className="mr-2" size={20} />
                          {addToCollectionMutation.isPending ? 'Adding...' : 'Add to Collection'}
                        </Button>
                        
                        <Button 
                          variant="outline" 
                          onClick={handleReset}
                          className="w-full"
                          size="lg"
                        >
                          Scan Another Card
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>


      </main>
    </div>
  );
}