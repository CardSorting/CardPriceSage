import { Button } from "@/components/ui/button";
import { ArrowLeft, Save, Eye } from "lucide-react";

interface ProductEditHeaderProps {
  productName: string;
  ownerEmail: string;
  productId: string;
  onSave: () => void;
  onBack: () => void;
  isSaving: boolean;
}

export function ProductEditHeader({ 
  productName, 
  ownerEmail, 
  productId, 
  onSave, 
  onBack, 
  isSaving 
}: ProductEditHeaderProps) {
  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <div>
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                Edit Product
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {productName} • {ownerEmail || 'Unknown User'}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/product/${productId}`, '_blank')}
            >
              <Eye className="h-4 w-4 mr-2" />
              Preview
            </Button>
            <Button
              onClick={onSave}
              disabled={isSaving}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? "Saving..." : "Save"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}