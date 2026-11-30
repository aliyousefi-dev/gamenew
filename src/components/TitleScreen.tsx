import React, { useEffect, useRef } from 'react';
import { NIGHTFARERS } from '../game/constants';
import { getPlayerSprite } from '../game/pixelSprites';
import { NightfarerId } from '../game/types';

interface TitleScreenProps {
  selectedClass: NightfarerId;
  onSelectClass: (id: NightfarerId) => void;
  onStart: () => void;
}

function PixelSpritePreview({ classId }: { classId: NightfarerId }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sprite = getPlayerSprite(classId, false);
    ctx.drawImage(sprite, 4, 2, 40, 44);
  }, [classId]);

  return (
    <canvas
      ref={canvasRef}
      width={48}
      height={48}
      className="pixelated w-12 h-12 shrink-0"
      aria-hidden="true"
    />
  );
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedClass,
  onSelectClass,
  onStart,
}) => {
  const classList: NightfarerId[] = ['wylder', 'guardian', 'recluse'];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-[#090b10] overflow-hidden">
      {/* Generated 16:9 Pixel-Art Key Art Backdrop */}
      <img
        src="/src/assets/images/nightreign_title_bg_1796039722675.jpg"
        alt="Nightfarer overlooking Limveld under the eclipsed Erdtree"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center pixelated pointer-events-none"
      />

      {/* Left-third negative space scrim for guaranteed WCAG AA contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,10,15,0.94) 0%, rgba(8,10,15,0.82) 38%, rgba(8,10,15,0.28) 72%, rgba(8,10,15,0.18) 100%)',
        }}
      />

      {/* Main Content Anchored in Left Negative Space */}
      <div className="relative z-10 flex flex-col justify-center flex-1 px-8 md:px-16 max-w-2xl">
        {/* Custom Inline SVG Elden Ring Nightreign Crest & Title Lockup */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-3">
            <svg
              viewBox="0 0 48 48"
              className="w-10 h-10 shrink-0"
              aria-hidden="true"
            >
              <circle cx="24" cy="24" r="19" fill="none" stroke="#d4af37" strokeWidth="2.2" />
              <circle cx="24" cy="24" r="12" fill="none" stroke="#818cf8" strokeWidth="1.6" />
              <circle cx="24" cy="19" r="9" fill="none" stroke="#d4af37" strokeWidth="1.5" />
              <line x1="24" y1="3" x2="24" y2="45" stroke="#fde047" strokeWidth="1.8" />
              <path d="M12 31 Q24 37 36 31" fill="none" stroke="#d4af37" strokeWidth="1.8" />
            </svg>
            <span className="font-display text-xs tracking-[0.28em] text-[#c7b384] uppercase">
              Elden Ring
            </span>
          </div>

          <h1 className="font-display text-4xl md:text-6xl font-extrabold tracking-[0.1em] text-[#f3ead3] hud-text-shadow leading-none">
            NIGHTREIGN
          </h1>
          <div className="souls-divider w-64 mt-3 mb-2" />
          <p className="text-sm text-[#b9b2a1] max-w-md leading-relaxed">
            Gather at the Roundtable Hold, attune your Relics and test arms on the Sparring Grounds, then embark into Limveld to fell the Nightlord.
          </p>
        </div>

        {/* 3 Nightfarer Class Selection Buttons */}
        <div className="space-y-2.5 mb-7" role="radiogroup" aria-label="Choose Nightfarer Class">
          {classList.map((id) => {
            const cfg = NIGHTFARERS[id];
            const active = selectedClass === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectClass(id)}
                className={`w-full text-left flex items-center gap-4 px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-[#facc15] ${
                  active
                    ? 'bg-[#171c26]/95 border border-[#d4af37] shadow-[0_0_24px_rgba(212,175,55,0.16)]'
                    : 'bg-[#0e1118]/85 border border-[#3a352a]/70 hover:border-[#8c7a5b]'
                }`}
              >
                <PixelSpritePreview classId={id} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-base font-bold tracking-wider text-[#f3ead3]">
                      {cfg.name}
                    </span>
                    <span className="text-xs text-[#c7b384] whitespace-nowrap">
                      {cfg.epithet}
                    </span>
                  </div>
                  <div className="text-xs text-[#9ca3af] mt-0.5 truncate">
                    {cfg.roleSummary}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Primary Start CTA */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="font-display px-8 py-3.5 text-sm font-bold tracking-[0.18em] uppercase bg-[#d4af37] text-[#090b10] hover:bg-[#eab308] active:translate-y-px transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            Enter Roundtable Hold
          </button>
          <span className="text-xs text-[#9ca3af] font-mono-num">
            Press Enter or Space
          </span>
        </div>
      </div>

      {/* Bottom Safe-Margin Flat Single-Line Control Hint */}
      <footer className="relative z-10 px-8 md:px-16 pb-5 pt-2">
        <p className="text-xs text-[#a1a1aa] hud-text-shadow whitespace-nowrap overflow-hidden text-ellipsis">
          WASD Move · Alt Walk/Run · Shift/Space Roll · LMB Left Attack · RMB Right Attack · 1 Flask · E Skill · R Ult · F Interact/Level · Esc Close · Tab Map · P Gear
        </p>
      </footer>
    </div>
  );
};
