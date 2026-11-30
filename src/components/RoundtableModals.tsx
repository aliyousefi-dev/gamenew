import React, { useEffect, useRef, useState } from 'react';
import {
  MAX_EQUIPPED_RELICS,
  NIGHTFARERS,
  NIGHTLORD_EXPEDITIONS,
  RARITY_COLORS,
  RELIC_BOONS,
  WEAPONS,
} from '../game/constants';
import { getPlayerSprite } from '../game/pixelSprites';
import { HudSnapshot, NightfarerId, NightlordId, RelicCategory } from '../game/types';
import { WeaponIcon } from './WeaponIcon';

function PixelClassSprite({ classId, size = 56 }: { classId: NightfarerId; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sprite = getPlayerSprite(classId, false);
    ctx.drawImage(sprite, 4, 2, size - 8, size - 4);
  }, [classId, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="pixelated shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

/* ============================================================================
 * 1. EXPEDITION TABLE MODAL (Select Nightlord & Embark to Limveld)
 * ========================================================================== */
interface ExpeditionTableModalProps {
  hud: HudSnapshot;
  onSelectNightlord: (id: NightlordId) => void;
  onEmbark: () => void;
  onClose: () => void;
}

export const ExpeditionTableModal: React.FC<ExpeditionTableModalProps> = ({
  hud,
  onSelectNightlord,
  onEmbark,
  onClose,
}) => {
  const selectedExp =
    NIGHTLORD_EXPEDITIONS.find((e) => e.id === hud.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[0];
  const cfg = NIGHTFARERS[hud.classId];
  const equippedRelics = hud.equippedRelicIds
    .map((id) => RELIC_BOONS.find((b) => b.id === id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b));

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Expedition Table"
    >
      <div className="souls-panel max-w-4xl w-full p-5 md:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-5 border-b border-[#6e5d3b]/45">
          <div>
            <div className="text-[11px] font-display tracking-[0.22em] text-[#c7b384] uppercase">
              Roundtable Hold · War Council
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3ead3]">
              Expedition Table · Select Nightlord
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-[#6e5d3b] hover:border-[#d4af37] font-display text-xs tracking-wider uppercase text-[#e7e2d5] cursor-pointer"
          >
            Close [Esc]
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-5 items-start">
          {/* Left: Target Nightlords */}
          <div className="space-y-2.5">
            {NIGHTLORD_EXPEDITIONS.map((exp) => {
              const active = exp.id === hud.selectedNightlordId;
              return (
                <button
                  key={exp.id}
                  type="button"
                  data-testid={`expedition-target-${exp.id}`}
                  onClick={() => onSelectNightlord(exp.id)}
                  className={`w-full text-left p-3.5 border-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#171c28] border-[#d4af37] shadow-[0_0_20px_rgba(212,175,55,0.16)]'
                      : 'bg-[#0e121b] border-[#2d3545] hover:border-[#8c7a5b]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rotate-45 inline-block shrink-0"
                        style={{ backgroundColor: exp.accentColor }}
                      />
                      <span className="font-display text-[11px] tracking-[0.16em] uppercase text-[#c7b384]">
                        {exp.codename}
                      </span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[#9ca3af]">
                      {exp.threatLabel}
                    </span>
                  </div>
                  <div className="font-display text-base font-bold text-[#f3ead3]">
                    {exp.bossName}
                  </div>
                  <div className="text-xs text-[#9ca3af] mt-0.5 flex items-center justify-between gap-2">
                    <span className="truncate">{exp.subtitle}</span>
                    <span className="font-mono-num text-[11px] text-[#7dd3fc] shrink-0">
                      Weak: {exp.weakness}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Expedition Briefing & Readiness */}
          <div className="bg-[#0e121b] border border-[#4b4333] p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div>
                <div
                  className="text-[11px] font-display tracking-[0.18em] uppercase mb-1"
                  style={{ color: selectedExp.accentColor }}
                >
                  Target Contract · {selectedExp.codename}
                </div>
                <h3 className="font-display text-xl font-bold text-[#f3ead3]">
                  {selectedExp.bossName}
                </h3>
                <p className="text-xs text-[#cbd5e1] mt-1.5 leading-relaxed">
                  {selectedExp.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#090c12] border border-[#242a38] p-3 text-xs">
                <div>
                  <span className="text-[#9ca3af] block text-[10px] uppercase">Nightlord HP</span>
                  <span className="font-mono-num font-bold text-[#fca5a5] text-sm">
                    {selectedExp.hp}
                  </span>
                </div>
                <div>
                  <span className="text-[#9ca3af] block text-[10px] uppercase">Weaknesses</span>
                  <span className="font-mono-num font-bold text-[#fde047] text-sm">
                    {selectedExp.weakness}
                  </span>
                </div>
              </div>

              {/* Current Loadout Summary */}
              <div className="border-t border-[#262d3d] pt-3 space-y-2.5">
                <div className="text-[11px] font-display tracking-wider uppercase text-[#c7b384]">
                  Active Nightfarer &amp; Relics
                </div>
                <div className="flex items-center gap-3 bg-[#090c12] border border-[#2a3142] p-2.5">
                  <PixelClassSprite classId={hud.classId} size={44} />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-[#f3ead3]">
                      {cfg.name} · <span className="text-[#c7b384] font-normal">{cfg.epithet}</span>
                    </div>
                    <div className="font-mono-num text-[11px] text-[#9ca3af]">
                      HP {hud.maxHp} · FP {hud.maxFp} · Skill: {cfg.skillName}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  {equippedRelics.length === 0 ? (
                    <div className="text-xs text-[#9ca3af] bg-[#090c12] border border-[#242a38] px-3 py-2">
                      No starting Relics equipped. Visit the Sacred Relic Altar (East Wing) to slot up to {MAX_EQUIPPED_RELICS} Relics.
                    </div>
                  ) : (
                    equippedRelics.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center gap-2 bg-[#090c12] border border-[#2d3446] px-2.5 py-1.5 text-xs"
                      >
                        <span
                          className="w-2 h-2 rotate-45 shrink-0"
                          style={{ backgroundColor: b.accentColor }}
                        />
                        <span className="font-display text-[#f3ead3] font-semibold">{b.name}</span>
                        <span className="text-[#9ca3af] text-[11px] truncate ml-auto">{b.category}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                data-testid="embark-expedition-btn"
                onClick={onEmbark}
                className="w-full py-3 px-4 bg-[#d4af37] hover:bg-[#eab308] text-[#090b10] font-display text-sm font-bold tracking-[0.16em] uppercase cursor-pointer transition-colors"
              >
                Embark to Limveld · Hunt {selectedExp.codename}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 px-4 border border-[#3a352a] hover:border-[#6e5d3b] text-xs font-display tracking-wider uppercase text-[#cbd5e1] cursor-pointer"
              >
                Stay in Roundtable Hold
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. NIGHTFARER MIRROR MODAL (Class Selector & Stats/Arts Preview)
 * ========================================================================== */
interface ClassSelectModalProps {
  hud: HudSnapshot;
  onSelectClass: (id: NightfarerId) => void;
  onClose: () => void;
}

export const ClassSelectModal: React.FC<ClassSelectModalProps> = ({
  hud,
  onSelectClass,
  onClose,
}) => {
  const classIds: NightfarerId[] = ['wylder', 'guardian', 'recluse'];
  const cfg = NIGHTFARERS[hud.classId];
  const mainDef = WEAPONS[cfg.starterWeaponId];
  const offDef = WEAPONS[cfg.starterLeftWeaponId];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Nightfarer Mirror — Choose Class"
    >
      <div className="souls-panel max-w-3xl w-full p-5 md:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-5 border-b border-[#6e5d3b]/45">
          <div>
            <div className="text-[11px] font-display tracking-[0.22em] text-[#7dd3fc] uppercase">
              West Armory Wing · Reflection
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3ead3]">
              Nightfarer Mirror · Character Select
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-[#6e5d3b] hover:border-[#d4af37] font-display text-xs tracking-wider uppercase text-[#e7e2d5] cursor-pointer"
          >
            Done [Esc]
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          {classIds.map((id) => {
            const c = NIGHTFARERS[id];
            const active = hud.classId === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`hub-class-${id}`}
                onClick={() => onSelectClass(id)}
                className={`text-left p-3.5 border-2 flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#171d2b] border-[#d4af37] shadow-[0_0_20px_rgba(212,175,55,0.18)]'
                    : 'bg-[#0e121b] border-[#2d3545] hover:border-[#8c7a5b]'
                }`}
              >
                <PixelClassSprite classId={id} size={48} />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#f3ead3]">{c.name}</div>
                  <div className="text-[11px] text-[#c7b384]">{c.epithet}</div>
                  <div className="font-mono-num text-[10px] text-[#9ca3af] mt-0.5">
                    {active ? 'Equipped' : 'Switch Class'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detailed Preview */}
        <div className="bg-[#0e121b] border border-[#4b4333] p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <PixelClassSprite classId={hud.classId} size={64} />
            <div className="flex-1 min-w-[200px]">
              <div className="flex items-baseline gap-2">
                <h3 className="font-display text-xl font-bold text-[#f3ead3]">{cfg.name}</h3>
                <span className="text-xs text-[#c7b384]">{cfg.epithet}</span>
              </div>
              <p className="text-xs text-[#cbd5e1] mt-1">{cfg.roleSummary}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="bg-[#090c12] border border-[#242a38] p-2.5">
              <div className="text-[10px] text-[#9ca3af] uppercase">Base HP</div>
              <div className="font-mono-num font-bold text-[#fca5a5] text-sm">{cfg.maxHp}</div>
            </div>
            <div className="bg-[#090c12] border border-[#242a38] p-2.5">
              <div className="text-[10px] text-[#9ca3af] uppercase">Base FP</div>
              <div className="font-mono-num font-bold text-[#93c5fd] text-sm">{cfg.maxFp}</div>
            </div>
            <div className="bg-[#090c12] border border-[#242a38] p-2.5">
              <div className="text-[10px] text-[#9ca3af] uppercase">Stamina</div>
              <div className="font-mono-num font-bold text-[#86efac] text-sm">{cfg.maxStamina}</div>
            </div>
            <div className="bg-[#090c12] border border-[#242a38] p-2.5">
              <div className="text-[10px] text-[#9ca3af] uppercase">Speed / Power</div>
              <div className="font-mono-num font-bold text-[#fde047] text-sm">
                {cfg.moveSpeed} / {cfg.baseDamage}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-[#090c12] border border-[#2b3446] p-3">
              <div className="text-[10px] font-display tracking-wider uppercase text-[#7dd3fc]">
                Character Skill [E] · {cfg.skillCooldown}s · {cfg.skillFpCost} FP
              </div>
              <div className="font-display text-sm font-bold text-[#f3ead3] mt-0.5">
                {cfg.skillName}
              </div>
              <p className="text-xs text-[#9ca3af] mt-1">{cfg.skillDesc}</p>
            </div>
            <div className="bg-[#090c12] border border-[#3f3422] p-3">
              <div className="text-[10px] font-display tracking-wider uppercase text-[#fde047]">
                Ultimate Art [R] · 100% Charge
              </div>
              <div className="font-display text-sm font-bold text-[#f3ead3] mt-0.5">
                {cfg.ultimateName}
              </div>
              <p className="text-xs text-[#9ca3af] mt-1">{cfg.ultimateDesc}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            {mainDef && (
              <div className="flex items-center gap-2 bg-[#090c12] border border-[#283042] px-3 py-1.5">
                <WeaponIcon weaponType={mainDef.weaponType} accentColor={mainDef.accentColor} className="w-5 h-5" />
                <span className="text-[#9ca3af]">Left [LMB]:</span>
                <span className="text-[#f3ead3] font-medium">{mainDef.name}</span>
              </div>
            )}
            {offDef && (
              <div className="flex items-center gap-2 bg-[#090c12] border border-[#283042] px-3 py-1.5">
                <WeaponIcon weaponType={offDef.weaponType} accentColor={offDef.accentColor} className="w-5 h-5" />
                <span className="text-[#9ca3af]">Right [RMB]:</span>
                <span className="text-[#f3ead3] font-medium">{offDef.name}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. RELIC ALTAR MODAL (Equip / Swap Starting Relics up to MAX_EQUIPPED_RELICS)
 * ========================================================================== */
interface RelicAltarModalProps {
  hud: HudSnapshot;
  onToggleRelic: (relicId: string) => void;
  onClearRelics: () => void;
  onClose: () => void;
}

export const RelicAltarModal: React.FC<RelicAltarModalProps> = ({
  hud,
  onToggleRelic,
  onClearRelics,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | RelicCategory>('all');
  const filteredRelics = RELIC_BOONS.filter((b) => filter === 'all' || b.category === filter);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Sacred Relic Altar"
    >
      <div className="souls-panel max-w-4xl w-full p-5 md:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#6e5d3b]/45">
          <div>
            <div className="text-[11px] font-display tracking-[0.22em] text-[#a5b4fc] uppercase">
              East Wing · Sacred Relic Vessel
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3ead3]">
              Relic Altar · Starting Vessel ({hud.equippedRelicIds.length}/{MAX_EQUIPPED_RELICS})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {hud.equippedRelicIds.length > 0 && (
              <button
                type="button"
                onClick={onClearRelics}
                className="px-3 py-1.5 border border-[#7f1d1d] hover:border-[#ef4444] text-xs font-display tracking-wider uppercase text-[#fca5a5] cursor-pointer"
              >
                Clear Vessel
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 border border-[#6e5d3b] hover:border-[#d4af37] font-display text-xs tracking-wider uppercase text-[#e7e2d5] cursor-pointer"
            >
              Done [Esc]
            </button>
          </div>
        </div>

        {/* 3 Active Relic Vessel Slots */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {Array.from({ length: MAX_EQUIPPED_RELICS }, (_, slotIdx) => {
            const rid = hud.equippedRelicIds[slotIdx];
            const relic = rid ? RELIC_BOONS.find((b) => b.id === rid) : null;
            return (
              <div
                key={`vessel_${slotIdx}`}
                className={`p-3 border-2 min-h-[82px] flex flex-col justify-between ${
                  relic ? 'bg-[#151a28]' : 'bg-[#0b0e15] border-dashed border-[#2b3242]'
                }`}
                style={relic ? { borderColor: relic.accentColor } : undefined}
              >
                {relic ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[10px] text-[#9ca3af]">
                        VESSEL {slotIdx + 1} · {relic.category.toUpperCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleRelic(relic.id)}
                        className="text-[10px] font-display uppercase tracking-wider text-[#fca5a5] hover:text-white cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <div>
                      <div className="font-display text-sm font-bold text-[#f3ead3] mt-1">
                        {relic.name}
                      </div>
                      <div className="text-[11px] text-[#cbd5e1] line-clamp-2 mt-0.5">
                        {relic.effectText}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="my-auto text-center text-xs text-[#64748b] font-display tracking-wider uppercase">
                    Empty Relic Vessel {slotIdx + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {(['all', 'offense', 'defense', 'utility'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1 text-xs font-display tracking-wider uppercase border cursor-pointer ${
                filter === cat
                  ? 'bg-[#1e2433] border-[#d4af37] text-[#fde047]'
                  : 'bg-[#0e121b] border-[#2d3545] text-[#9ca3af] hover:border-[#6e5d3b]'
              }`}
            >
              {cat}
            </button>
          ))}
          <span className="text-[11px] text-[#9ca3af] ml-auto">
            Click any Relic to equip, swap, or test live in Sparring Grounds
          </span>
        </div>

        {/* Relic Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {filteredRelics.map((boon) => {
            const isEquipped = hud.equippedRelicIds.includes(boon.id);
            return (
              <button
                key={boon.id}
                type="button"
                data-testid={`relic-card-${boon.id}`}
                onClick={() => onToggleRelic(boon.id)}
                className={`text-left p-3 border transition-colors cursor-pointer flex flex-col justify-between ${
                  isEquipped
                    ? 'bg-[#171d2c] border-[#fde047] shadow-[0_0_14px_rgba(250,204,21,0.16)]'
                    : 'bg-[#0e121b] border-[#2d3545] hover:border-[#8c7a5b]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] uppercase tracking-wider text-[#9ca3af]">
                      {boon.category}
                    </span>
                    <span
                      className="text-[10px] font-display uppercase tracking-wider font-bold"
                      style={{ color: isEquipped ? '#fde047' : boon.accentColor }}
                    >
                      {isEquipped ? 'Equipped' : 'Slot'}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-[#f3ead3]">{boon.name}</div>
                  <p className="text-[11px] text-[#cbd5e1] mt-1 leading-relaxed">
                    {boon.effectText}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. SPARRING ARSENAL MODAL (Equip any Armament into Left/Right Hand for Training)
 * ========================================================================== */
interface SparringArsenalModalProps {
  hud: HudSnapshot;
  onEquipWeapon: (weaponId: string, hand: 'left' | 'right') => void;
  onClose: () => void;
}

export const SparringArsenalModal: React.FC<SparringArsenalModalProps> = ({
  hud,
  onEquipWeapon,
  onClose,
}) => {
  const [targetHand, setTargetHand] = useState<'left' | 'right'>('left');
  const weaponsList = Object.values(WEAPONS);
  const currentActiveDefId =
    targetHand === 'left'
      ? hud.leftHandSlots[hud.activeLeftIndex]?.def.id
      : hud.rightHandSlots[hud.activeRightIndex]?.def.id;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Sparring Arsenal"
    >
      <div className="souls-panel max-w-4xl w-full p-5 md:p-7 max-h-[92vh] overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#6e5d3b]/45">
          <div>
            <div className="text-[11px] font-display tracking-[0.22em] text-[#fb923c] uppercase">
              Sparring Grounds · Training Rack
            </div>
            <h2 className="font-display text-xl md:text-2xl font-bold tracking-wider text-[#f3ead3]">
              Sparring Arsenal · Test Armaments
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-[#6e5d3b] hover:border-[#d4af37] font-display text-xs tracking-wider uppercase text-[#e7e2d5] cursor-pointer"
          >
            Close [Esc]
          </button>
        </div>

        {/* Target Hand Toggle */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-[#9ca3af] mr-1">Equip to active slot:</span>
          <button
            type="button"
            onClick={() => setTargetHand('left')}
            className={`px-3 py-1.5 text-xs font-display tracking-wider uppercase border cursor-pointer ${
              targetHand === 'left'
                ? 'bg-[#162032] border-[#7dd3fc] text-[#7dd3fc]'
                : 'bg-[#0e121b] border-[#2d3545] text-[#9ca3af]'
            }`}
          >
            Left Hand [LMB]
          </button>
          <button
            type="button"
            onClick={() => setTargetHand('right')}
            className={`px-3 py-1.5 text-xs font-display tracking-wider uppercase border cursor-pointer ${
              targetHand === 'right'
                ? 'bg-[#1d1912] border-[#d4af37] text-[#fde047]'
                : 'bg-[#0e121b] border-[#2d3545] text-[#9ca3af]'
            }`}
          >
            Right Hand [RMB]
          </button>
          <span className="text-[11px] text-[#9ca3af] ml-auto">
            Training gear resets when departing on a Limveld Expedition
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {weaponsList.map((wep) => {
            const rarity = RARITY_COLORS[wep.rarity];
            const isEquipped = wep.id === currentActiveDefId;
            return (
              <button
                key={wep.id}
                type="button"
                data-testid={`sparring-weapon-${wep.id}`}
                onClick={() => onEquipWeapon(wep.id, targetHand)}
                style={{
                  borderColor: isEquipped ? '#fde047' : rarity.border,
                  background: isEquipped ? 'rgba(30, 36, 52, 0.94)' : rarity.bg,
                }}
                className="text-left p-3 border-2 hover:border-[#fde047] transition-colors cursor-pointer flex items-start gap-3"
              >
                <div
                  className="w-9 h-9 bg-[#090b10] border flex items-center justify-center shrink-0 mt-0.5"
                  style={{ borderColor: rarity.border }}
                >
                  <WeaponIcon weaponType={wep.weaponType} accentColor={wep.accentColor} className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-display uppercase tracking-wider">
                    <span style={{ color: rarity.text }}>{rarity.label}</span>
                    <span className="font-mono-num text-[#fde047] font-bold">
                      {wep.isShield ? `-${Math.round((wep.guardBonus ?? 0) * 100)}%` : `${wep.baseAttack} Base`}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-[#f3ead3] truncate">
                    {wep.name}
                  </div>
                  <div className="text-[11px] text-[#cbd5e1] truncate mt-0.5">
                    {wep.passiveBonus}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
