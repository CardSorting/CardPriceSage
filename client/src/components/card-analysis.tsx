import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreditCard, CheckCircle, Clock, Eye } from "lucide-react";
import { type CardIdentification } from "@shared/schema";

interface CardAnalysisProps {
  card?: CardIdentification;
  isAnalyzing: boolean;
  analysisStage: 'idle' | 'uploading' | 'identifying' | 'pricing' | 'complete';
  className?: string;
}

export function CardAnalysis({ card, isAnalyzing, analysisStage, className }: CardAnalysisProps) {
  const getStageStatus = (stage: string) => {
    const stages = ['uploading', 'identifying', 'pricing', 'complete'];
    const currentIndex = stages.indexOf(analysisStage);
    const stageIndex = stages.indexOf(stage);
    
    if (stageIndex < currentIndex || analysisStage === 'complete') {
      return 'complete';
    } else if (stageIndex === currentIndex) {
      return 'processing';
    } else {
      return 'pending';
    }
  };

  if (isAnalyzing || analysisStage !== 'idle') {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Eye className="text-blue-600 mr-2" size={20} />
            AI Analysis Status
          </h3>
          
          <div className="space-y-4">
            <AnalysisStep
              title="Image Upload"
              status={getStageStatus('uploading')}
              icon={<CheckCircle size={16} />}
            />
            
            <AnalysisStep
              title="AI Card Identification"
              status={getStageStatus('identifying')}
              icon={<Eye size={16} />}
            />
            
            <AnalysisStep
              title="Price Lookup"
              status={getStageStatus('pricing')}
              icon={<CreditCard size={16} />}
            />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!card) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="text-center space-y-4">
            <div className="w-20 h-20 mx-auto bg-blue-50 rounded-full shadow-sm flex items-center justify-center">
              <CreditCard className="text-blue-600" size={32} />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-gray-900">Ready to Identify Your Card</h3>
              <p className="text-gray-600 mt-2">Upload an image to get started with AI-powered card identification and real-time price analysis.</p>
            </div>
            <div className="flex justify-center space-x-6 text-sm text-gray-500 pt-4">
              <div className="flex items-center space-x-2">
                <Eye className="text-blue-600" size={16} />
                <span>AI Vision</span>
              </div>
              <div className="flex items-center space-x-2">
                <CreditCard className="text-blue-600" size={16} />
                <span>Price Search</span>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="text-blue-600" size={16} />
                <span>Real-time Data</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center">
            <CreditCard className="text-blue-600 mr-2" size={20} />
            Card Identification
          </h3>
          <Badge variant="secondary" className="bg-green-100 text-green-700">
            <CheckCircle size={12} className="mr-1" />
            Identified
          </Badge>
        </div>

        <div className="space-y-4">
          <div>
            <h4 className="font-bold text-xl text-gray-900">{card.name}</h4>
            <p className="text-gray-600 font-medium">{card.set}</p>
            <div className="flex items-center space-x-2 mt-2">
              {card.rarity && (
                <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                  {card.rarity}
                </Badge>
              )}
              {card.number && (
                <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                  #{card.number}
                </Badge>
              )}
            </div>
          </div>

          <div className="border-t pt-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              {card.year && (
                <div>
                  <span className="text-gray-500">Year:</span>
                  <span className="ml-2 font-medium">{card.year}</span>
                </div>
              )}
              {card.condition && (
                <div>
                  <span className="text-gray-500">Condition:</span>
                  <span className="ml-2 font-medium">{card.condition}</span>
                </div>
              )}
              {card.game && (
                <div>
                  <span className="text-gray-500">Game:</span>
                  <span className="ml-2 font-medium">{card.game}</span>
                </div>
              )}
              {card.language && (
                <div>
                  <span className="text-gray-500">Language:</span>
                  <span className="ml-2 font-medium">{card.language}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface AnalysisStepProps {
  title: string;
  status: 'complete' | 'processing' | 'pending';
  icon: React.ReactNode;
}

function AnalysisStep({ title, status, icon }: AnalysisStepProps) {
  const getStatusColor = () => {
    switch (status) {
      case 'complete':
        return 'bg-green-500';
      case 'processing':
        return 'bg-blue-500';
      case 'pending':
        return 'bg-gray-300';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'complete':
        return 'Complete';
      case 'processing':
        return 'Processing...';
      case 'pending':
        return 'Pending';
    }
  };

  const getTextColor = () => {
    switch (status) {
      case 'complete':
        return 'text-green-700';
      case 'processing':
        return 'text-blue-700';
      case 'pending':
        return 'text-gray-500';
    }
  };

  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center space-x-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${getStatusColor()} ${status === 'processing' ? 'animate-pulse' : ''}`}>
          {icon}
        </div>
        <span className="text-gray-900 font-medium">{title}</span>
      </div>
      <div className={`font-medium ${getTextColor()}`}>{getStatusText()}</div>
    </div>
  );
}
