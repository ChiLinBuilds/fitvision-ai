'use client';

import { useCallback, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import CanvasWorkspace from '@/components/CanvasWorkspace';
import ResultPreview from '@/components/ResultPreview';
import type { Garment, TryOnResponse, UserPhoto } from '@/types/try-on';

export default function AnalyticsPage() {
  const [userPhoto, setUserPhoto] = useState<UserPhoto | null>(null);
  const [currentGarment, setCurrentGarment] = useState<Garment | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatedResultUrl, setGeneratedResultUrl] = useState<string | null>(null);
  const [resultMocked, setResultMocked] = useState<boolean>(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const handlePhotoChange = useCallback((next: UserPhoto | null) => {
    setUserPhoto(next);
    setGeneratedResultUrl(null);
  }, []);

  const handleGarmentChange = useCallback((next: Garment | null) => {
    setCurrentGarment(next);
    setGeneratedResultUrl(null);
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!userPhoto || !currentGarment) return;
    setGlobalError(null);
    setIsProcessing(true);
    try {
      const res = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          humanImageUrl: userPhoto.url,
          garmentImageUrl: currentGarment.url,
          garmentCategory: currentGarment.category,
        }),
      });
      const data = (await res.json()) as TryOnResponse;
      if (!data.success || !data.outputImageUrl) {
        throw new Error(data.error || 'Try-on generation failed');
      }
      setGeneratedResultUrl(data.outputImageUrl);
      setResultMocked(!!data.mocked);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Try-on generation failed');
    } finally {
      setIsProcessing(false);
    }
  }, [userPhoto, currentGarment]);

  const handleReset = useCallback(() => {
    setGeneratedResultUrl(null);
    setResultMocked(false);
    setCurrentGarment(null);
  }, []);

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 sm:py-6">
      {globalError && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          <span>{globalError}</span>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="text-xs font-semibold uppercase tracking-wider text-red-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:h-[calc(100vh-8rem)] lg:grid-cols-5">
        <div className="lg:col-span-2 lg:h-full">
          <Sidebar
            userPhoto={userPhoto}
            currentGarment={currentGarment}
            onPhotoChange={handlePhotoChange}
            onGarmentChange={handleGarmentChange}
          />
        </div>

        <div className="lg:col-span-3 lg:h-full">
          {generatedResultUrl && userPhoto && currentGarment ? (
            <ResultPreview
              humanPhoto={userPhoto}
              garment={currentGarment}
              resultUrl={generatedResultUrl}
              mocked={resultMocked}
              onReset={handleReset}
            />
          ) : (
            <CanvasWorkspace
              userPhoto={userPhoto}
              currentGarment={currentGarment}
              onGarmentChange={setCurrentGarment}
              isProcessing={isProcessing}
              onGenerate={handleGenerate}
            />
          )}
        </div>
      </div>
    </div>
  );
}
