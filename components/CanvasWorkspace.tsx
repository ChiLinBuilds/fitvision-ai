'use client';

import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Lock,
  Unlock,
  Sparkles,
  Loader2,
  RotateCcw,
  Move,
  ImageOff,
  Info,
  Shirt,
} from 'lucide-react';
import { cn, clamp } from '@/lib/utils';
import type { Garment, GarmentPosition, UserPhoto } from '@/types/try-on';

interface CanvasWorkspaceProps {
  userPhoto: UserPhoto | null;
  currentGarment: Garment | null;
  onGarmentChange: (garment: Garment) => void;
  isProcessing: boolean;
  onGenerate: () => void;
}

type DragMode = 'move' | 'scale' | 'rotate' | null;

interface DragState {
  mode: DragMode;
  startX: number;
  startY: number;
  startPos: GarmentPosition;
  containerRect: DOMRect;
}

export default function CanvasWorkspace({
  userPhoto,
  currentGarment,
  onGarmentChange,
  isProcessing,
  onGenerate,
}: CanvasWorkspaceProps) {
  const [locked, setLocked] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const canGenerate = !!userPhoto && !!currentGarment && !isProcessing;

  const updatePosition = useCallback(
    (next: Partial<GarmentPosition>) => {
      if (!currentGarment) return;
      onGarmentChange({
        ...currentGarment,
        position: { ...currentGarment.position, ...next },
      });
    },
    [currentGarment, onGarmentChange],
  );

  const handlePointerDown = useCallback(
    (mode: Exclude<DragMode, null>) =>
      (e: ReactPointerEvent<HTMLDivElement>) => {
        if (locked || !currentGarment || !containerRef.current) return;
        e.preventDefault();
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        dragRef.current = {
          mode,
          startX: e.clientX,
          startY: e.clientY,
          startPos: { ...currentGarment.position },
          containerRect: containerRef.current.getBoundingClientRect(),
        };
      },
    [locked, currentGarment],
  );

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || !currentGarment) return;
      const { mode, startX, startY, startPos, containerRect } = drag;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (mode === 'move') {
        const nextX = clamp(
          startPos.x + (dx / containerRect.width) * 100,
          0,
          100,
        );
        const nextY = clamp(
          startPos.y + (dy / containerRect.height) * 100,
          0,
          100,
        );
        updatePosition({ x: nextX, y: nextY });
      } else if (mode === 'scale') {
        const centerX = containerRect.left + (startPos.x / 100) * containerRect.width;
        const centerY = containerRect.top + (startPos.y / 100) * containerRect.height;
        const startDist = Math.hypot(startX - centerX, startY - centerY) || 1;
        const currDist = Math.hypot(e.clientX - centerX, e.clientY - centerY);
        const nextScale = clamp((currDist / startDist) * startPos.scale, 0.25, 3);
        updatePosition({ scale: nextScale });
      } else if (mode === 'rotate') {
        const centerX = containerRect.left + (startPos.x / 100) * containerRect.width;
        const centerY = containerRect.top + (startPos.y / 100) * containerRect.height;
        const startAngle = Math.atan2(startY - centerY, startX - centerX);
        const currAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX);
        const deltaDeg = ((currAngle - startAngle) * 180) / Math.PI;
        updatePosition({ rotation: startPos.rotation + deltaDeg });
      }
    },
    [currentGarment, updatePosition],
  );

  const handlePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (dragRef.current) {
        try {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        } catch {
          // no-op
        }
      }
      dragRef.current = null;
    },
    [],
  );

  const resetTransform = () => {
    updatePosition({ x: 50, y: 42, scale: 1, rotation: 0 });
  };

  return (
    <div className="panel relative flex h-full min-h-[520px] flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
            <Shirt className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-neutral-100">Try-on canvas</div>
            <div className="text-[11px] text-neutral-500">
              {userPhoto
                ? currentGarment
                  ? 'Drag the garment to position it, then generate.'
                  : 'Add a garment in the sidebar to preview it here.'
                : 'Upload a photo to get started.'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {currentGarment && (
            <>
              <button
                type="button"
                onClick={resetTransform}
                disabled={locked}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-neutral-300 hover:border-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                title="Reset position"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => setLocked((v) => !v)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition',
                  locked
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                    : 'border-slate-800 bg-slate-900 text-neutral-300 hover:border-slate-700 hover:text-white',
                )}
                title={locked ? 'Unlock garment position' : 'Lock garment position'}
              >
                {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                {locked ? 'Locked' : 'Lock Position'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Canvas area */}
      <div
        ref={containerRef}
        className={cn(
          'relative flex-1 select-none overflow-hidden bg-slate-950',
          !userPhoto && 'grid-dots',
        )}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {userPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={userPhoto.url}
            alt="Your body photo"
            className="absolute inset-0 h-full w-full object-contain"
            draggable={false}
          />
        ) : (
          <EmptyCanvas />
        )}

        {userPhoto && currentGarment && (
          <GarmentOverlay
            garment={currentGarment}
            locked={locked}
            onMoveStart={handlePointerDown('move')}
            onScaleStart={handlePointerDown('scale')}
            onRotateStart={handlePointerDown('rotate')}
          />
        )}

        {isProcessing && <ProcessingOverlay />}

        {/* Floating CTA */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-4 sm:justify-end sm:p-5">
          <button
            type="button"
            onClick={onGenerate}
            disabled={!canGenerate}
            className={cn(
              'pointer-events-auto inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold shadow-xl transition',
              canGenerate
                ? 'bg-gradient-to-r from-brand-500 to-brand-700 text-white hover:from-brand-400 hover:to-brand-600'
                : 'cursor-not-allowed bg-slate-800 text-neutral-500',
            )}
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate AI Virtual Try-On
              </>
            )}
          </button>
        </div>

        {/* Bottom-left hint */}
        {userPhoto && currentGarment && !locked && (
          <div className="pointer-events-none absolute bottom-4 left-4 hidden items-center gap-2 rounded-full bg-slate-900/80 px-3 py-1.5 text-[11px] text-neutral-300 backdrop-blur sm:flex">
            <Move className="h-3.5 w-3.5 text-brand-300" />
            Drag to move · corner to scale · top handle to rotate
          </div>
        )}
      </div>
    </div>
  );
}

function EmptyCanvas() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-slate-800 bg-slate-900">
        <ImageOff className="h-6 w-6 text-slate-600" />
      </div>
      <div>
        <p className="text-sm font-semibold text-neutral-200">No photo yet</p>
        <p className="mt-1 max-w-xs text-xs text-neutral-500">
          Upload a full-body photo in the Body Photo tab, or click &ldquo;Use sample&rdquo; to try a stock image.
        </p>
      </div>
    </div>
  );
}

function GarmentOverlay({
  garment,
  locked,
  onMoveStart,
  onScaleStart,
  onRotateStart,
}: {
  garment: Garment;
  locked: boolean;
  onMoveStart: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onScaleStart: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onRotateStart: (e: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const { x, y, scale, rotation } = garment.position;

  return (
    <div
      className="absolute z-10"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale})`,
        // Baseline garment width = 40% of container width.
        width: '40%',
        touchAction: 'none',
      }}
    >
      <div
        onPointerDown={onMoveStart}
        className={cn(
          'group relative rounded-md',
          locked ? 'cursor-default' : 'cursor-move',
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={garment.url}
          alt={garment.name}
          draggable={false}
          className={cn(
            'w-full select-none rounded-md',
            !locked &&
              'ring-1 ring-brand-500/40 ring-offset-2 ring-offset-transparent group-hover:ring-brand-400',
          )}
        />

        {!locked && (
          <>
            {/* Rotate handle (top) */}
            <div
              onPointerDown={onRotateStart}
              className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-8 cursor-grab active:cursor-grabbing"
              title="Rotate"
            >
              <div className="flex h-6 w-6 items-center justify-center rounded-full border border-brand-400 bg-slate-900 text-brand-300 shadow-lg hover:bg-brand-500 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" />
              </div>
              <div className="mx-auto h-8 w-px bg-brand-400/60" />
            </div>

            {/* Scale handle (bottom-right corner) */}
            <div
              onPointerDown={onScaleStart}
              className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize rounded-sm border-2 border-brand-400 bg-slate-900 shadow"
              title="Scale"
            />
          </>
        )}
      </div>
    </div>
  );
}

function ProcessingOverlay() {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-slate-950/70 backdrop-blur-sm">
      <div className="relative">
        <div className="animate-pulse-glow flex h-20 w-20 items-center justify-center rounded-full bg-brand-500/20">
          <Sparkles className="h-10 w-10 text-brand-300" />
        </div>
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-neutral-100">
          Rendering your virtual try-on
        </p>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-neutral-400">
          <Info className="h-3 w-3" />
          This usually takes 20–40 seconds on Replicate.
        </p>
      </div>
    </div>
  );
}
