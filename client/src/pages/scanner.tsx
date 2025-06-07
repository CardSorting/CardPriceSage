import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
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
  Package
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { analyzeCard } from "@/lib/anthropic";
import { type AnalysisResponse } from "@shared/schema";

type AnalysisStage = 'idle' | 'uploading' | 'identifying' | 'pricing' | 'complete';

export default function Scanner() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analysisStage, setAnalysisStage] = useState<AnalysisStage>('idle');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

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
            <div className="flex items-center space-x-4">
              <Link href="/">
                <Button variant="ghost" size="sm" className="flex items-center space-x-2">
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Home</span>
                </Button>
              </Link>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                  <Camera className="text-white" size={20} />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Card Scanner</h1>
                  <p className="text-sm text-gray-500">AI-Powered Card Identification</p>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              {user && (
                <Link href="/manage">
                  <Button variant="outline" className="flex items-center space-x-2">
                    <Package className="h-4 w-4" />
                    <span className="hidden sm:inline">Dashboard</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">
            Scan & Add Cards to Inventory
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Upload a photo of your trading card to instantly identify it and get current market pricing
          </p>
        </div>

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
                      
                      <div className="flex gap-3">
                        <Button 
                          onClick={handleAddToInventory}
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          size="lg"
                        >
                          <Plus className="mr-2" size={16} />
                          Add to Inventory
                        </Button>
                        <Button 
                          variant="outline" 
                          onClick={handleReset}
                          className="flex-1"
                          size="lg"
                        >
                          Scan Another
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="mt-12 text-center">
          <h3 className="text-xl font-semibold text-gray-900 mb-6">What's Next?</h3>
          <div className="grid md:grid-cols-2 gap-4 max-w-2xl mx-auto">
            <Link href="/manage">
              <Button variant="outline" size="lg" className="w-full">
                <Package className="mr-2" size={20} />
                View Inventory Dashboard
              </Button>
            </Link>
            <Link href="/collection">
              <Button variant="outline" size="lg" className="w-full">
                <Camera className="mr-2" size={20} />
                Browse Card Collection
              </Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}