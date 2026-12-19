import {useRef, useState} from 'react';
import {
  Camera,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {formatBytes, type PreparedImage} from '../utils/image';

interface UploadPanelProps {
  image: PreparedImage | null;
  isAnalyzing: boolean;
  hasResult: boolean;
  error: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectFile: (file: File) => void;
  onInspect: () => void;
  onClear: () => void;
}

export function UploadPanel({
  image,
  isAnalyzing,
  hasResult,
  error,
  fileInputRef,
  onSelectFile,
  onInspect,
  onClear,
}: UploadPanelProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isAnalyzing) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onSelectFile(file);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Upload a medicine package photo"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Take a photo of a medicine package"
        />

        <div className="flex items-baseline justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Package photo
          </h2>
          {image && (
            <button
              type="button"
              onClick={onClear}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Remove
            </button>
          )}
        </div>

        {!image ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`group flex flex-col items-center justify-center text-center rounded-lg border border-dashed px-6 py-12 sm:py-14 transition-colors cursor-pointer ${
              isDragging
                ? 'border-teal-600 bg-teal-50/60'
                : 'border-slate-300 bg-slate-50/70 hover:border-teal-600/70 hover:bg-slate-50'
            }`}
          >
            <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-700 mb-4">
              <Upload className="w-5 h-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-slate-900 mb-1">
              Drop a photo here, or choose from your device
            </p>
            <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
              JPG, PNG, WebP, or HEIC. Capture the box front, label, or expiry
              stamp in bright light.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Choose photo
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cameraInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                Take photo
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-lg bg-slate-100 border border-slate-200 aspect-[4/3] flex items-center justify-center">
              <img
                src={image.dataUrl}
                alt={`Preview of uploaded medicine package: ${image.fileName}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-medium text-slate-700 truncate max-w-[200px]">
                {image.fileName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatBytes(image.sizeBytes)}
              </span>
              {image.width && image.height && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {image.width} × {image.height}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={onInspect}
                disabled={isAnalyzing}
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-teal-700/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-wait"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    Checking photo…
                  </>
                ) : hasResult ? (
                  'Check again'
                ) : (
                  'Check package'
                )}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Replace photo
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-800"
          >
            <ShieldAlert
              className="w-4 h-4 text-rose-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-snug">{error}</p>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl bg-slate-100/80 border border-slate-200 px-4 py-3.5 text-sm text-slate-700">
        <ShieldAlert
          className="w-4 h-4 text-slate-600 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <p className="leading-snug">
          <span className="font-semibold text-slate-900">Notice:</span> MedCheck
          is not medical advice. Always confirm with a pharmacist.
        </p>
      </div>
    </div>
  );
}
