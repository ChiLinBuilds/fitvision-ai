'use client';

import { useCallback, useRef, useState } from 'react';
import {
  Upload,
  Check,
  Link as LinkIcon,
  Wand2,
  Loader2,
  Shirt,
  AlertCircle,
  Trash2,
  ImagePlus,
  Scissors,
  RefreshCw,
} from 'lucide-react';
import type { Garment, GarmentCategory, UserPhoto } from '@/types/try-on';
import { cn, fileToDataUrl, formatBytes, uid } from '@/lib/utils';
import {
  compositeOnColor,
  removeBackgroundInBrowser,
  standardizeToMannequinFrame,
} from '@/lib/imageProcessing';
import MannequinSilhouette from '@/components/MannequinSilhouette';

const BG_COLORS: { name: string; value: string }[] = [
  { name: 'Light gray', value: '#e5e7eb' },
  { name: 'White', value: '#ffffff' },
  { name: 'Warm beige', value: '#e7ddc9' },
  { name: 'Studio green', value: '#2f6b4f' },
  { name: 'Deep slate', value: '#0f172a' },
];

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB cap for data-URI safety.

const CATEGORIES: { value: GarmentCategory; label: string }[] = [
  { value: 'upper_body', label: 'Upper body (tops, jackets)' },
  { value: 'lower_body', label: 'Lower body (pants, skirts)' },
  { value: 'dresses', label: 'Dresses / full outfits' },
];

const SAMPLE_PHOTO =
  'https://images.unsplash.com/photo-1520975916090-3105956dac38?auto=format&fit=crop&w=800&q=80';

const SAMPLE_GARMENT =
  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=800&q=80';

type TabId = 'photos' | 'garment';

interface SidebarProps {
  userPhoto: UserPhoto | null;
  currentGarment: Garment | null;
  onPhotoChange: (photo: UserPhoto | null) => void;
  onGarmentChange: (garment: Garment | null) => void;
}

export default function Sidebar({
  userPhoto,
  currentGarment,
  onPhotoChange,
  onGarmentChange,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<TabId>('photos');

  return (
    <aside className="panel flex h-full flex-col overflow-hidden">
      <div className="border-b border-slate-800 p-1">
        <div className="grid grid-cols-2 gap-1">
          <TabButton
            active={activeTab === 'photos'}
            onClick={() => setActiveTab('photos')}
            step="1"
            label="Body Photo"
            done={!!userPhoto}
          />
          <TabButton
            active={activeTab === 'garment'}
            onClick={() => setActiveTab('garment')}
            step="2"
            label="Garment Selection"
            done={!!currentGarment}
          />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {activeTab === 'photos' ? (
          <BodyPhotoTab photo={userPhoto} onPhotoChange={onPhotoChange} />
        ) : (
          <GarmentTab garment={currentGarment} onGarmentChange={onGarmentChange} />
        )}
      </div>
    </aside>
  );
}

function TabButton({
  active,
  onClick,
  step,
  label,
  done,
}: {
  active: boolean;
  onClick: () => void;
  step: string;
  label: string;
  done: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition',
        active
          ? 'bg-brand-500/15 text-brand-200 shadow-inner shadow-brand-500/10'
          : 'text-neutral-400 hover:bg-slate-800/70 hover:text-neutral-200',
      )}
    >
      <span
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold',
          done
            ? 'bg-emerald-500 text-white'
            : active
              ? 'bg-brand-500 text-white'
              : 'bg-slate-800 text-neutral-400',
        )}
      >
        {done ? <Check className="h-3 w-3" /> : step}
      </span>
      {label}
    </button>
  );
}

/* ---------- Body Photo Tab ---------- */

function BodyPhotoTab({
  photo,
  onPhotoChange,
}: {
  photo: UserPhoto | null;
  onPhotoChange: (next: UserPhoto | null) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [bgColor, setBgColor] = useState<string>(BG_COLORS[0].value);
  const [isProcessing, setIsProcessing] = useState<
    'removing' | 'compositing' | 'framing' | null
  >(null);
  const [hasBackgroundRemoved, setHasBackgroundRemoved] = useState(false);
  const [mannequinFrame, setMannequinFrame] = useState(true);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const setPhotoUrl = useCallback(
    (url: string | null) => {
      onPhotoChange(url ? { id: uid('photo'), url } : null);
    },
    [onPhotoChange],
  );

  const acceptImage = useCallback(
    (url: string) => {
      setOriginalUrl(url);
      setHasBackgroundRemoved(false);
      setPhotoUrl(url);
    },
    [setPhotoUrl],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      if (!file.type.startsWith('image/')) {
        setError('Please choose an image file.');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`Image too large (${formatBytes(file.size)}). Max 5 MB.`);
        return;
      }
      try {
        const url = await fileToDataUrl(file);
        acceptImage(url);
      } catch {
        setError('Could not read that image, please try another.');
      }
    },
    [acceptImage],
  );

  const runRemoval = useCallback(
    async (opts?: { colorOverride?: string; frameOverride?: boolean }) => {
      if (!originalUrl) return;
      const color = opts?.colorOverride ?? bgColor;
      const shouldFrame = opts?.frameOverride ?? mannequinFrame;
      setError(null);
      try {
        setIsProcessing('removing');
        const transparent = await removeBackgroundInBrowser(originalUrl);
        if (shouldFrame) {
          setIsProcessing('framing');
          const framed = await standardizeToMannequinFrame(transparent, {
            color,
            aspectRatio: 3 / 4,
            paddingRatio: 0.06,
          });
          setPhotoUrl(framed);
        } else {
          setIsProcessing('compositing');
          const composited = await compositeOnColor(transparent, color);
          setPhotoUrl(composited);
        }
        setHasBackgroundRemoved(true);
      } catch (err) {
        setError(
          err instanceof Error
            ? `Background removal failed: ${err.message}`
            : 'Background removal failed.',
        );
      } finally {
        setIsProcessing(null);
      }
    },
    [originalUrl, bgColor, mannequinFrame, setPhotoUrl],
  );

  const restoreOriginal = () => {
    if (!originalUrl) return;
    setPhotoUrl(originalUrl);
    setHasBackgroundRemoved(false);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold text-neutral-100">Upload your photo</h2>
        <p className="mt-1 text-xs text-neutral-400">
          A single full-body photo works best — face the camera with your arms relaxed.
          JPG or PNG, up to 5 MB.
        </p>
      </div>

      <div
        className={cn(
          'rounded-xl border bg-slate-900/60 p-3 transition',
          photo ? 'border-emerald-500/40' : 'border-slate-800',
          isDragging && 'border-brand-400 bg-brand-500/10',
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
      >
        {photo ? (
          <div className="flex gap-3">
            <div
              className="relative h-32 w-24 shrink-0 overflow-hidden rounded-lg border border-emerald-500/40"
              style={{ backgroundColor: hasBackgroundRemoved ? bgColor : '#0b1120' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo.url}
                alt="Body preview"
                className="h-full w-full object-cover"
              />
              <span className="absolute right-1 top-1 rounded-full bg-emerald-500 p-0.5 shadow">
                <Check className="h-3 w-3 text-white" />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-100">
                    Full body photo
                  </span>
                  <span
                    className={cn(
                      'text-[10px] font-semibold uppercase tracking-wider',
                      hasBackgroundRemoved ? 'text-brand-300' : 'text-emerald-400',
                    )}
                  >
                    {hasBackgroundRemoved ? 'BG removed' : 'Ready'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl(null);
                    setOriginalUrl(null);
                    setHasBackgroundRemoved(false);
                  }}
                  className="text-neutral-500 hover:text-red-400"
                  aria-label="Remove photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px]">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="text-brand-300 hover:text-brand-200"
                >
                  Replace
                </button>
                <span className="text-slate-700">|</span>
                <button
                  type="button"
                  onClick={() => acceptImage(SAMPLE_PHOTO)}
                  className="text-neutral-400 hover:text-neutral-200"
                >
                  Use sample
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="group flex w-full flex-col items-center gap-3 rounded-lg border border-dashed border-slate-700 bg-slate-950 px-4 py-5 text-center transition hover:border-brand-500 hover:bg-slate-900"
          >
            <div className="flex h-24 w-20 items-center justify-center rounded-md bg-slate-900/50">
              <MannequinSilhouette className="h-full w-full text-brand-400/60 group-hover:text-brand-300" />
            </div>
            <div>
              <div className="text-sm font-semibold text-neutral-100">
                Click to upload or drag & drop
              </div>
              <div className="mt-0.5 text-xs text-neutral-500">
                Best results: T-pose (arms out), facing camera, plain background.
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-neutral-300">
                <Upload className="h-3 w-3" /> JPG / PNG · 5 MB
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  acceptImage(SAMPLE_PHOTO);
                }}
                className="text-neutral-400 hover:text-neutral-200"
              >
                Or use sample
              </button>
            </div>
          </button>
        )}

        {error && (
          <p className="mt-2 flex items-center gap-1 text-[11px] text-red-400">
            <AlertCircle className="h-3 w-3" /> {error}
          </p>
        )}
      </div>

      {photo && (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div>
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                Background
              </div>
              {hasBackgroundRemoved && (
                <button
                  type="button"
                  onClick={restoreOriginal}
                  className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-neutral-200"
                >
                  <RefreshCw className="h-3 w-3" /> Restore original
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BG_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    setBgColor(c.value);
                    if (hasBackgroundRemoved)
                      void runRemoval({ colorOverride: c.value });
                  }}
                  className={cn(
                    'h-7 w-7 rounded-full border-2 transition',
                    bgColor === c.value
                      ? 'border-brand-400 ring-2 ring-brand-500/40'
                      : 'border-slate-700 hover:border-slate-500',
                  )}
                  style={{ backgroundColor: c.value }}
                  title={c.name}
                  aria-label={`Set background to ${c.name}`}
                />
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950 p-2.5">
            <input
              type="checkbox"
              checked={mannequinFrame}
              onChange={(e) => {
                const next = e.target.checked;
                setMannequinFrame(next);
                if (hasBackgroundRemoved) void runRemoval({ frameOverride: next });
              }}
              className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-brand-500 focus:ring-brand-500"
            />
            <span className="min-w-0 flex-1 text-xs">
              <span className="block font-semibold text-neutral-100">
                Standardize as mannequin
              </span>
              <span className="mt-0.5 block text-neutral-500">
                Auto-crop tightly around you and center in a 3:4 mannequin frame.
              </span>
            </span>
          </label>

          <button
            type="button"
            onClick={() => runRemoval()}
            disabled={!!isProcessing}
            className={cn(
              'flex w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition',
              'border-brand-500/40 bg-brand-500/10 text-brand-200 hover:bg-brand-500/20',
              isProcessing && 'opacity-70',
            )}
          >
            {isProcessing === 'removing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Removing background (first run downloads model...)
              </>
            ) : isProcessing === 'compositing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Applying background color...
              </>
            ) : isProcessing === 'framing' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Framing as mannequin...
              </>
            ) : (
              <>
                <Scissors className="h-4 w-4" />
                {hasBackgroundRemoved
                  ? 'Re-process'
                  : mannequinFrame
                    ? 'Remove BG + mannequin frame'
                    : 'Remove background & apply color'}
              </>
            )}
          </button>
          <p className="text-[11px] text-neutral-500">
            Runs entirely in your browser. Pose transformation (arms out to sides)
            isn&rsquo;t free &mdash; add a Replicate token for full T-pose generation.
          </p>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/* ---------- Garment Tab ---------- */

function GarmentTab({
  garment,
  onGarmentChange,
}: {
  garment: Garment | null;
  onGarmentChange: (garment: Garment | null) => void;
}) {
  const [category, setCategory] = useState<GarmentCategory>(
    garment?.category ?? 'upper_body',
  );
  const [name, setName] = useState<string>(garment?.name ?? '');
  const [urlInput, setUrlInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);
  const [isRemovingBg, setIsRemovingBg] = useState(false);
  const [bgRemovedNote, setBgRemovedNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const applyGarment = useCallback(
    (url: string, rawUrl?: string, displayName?: string) => {
      const next: Garment = {
        id: garment?.id ?? uid('garm'),
        name: displayName || name || 'Untitled garment',
        category,
        url,
        rawUrl: rawUrl ?? garment?.rawUrl ?? url,
        position: garment?.position ?? { x: 50, y: 42, scale: 1, rotation: 0 },
      };
      onGarmentChange(next);
    },
    [garment, name, category, onGarmentChange],
  );

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setError(null);
      setBgRemovedNote(null);
      if (!file.type.startsWith('image/')) {
        setError('Please choose an image file.');
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`Image too large (${formatBytes(file.size)}). Max 5 MB.`);
        return;
      }
      try {
        const url = await fileToDataUrl(file);
        const displayName = file.name.replace(/\.[a-z0-9]+$/i, '');
        applyGarment(url, url, displayName);
        if (!name) setName(displayName);
      } catch {
        setError('Could not read that image.');
      }
    },
    [applyGarment, name],
  );

  const handleUrl = useCallback(async () => {
    setError(null);
    setBgRemovedNote(null);
    const trimmed = urlInput.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Please paste a full http(s) URL.');
      return;
    }
    setIsLoadingUrl(true);
    try {
      const res = await fetch('/api/resolve-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as {
        success: boolean;
        imageUrl?: string;
        error?: string;
      };
      if (!data.success || !data.imageUrl) {
        throw new Error(data.error || 'Could not resolve URL to an image.');
      }
      applyGarment(data.imageUrl, data.imageUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load URL.');
    } finally {
      setIsLoadingUrl(false);
    }
  }, [urlInput, applyGarment]);

  const handleRemoveBg = useCallback(async () => {
    if (!garment) return;
    setError(null);
    setBgRemovedNote(null);
    setIsRemovingBg(true);
    try {
      const source = garment.rawUrl ?? garment.url;
      const transparent = await removeBackgroundInBrowser(source);
      applyGarment(transparent, source);
      setBgRemovedNote('Background removed — runs entirely in your browser.');
    } catch (err) {
      setError(
        err instanceof Error
          ? `Background removal failed: ${err.message}`
          : 'Background removal failed.',
      );
    } finally {
      setIsRemovingBg(false);
    }
  }, [garment, applyGarment]);

  // Keep the garment's category in sync with the dropdown.
  const handleCategoryChange = (value: GarmentCategory) => {
    setCategory(value);
    if (garment) {
      onGarmentChange({ ...garment, category: value });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-neutral-100">Choose a garment</h2>
        <p className="mt-1 text-xs text-neutral-400">
          Upload a clothing image or paste a direct product image URL.
        </p>
      </div>

      <div className="space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Option A · Upload
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-4 py-4 text-left transition hover:border-brand-500 hover:bg-slate-900"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-brand-300">
            <ImagePlus className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-neutral-100">Upload image</div>
            <div className="text-xs text-neutral-400">JPG or PNG, up to 5 MB</div>
          </div>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
          Option B · Paste URL
        </div>
        <div className="flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/60 px-3">
            <LinkIcon className="h-4 w-4 text-neutral-500" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleUrl();
              }}
              placeholder="Product page URL or direct image URL"
              className="w-full bg-transparent py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleUrl}
            disabled={isLoadingUrl}
            className={cn(
              'flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-neutral-100 hover:border-brand-500 hover:bg-slate-800',
              isLoadingUrl && 'opacity-70',
            )}
          >
            {isLoadingUrl ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading
              </>
            ) : (
              'Load'
            )}
          </button>
        </div>
        <p className="text-[11px] text-neutral-500">
          Paste a product page (Uniqlo, Amazon, ASOS...) — we&rsquo;ll auto-extract the
          image. Or paste a direct .jpg/.png URL.
        </p>
        <button
          type="button"
          onClick={() =>
            applyGarment(SAMPLE_GARMENT, SAMPLE_GARMENT, 'Sample white tee')
          }
          className="text-xs text-neutral-400 hover:text-neutral-200"
        >
          Or use a sample garment
        </button>
      </div>

      <div className="space-y-3 border-t border-slate-800 pt-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value as GarmentCategory)}
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-neutral-100 focus:border-brand-500 focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Name (optional)
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (garment) onGarmentChange({ ...garment, name: e.target.value });
            }}
            placeholder="e.g. Vintage denim jacket"
            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:border-brand-500 focus:outline-none"
          />
        </div>
      </div>

      {garment && (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={garment.url}
              alt={garment.name}
              className="h-16 w-16 rounded-lg border border-slate-800 bg-slate-950 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-neutral-100">
                <Shirt className="h-4 w-4 text-brand-400" />
                <span className="truncate">{garment.name}</span>
              </div>
              <div className="text-xs text-neutral-400">
                {CATEGORIES.find((c) => c.value === garment.category)?.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onGarmentChange(null)}
              className="text-neutral-500 hover:text-red-400"
              aria-label="Remove garment"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleRemoveBg}
            disabled={isRemovingBg}
            className={cn(
              'flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
              'border border-brand-500/40 bg-brand-500/10 text-brand-200 hover:bg-brand-500/20',
              isRemovingBg && 'opacity-70',
            )}
          >
            {isRemovingBg ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Removing background...
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                Auto-remove background
              </>
            )}
          </button>
          {bgRemovedNote && (
            <p className="text-[11px] text-neutral-400">{bgRemovedNote}</p>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
