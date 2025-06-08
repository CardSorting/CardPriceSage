import React, { useState, useRef, DragEvent, ChangeEvent, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, X, AlertCircle, Camera, ImageIcon, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onFileRemove: () => void;
  selectedFile: File | null;
  isUploading: boolean;
  uploadProgress: number;
  className?: string;
}

export function FileUpload({ 
  onFileSelect, 
  onFileRemove, 
  selectedFile, 
  isUploading,
  uploadProgress,
  className 
}: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    setError(null);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      validateAndSelectFile(files[0]);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndSelectFile(files[0]);
    }
  };

  const validateAndSelectFile = (file: File) => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please upload a valid image file (JPEG, PNG, WebP, GIF)');
      return;
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    onFileSelect(file);
  };

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleRemove = () => {
    setError(null);
    onFileRemove();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      setIsCapturing(true);
      
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'environment',
          width: { ideal: 1080 },
          height: { ideal: 1920 },
          aspectRatio: { ideal: 0.75 } // 3:4 aspect ratio for portrait
        }
      });
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play();
      }
    } catch (err) {
      setError('Camera access denied. Please allow camera permissions or use file upload instead.');
      setIsCapturing(false);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCapturing(false);
  }, [stream]);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    
    if (!context) return;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `card-photo-${Date.now()}.jpg`, {
          type: 'image/jpeg'
        });
        validateAndSelectFile(file);
        stopCamera();
      }
    }, 'image/jpeg', 0.9);
  }, []);

  if (selectedFile && !isUploading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <Upload className="text-blue-600 mr-2" size={20} />
              Image Preview
            </h3>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRemove}
              className="text-gray-500 hover:text-gray-700"
            >
              <X size={16} className="mr-1" />
              Remove
            </Button>
          </div>
          
          <div className="text-center">
            <img
              src={URL.createObjectURL(selectedFile)}
              alt="Uploaded trading card"
              className="w-full max-w-sm mx-auto rounded-xl shadow-md"
            />
            <div className="mt-4 text-sm text-gray-600">
              <p className="font-medium">{selectedFile.name}</p>
              <p>{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardContent className="p-6">
        {isUploading ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span>Uploading and analyzing...</span>
              <span>{uploadProgress}%</span>
            </div>
            <Progress value={uploadProgress} className="w-full" />
          </div>
        ) : (
          <Tabs defaultValue="upload" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="upload" className="flex items-center space-x-2">
                <ImageIcon size={16} />
                <span>Upload Photo</span>
              </TabsTrigger>
              <TabsTrigger value="camera" className="flex items-center space-x-2">
                <Camera size={16} />
                <span>Take Photo</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="space-y-4">
              <div
                onClick={handleClick}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200",
                  dragOver
                    ? "border-blue-400 bg-blue-50"
                    : "border-gray-300 bg-gray-50 hover:border-blue-400 hover:bg-blue-50"
                )}
              >
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto">
                    <Upload className="text-blue-600" size={32} />
                  </div>
                  <div>
                    <p className="text-lg font-medium text-gray-900">Drop your card image here</p>
                    <p className="text-gray-500">or click to browse your device</p>
                  </div>
                  <p className="text-sm text-gray-400">Supports JPEG, PNG, WebP up to 10MB</p>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="camera" className="space-y-4">
              {!isCapturing ? (
                <div className="border-2 border-dashed border-gray-300 rounded-2xl p-8 text-center">
                  <div className="space-y-4">
                    <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto">
                      <Camera className="text-green-600" size={32} />
                    </div>
                    <div>
                      <p className="text-lg font-medium text-gray-900">Use Your Camera</p>
                      <p className="text-gray-500">Take a photo directly with your device camera</p>
                    </div>
                    <Button 
                      onClick={startCamera}
                      className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-xl px-6"
                    >
                      <Camera className="mr-2" size={16} />
                      Start Camera
                    </Button>
                    <p className="text-sm text-gray-400">Point camera at your trading card</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative bg-black rounded-2xl overflow-hidden mx-auto max-w-xs">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full aspect-[3/4] object-cover"
                    />
                    <div className="absolute inset-0 border-2 border-white/30 rounded-2xl pointer-events-none">
                      <div className="absolute inset-4 border border-white/50 rounded-xl"></div>
                      {/* Card frame overlay */}
                      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-4/5 aspect-[63/88] border-2 border-yellow-400 rounded-lg bg-yellow-400/10"></div>
                    </div>
                    {/* Instructions overlay */}
                    <div className="absolute top-4 left-4 right-4">
                      <div className="bg-black/50 backdrop-blur-sm rounded-lg px-3 py-2">
                        <p className="text-white text-xs text-center">Position card within yellow frame</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-center space-x-3">
                    <Button 
                      onClick={capturePhoto}
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 rounded-xl px-6"
                    >
                      <Zap className="mr-2" size={16} />
                      Capture Photo
                    </Button>
                    <Button 
                      onClick={stopCamera}
                      variant="outline"
                      className="rounded-xl"
                    >
                      <X className="mr-2" size={16} />
                      Cancel
                    </Button>
                  </div>
                  
                  <p className="text-center text-sm text-gray-500">
                    Position your card within the frame and tap capture
                  </p>
                </div>
              )}
            </TabsContent>

            {error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center text-red-700">
                <AlertCircle size={16} className="mr-2 flex-shrink-0" />
                <span className="text-sm">{error}</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            
            <canvas ref={canvasRef} className="hidden" />
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}
