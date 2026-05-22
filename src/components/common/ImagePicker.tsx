import React, { useState, useRef } from 'react';
import { Smartphone, RefreshCw, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ImagePickerProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  apiKey?: string;
  placeholder?: string;
  aspectRatio?: 'square' | 'video' | 'any';
  className?: string;
  showUrlInput?: boolean;
}

export const ImagePicker = ({ 
  label, 
  value, 
  onChange, 
  apiKey = '', // No default key - must be provided via props or settings
  placeholder, 
  aspectRatio = 'any',
  className,
  showUrlInput = true
}: ImagePickerProps) => {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("File too large. Max 5MB allowed.");
      return;
    }

    setUploading(true);
    try {
      const cleanApiKey = (key: string): string => {
        if (!key) return '';
        let cleaned = key.trim();
        // If they pasted a URL containing key query parameter
        if (cleaned.includes('key=')) {
          const match = cleaned.match(/[?&]key=([a-fA-F0-9]+)/);
          if (match && match[1]) {
            return match[1];
          }
        }
        // If they pasted the api.imgbb.com login/signup URL by mistake
        if (cleaned.includes('api.imgbb.com') && !cleaned.includes('key=')) {
          return '';
        }
        // Strip any accidental quotes, square brackets, or whitespace
        cleaned = cleaned.replace(/['"\[\]`\s]/g, '');
        return cleaned;
      };

      const finalKey = cleanApiKey(apiKey);

      if (!finalKey) {
        throw new Error("ImgBB API Key is missing or invalid. Please check your key in Admin Panel -> Settings. Ensure you got it from https://api.imgbb.com/ and didn't copy a web address.");
      }

      const formData = new FormData();
      formData.append('image', file);
      
      const response = await fetch(`https://api.imgbb.com/1/upload?key=${finalKey}`, {
        method: 'POST',
        body: formData
      });
      
      const data = await response.json();
      if (data.success) {
        onChange(data.data.url);
      } else {
        console.error("ImgBB Error Details:", data);
        const errorMsg = data.error?.message || "Upload failed. Your API Key might be invalid or reaching limits.";
        throw new Error(`ImgBB: ${errorMsg}`);
      }
    } catch (error) {
      console.error("Upload error:", error);
      alert(error instanceof Error ? error.message : "Failed to upload image. Please check your internet or try later.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      {label && <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest block">{label}</label>}
      <div className="flex flex-col gap-3">
        <div className="flex gap-4">
          {showUrlInput && (
            <input 
              type="url" 
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder || "https://example.com/image.png"}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 text-sm"
            />
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className={cn(
              "shrink-0 aspect-square w-12 bg-zinc-800 hover:bg-zinc-700 text-white rounded-xl flex items-center justify-center transition-colors border border-zinc-700 active:scale-95 disabled:opacity-50",
              !showUrlInput && "w-full aspect-auto py-3"
            )}
            title="Upload from Gallery"
          >
            {uploading ? (
              <RefreshCw className="w-5 h-5 animate-spin" />
            ) : (
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5" />
                {!showUrlInput && <span className="text-xs font-bold uppercase tracking-widest">Choose from Gallery</span>}
              </div>
            )}
          </button>
          <input 
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {value && showUrlInput && (
          <div className={cn(
            "relative group overflow-hidden bg-black border border-zinc-800 rounded-2xl",
            aspectRatio === 'square' ? "w-24 h-24" : "w-full aspect-[21/9]"
          )}>
            <img 
              src={value} 
              alt="Preview" 
              className={cn(
                "w-full h-full object-contain",
                aspectRatio === 'video' && "object-cover"
              )} 
            />
            <button 
              type="button"
              onClick={() => onChange('')}
              className="absolute top-2 right-2 bg-black/60 hover:bg-red-600 p-1.5 rounded-full text-white opacity-0 group-hover:opacity-100 transition-all border border-white/10"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
