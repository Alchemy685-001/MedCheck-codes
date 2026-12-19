import {useRef, useState} from 'react';
import {UploadPanel} from './components/UploadPanel';
import {ResultCard} from './components/ResultCard';
import {preparePackageImage, type PreparedImage} from './utils/image';
import type {MedCheckApiResponse, MedCheckResult} from './types/medcheck';

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [image, setImage] = useState<PreparedImage | null>(null);
  const [result, setResult] = useState<MedCheckResult | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectFile = async (file: File) => {
    setError(null);
    setResult(null);
    setCheckedAt(null);
    try {
      const prepared = await preparePackageImage(file);
      setImage(prepared);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not open that image file. Please try another photo.',
      );
    }
  };

  const handleInspect = async () => {
    if (!image || isAnalyzing) return;
    setError(null);
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/medcheck', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          imageBase64: image.base64,
          mimeType: image.mimeType,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as MedCheckApiResponse;
      if (!response.ok || !data.result) {
        throw new Error(
          data.error ||
            'Could not complete the inspection. Please try again.',
        );
      }

      setResult(data.result);
      setCheckedAt(data.checkedAt ?? new Date().toISOString());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while checking the photo. Please try again.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClear = () => {
    setImage(null);
    setResult(null);
    setCheckedAt(null);
    setError(null);
  };

  const triggerUpload = () => {
    document.getElementById('checker')?.scrollIntoView({behavior: 'smooth'});
    fileInputRef.current?.click();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FB] text-slate-900">
      {/* Three-zone Top Bar Contract */}
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#checker"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MedCheck
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#checker"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Checker
            </a>
            <a
              href="#photo-tips"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Photo tips
            </a>
            <a
              href="#limits"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Limitations
            </a>
          </nav>

          <button
            type="button"
            onClick={triggerUpload}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Upload photo
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero & Inspection Workspace */}
        <section id="checker" className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-14 sm:pt-12 sm:pb-20">
          <div className="max-w-2xl mb-8 sm:mb-10">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-tight text-balance">
              Check a medicine package from one clear photo
            </h1>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Upload a photo of a box, bottle, or blister pack to review the
              product label, batch and expiry details, photo readability, and
              visible warning signs before speaking with a pharmacist.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24 no-print">
              <UploadPanel
                image={image}
                isAnalyzing={isAnalyzing}
                hasResult={result !== null}
                error={error}
                fileInputRef={fileInputRef}
                onSelectFile={handleSelectFile}
                onInspect={handleInspect}
                onClear={handleClear}
              />
            </div>

            <div className="lg:col-span-7">
              <ResultCard
                result={result}
                checkedAt={checkedAt}
                isAnalyzing={isAnalyzing}
                onReset={handleClear}
              />
            </div>
          </div>
        </section>

        {/* Photo Tips */}
        <section
          id="photo-tips"
          className="no-print border-t border-slate-200 bg-white"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 mb-8">
              How to take a readable package photo
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="pt-4 border-t border-slate-200">
                <p className="font-mono text-xs tabular-nums text-slate-400 mb-2">
                  01
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Even, bright light
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Stand near a window or overhead lamp and tilt slightly if
                  glossy foil or laminated cardboard reflects glare over text.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <p className="font-mono text-xs tabular-nums text-slate-400 mb-2">
                  02
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Keep stamps in frame
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Include the embossed or ink-printed expiry date, batch or lot
                  number, and any regulatory registration code when possible.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <p className="font-mono text-xs tabular-nums text-slate-400 mb-2">
                  03
                </p>
                <h3 className="text-sm font-semibold text-slate-900">
                  Hold steady and flat
                </h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Place the box or blister pack on a flat surface and shoot
                  straight down so small strength and ingredient text stays
                  sharp.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Limitations */}
        <section id="limits" className="no-print border-t border-slate-200 bg-[#F7F9FB]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 py-12">
            <div className="max-w-2xl">
              <h2 className="text-base font-semibold text-slate-900">
                What a photo check cannot verify
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Visual review can help spot unreadable labels, missing markings,
                or expired dates, but a photograph alone cannot test chemical
                ingredients, verify authenticity, or check whether a medicine is
                right for you. MedCheck is not medical advice. Always confirm
                with a pharmacist.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="no-print border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p className="font-medium text-slate-700">MedCheck</p>
          <p>
            MedCheck is not medical advice. Always confirm with a pharmacist.
          </p>
        </div>
      </footer>
    </div>
  );
}
