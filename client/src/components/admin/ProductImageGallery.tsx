import React, { useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { 
  Upload, 
  X, 
  Star, 
  Edit3, 
  Move, 
  Eye, 
  Download,
  RotateCw,
  Crop,
  Maximize2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  AlertCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';

interface ProductImage {
  id: string;
  url: string;
  alt: string;
  isPrimary: boolean;
  position: number;
  file?: File;
  size?: number;
  dimensions?: { width: number; height: number };
  uploadProgress?: number;
}

interface ProductImageGalleryProps {
  productId?: number;
  images: ProductImage[];
  onImagesChange: (images: ProductImage[]) => void;
  maxImages?: number;
  maxFileSize?: number; // in MB
  acceptedFormats?: string[];
}

export function ProductImageGallery({
  productId,
  images,
  onImagesChange,
  maxImages = 10,
  maxFileSize = 10,
  acceptedFormats = ['image/jpeg', 'image/png', 'image/webp']
}: ProductImageGalleryProps) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [draggedOver, setDraggedOver] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [editingAlt, setEditingAlt] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const validateFile = (file: File): string | null => {
    if (!acceptedFormats.includes(file.type)) {
      return `Invalid file type. Accepted formats: ${acceptedFormats.map(f => f.split('/')[1].toUpperCase()).join(', ')}`;
    }
    if (file.size > maxFileSize * 1024 * 1024) {
      return `File size too large. Maximum size: ${maxFileSize}MB`;
    }
    if (images.length >= maxImages) {
      return `Maximum ${maxImages} images allowed`;
    }
    return null;
  };

  const processFile = async (file: File): Promise<ProductImage> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      const img = new window.Image();
      
      reader.onload = (e) => {
        const result = e.target?.result as string;
        img.onload = () => {
          const newImage: ProductImage = {
            id: crypto.randomUUID(),
            url: result,
            alt: file.name.replace(/\.[^/.]+$/, ''), // Remove file extension
            isPrimary: images.length === 0, // First image is primary
            position: images.length,
            file,
            size: file.size,
            dimensions: { width: img.width, height: img.height }
          };
          resolve(newImage);
        };
        img.onerror = () => reject(new Error('Invalid image file'));
        img.src = result;
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  const uploadImageToServer = async (file: File): Promise<string> => {
    if (!productId) {
      throw new Error("Product ID is required for server upload");
    }

    const formData = new FormData();
    formData.append('image', file);

    const response = await fetch(`/api/admin/products/${productId}/images`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Failed to upload image to server');
    }

    const result = await response.json();
    return result.imageUrl;
  };

  const handleFileSelect = async (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    const validFiles: File[] = [];
    
    for (const file of fileArray) {
      const error = validateFile(file);
      if (error) {
        toast({
          title: "Upload Error",
          description: error,
          variant: "destructive",
        });
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    setIsUploading(true);
    
    try {
      const newImages: ProductImage[] = [];
      
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];
        
        // Create temporary image for immediate display
        const tempImage = await processFile(file);
        tempImage.uploadProgress = 0;
        
        // Add to images array immediately for UI feedback
        const currentImages = [...images, ...newImages, tempImage];
        onImagesChange(currentImages);
        
        try {
          // Update progress
          tempImage.uploadProgress = 50;
          onImagesChange([...images, ...newImages, tempImage]);
          
          // Upload to server if productId exists
          if (productId) {
            const serverImageUrl = await uploadImageToServer(file);
            tempImage.url = serverImageUrl;
          }
          
          // Complete upload
          tempImage.uploadProgress = 100;
          delete tempImage.uploadProgress;
          
          newImages.push(tempImage);
        } catch (uploadError) {
          toast({
            title: "Upload Error",
            description: `Failed to upload ${file.name}`,
            variant: "destructive",
          });
          // Remove failed upload from display
          const filteredImages = currentImages.filter(img => img.id !== tempImage.id);
          onImagesChange(filteredImages);
        }
      }
      
      // Final update with all successfully uploaded images
      onImagesChange([...images, ...newImages]);
      
      // Invalidate product query to refetch latest data
      if (productId && newImages.length > 0) {
        queryClient.invalidateQueries({ queryKey: [`/api/admin/products/${productId}`] });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      }
      
      if (newImages.length > 0) {
        toast({
          title: "Images Added",
          description: `Successfully added ${newImages.length} image(s)`,
        });
      }
    } catch (error) {
      toast({
        title: "Upload Error",
        description: "Failed to process images",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  }, [images]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const removeImage = async (imageId: string) => {
    const imageToRemove = images.find(img => img.id === imageId);
    if (!imageToRemove) return;

    try {
      // Always delete from server if we have a productId, regardless of URL format
      if (productId) {
        const response = await fetch(`/api/admin/products/${productId}/images`, {
          method: 'DELETE',
        });
        
        if (!response.ok) {
          throw new Error('Failed to delete image from server');
        }
      }

      const updatedImages = images.filter(img => img.id !== imageId);
      // If removed image was primary, make first image primary
      if (updatedImages.length > 0 && !updatedImages.some(img => img.isPrimary)) {
        updatedImages[0].isPrimary = true;
      }
      // Reorder positions
      updatedImages.forEach((img, index) => {
        img.position = index;
      });
      onImagesChange(updatedImages);

      // Invalidate product query to refetch latest data
      if (productId) {
        queryClient.invalidateQueries({ queryKey: [`/api/admin/products/${productId}`] });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      }

      toast({
        title: "Image Removed",
        description: "Image has been successfully removed",
      });
    } catch (error) {
      console.error('Error removing image:', error);
      toast({
        title: "Error",
        description: "Failed to remove image",
        variant: "destructive",
      });
    }
  };

  const setPrimaryImage = (imageId: string) => {
    const updatedImages = images.map(img => ({
      ...img,
      isPrimary: img.id === imageId
    }));
    onImagesChange(updatedImages);
  };

  const updateImageAlt = (imageId: string, alt: string) => {
    const updatedImages = images.map(img => 
      img.id === imageId ? { ...img, alt } : img
    );
    onImagesChange(updatedImages);
    setEditingAlt(null);
  };

  const reorderImages = (fromIndex: number, toIndex: number) => {
    const updatedImages = [...images];
    const [movedImage] = updatedImages.splice(fromIndex, 1);
    updatedImages.splice(toIndex, 0, movedImage);
    
    // Update positions
    updatedImages.forEach((img, index) => {
      img.position = index;
    });
    
    onImagesChange(updatedImages);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnter = (index: number) => {
    setDraggedOver(index);
  };

  const handleDragEnd = () => {
    if (draggedIndex !== null && draggedOver !== null && draggedIndex !== draggedOver) {
      reorderImages(draggedIndex, draggedOver);
    }
    setDraggedIndex(null);
    setDraggedOver(null);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getImageDimensions = (img: ProductImage): string => {
    if (img.dimensions) {
      return `${img.dimensions.width} × ${img.dimensions.height}`;
    }
    return 'Unknown';
  };

  const formatImageUrl = (url: string): string => {
    // Check if it's already a proper URL (starts with http, https, or data:)
    if (url.startsWith('http') || url.startsWith('https') || url.startsWith('data:')) {
      return url;
    }
    
    // Check if it's a base64 string and format it properly
    if (url.startsWith('/9j/') || url.startsWith('iVBORw0KGgo') || url.startsWith('UklGR')) {
      // Common base64 image prefixes for JPEG, PNG, WebP
      let mimeType = 'image/jpeg'; // Default to JPEG
      
      if (url.startsWith('iVBORw0KGgo')) {
        mimeType = 'image/png';
      } else if (url.startsWith('UklGR')) {
        mimeType = 'image/webp';
      }
      
      return `data:${mimeType};base64,${url}`;
    }
    
    // If it's a relative path, return as is
    return url;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center">
            <ImageIcon className="h-5 w-5 mr-2" />
            Product Images
          </div>
          <Badge variant="outline">
            {images.length}/{maxImages}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Upload Area */}
        <div
          ref={dropZoneRef}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          className={cn(
            "border-2 border-dashed rounded-lg p-6 text-center transition-colors",
            "hover:border-blue-400 hover:bg-blue-50/50",
            isUploading && "opacity-50 pointer-events-none"
          )}
        >
          <div className="space-y-4">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto">
              <Upload className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <h4 className="font-medium text-gray-900">Add Product Images</h4>
              <p className="text-sm text-gray-500">
                Drag and drop images here, or click to browse
              </p>
            </div>
            <div className="flex items-center justify-center space-x-4">
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || images.length >= maxImages}
              >
                <Upload className="h-4 w-4 mr-2" />
                Choose Files
              </Button>
              <div className="text-xs text-gray-400">
                {acceptedFormats.map(f => f.split('/')[1].toUpperCase()).join(', ')} up to {maxFileSize}MB
              </div>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptedFormats.join(',')}
            multiple
            onChange={(e) => handleFileSelect(e.target.files)}
            className="hidden"
          />
        </div>

        {/* Image Gallery */}
        {images.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-gray-900">Image Gallery</h4>
              <div className="text-xs text-gray-500">
                Drag to reorder • Click star to set as primary
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {images
                .sort((a, b) => a.position - b.position)
                .map((image, index) => (
                <div
                  key={image.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragEnter={() => handleDragEnter(index)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    "relative group border rounded-lg overflow-hidden transition-all",
                    draggedIndex === index && "opacity-50",
                    draggedOver === index && "border-blue-400 bg-blue-50",
                    image.isPrimary && "ring-2 ring-blue-500"
                  )}
                >
                  {/* Image */}
                  <div className="aspect-square bg-gray-100 relative">
                    <img
                      src={formatImageUrl(image.url)}
                      alt={image.alt}
                      className="w-full h-full object-cover"
                    />
                    
                    {/* Primary Badge */}
                    {image.isPrimary && (
                      <Badge className="absolute top-2 left-2 bg-blue-600">
                        Primary
                      </Badge>
                    )}
                    
                    {/* Overlay Controls */}
                    <div className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPreviewImage(formatImageUrl(image.url))}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPrimaryImage(image.id)}
                          disabled={image.isPrimary}
                        >
                          <Star className={cn("h-4 w-4", image.isPrimary && "fill-current")} />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => removeImage(image.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    
                    {/* Upload Progress */}
                    {image.uploadProgress !== undefined && image.uploadProgress < 100 && (
                      <div className="absolute bottom-0 left-0 right-0 bg-blue-600 h-1">
                        <div 
                          className="bg-blue-400 h-full transition-all duration-300"
                          style={{ width: `${image.uploadProgress}%` }}
                        />
                      </div>
                    )}
                  </div>
                  
                  {/* Image Details */}
                  <div className="p-3 bg-white space-y-2">
                    {/* Alt Text */}
                    <div>
                      {editingAlt === image.id ? (
                        <div className="flex space-x-2">
                          <Input
                            defaultValue={image.alt}
                            placeholder="Alt text"
                            className="text-sm"
                            onBlur={(e) => updateImageAlt(image.id, e.target.value)}
                            onKeyPress={(e) => {
                              if (e.key === 'Enter') {
                                updateImageAlt(image.id, (e.target as HTMLInputElement).value);
                              }
                            }}
                            autoFocus
                          />
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium truncate">
                            {image.alt || 'No alt text'}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingAlt(image.id)}
                          >
                            <Edit3 className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                    
                    {/* Image Meta */}
                    <div className="text-xs text-gray-500 space-y-1">
                      <div className="flex justify-between">
                        <span>Dimensions:</span>
                        <span>{getImageDimensions(image)}</span>
                      </div>
                      {image.size && (
                        <div className="flex justify-between">
                          <span>Size:</span>
                          <span>{formatFileSize(image.size)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>Position:</span>
                        <span>#{image.position + 1}</span>
                      </div>
                    </div>
                    
                    {/* Quick Actions */}
                    <div className="flex space-x-1 pt-2">
                      <Button size="sm" variant="outline" className="flex-1 text-xs">
                        <Move className="h-3 w-3 mr-1" />
                        Move
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1 text-xs">
                        <Copy className="h-3 w-3 mr-1" />
                        Copy URL
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Image Guidelines */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start space-x-2">
            <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
            <div className="space-y-2">
              <h5 className="font-medium text-blue-900">Image Guidelines</h5>
              <ul className="text-sm text-blue-800 space-y-1">
                <li>• Use high-quality images (minimum 800×800px recommended)</li>
                <li>• The first image will be used as the main product image</li>
                <li>• Add descriptive alt text for better SEO</li>
                <li>• Drag images to reorder them</li>
                <li>• Supported formats: JPEG, PNG, WebP</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Image Preview Modal */}
        {previewImage && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
            onClick={() => setPreviewImage(null)}
          >
            <div className="max-w-4xl max-h-full p-4">
              <img 
                src={previewImage} 
                alt="Preview" 
                className="max-w-full max-h-full object-contain"
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}