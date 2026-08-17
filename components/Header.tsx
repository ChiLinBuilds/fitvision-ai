'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Image as ImageIcon, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const GALLERY_KEY = 'fitvision:gallery';

interface GalleryItem {
  id: string;
  url: string;
  createdAt: number;
}

export default function Header() {
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [items, setItems] = useState<GalleryItem[]>([]);

  useEffect(() => {
    if (!galleryOpen) return;
    try {
      const raw = localStorage.getItem(GALLERY_KEY);
      const parsed: GalleryItem[] = raw ? JSON.parse(raw) : [];
      setItems(Array.isArray(parsed) ? parsed : []);
    } catch {
      setItems([]);
    }
  }, [galleryOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-900/40">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight text-neutral-100">
                FitVision <span className="text-brand-400">AI</span>
              </span>
              <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-300">
                MVP v1.0
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-neutral-200 shadow-sm transition',
              'hover:border-brand-500 hover:bg-slate-800 hover:text-white',
            )}
          >
            <ImageIcon className="h-4 w-4" />
            View Saved Gallery
          </button>
        </div>
      </header>

      {galleryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setGalleryOpen(false)}
        >
          <div
            className="panel w-full max-w-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-brand-400" />
                <h2 className="text-base font-semibold">Saved Gallery</h2>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-neutral-300">
                  {items.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                className="rounded-md p-1.5 text-neutral-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close gallery"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
                  <ImageIcon className="h-8 w-8 text-slate-600" />
                  <p className="text-sm font-medium text-neutral-300">
                    No saved try-ons yet.
                  </p>
                  <p className="max-w-sm text-xs text-neutral-500">
                    Generate a try-on and click Download — your favorites will show up here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {items.map((item) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={item.id}
                      src={item.url}
                      alt="Saved try-on"
                      className="aspect-[3/4] w-full rounded-lg border border-slate-800 object-cover"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
