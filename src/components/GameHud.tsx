import React, { useEffect, useRef } from 'react';
import { MAX_EQUIPPED_RELICS, NIGHTFARERS, NIGHTLORD_EXPEDITIONS, RARITY_COLORS } from '../game/constants';
import { HudSnapshot, StatusKind } from '../game/types';
import { NightreignAbilityHud } from './NightreignAbilityHud';
import { WeaponIcon } from './WeaponIcon';

function formatGroundStatus(status: StatusKind): string {
  switch (status) {
    case 'bleed':
      return 'Bleed';
    case 'frost':
      return 'Frostbite';
    case 'rot':
      return 'Scarlet Rot';
    case 'lightning':
      return 'Lightning';
    case 'holy':
      return 'Holy';
    default:
      return 'Physical';
  }
}

interface GameHudProps {
  hud: HudSnapshot;
  onBindMinimap: (el: HTMLCanvasElement | null) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMap: () => void;
  onRestart: () => void;
  onSkill: () => void;
  onUltimate: () => void;
  onFlask: () => void;
  onInteract: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  onBindMinimap,
  onTogglePause,
  onToggleMute,
  onToggleMap,
  onRestart,
  onSkill,
  onUltimate,
  onFlask,
  onInteract,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    onBindMinimap(minimapRef.current);
    return () => onBindMinimap(null);
  }, [onBindMinimap]);

  const cfg = NIGHTFARERS[hud.classId];
  const isHold = hud.sceneMode === 'roundtable_hold';
  const targetExpedition =
    NIGHTLORD_EXPEDITIONS.find((e) => e.id === hud.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[0];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100));
  const fpPct = Math.max(0, Math.min(100, (hud.fp / Math.max(1, hud.maxFp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));

  // Elden Ring signature: Bar physical width scales visually with Max HP / FP / Stamina!
  const hpBarWidth = Math.min(340, Math.max(118, Math.round(78 + hud.maxHp * 0.95)));
  const fpBarWidth = Math.min(280, Math.max(84, Math.round(52 + hud.maxFp * 1.45)));
  const stamBarWidth = Math.min(300, Math.max(120, Math.round(68 + hud.maxStamina * 1.1)));

  // Compute compass direction pip toward active ring / dark window portal
  const targetX = hud.nightPortalActive ? hud.nightPortalX : hud.ringCenterX;
  const targetY = hud.nightPortalActive ? hud.nightPortalY : hud.ringCenterY;
  const bearingAngle = Math.atan2(targetY - hud.playerY, targetX - hud.playerX);
  // Map angle [-PI, PI] relative to North (-PI/2) across [-100%, +100%]
  let relBearing = bearingAngle + Math.PI / 2;
  while (relBearing > Math.PI) relBearing -= Math.PI * 2;
  while (relBearing < -Math.PI) relBearing += Math.PI * 2;
  const compassPct = Math.max(8, Math.min(92, 50 + (relBearing / Math.PI) * 44));

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 md:p-5">
      {/* TOP ROW */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Authentic Elden Ring Tarnished Medallion & Proportional Vitals */}
        <div className="flex items-start gap-2.5">
          {/* Great Rune Crest Medallion */}
          <div className="w-11 h-11 bg-[#0a0c11]/92 border border-[#9f8652] flex flex-col items-center justify-center shrink-0 shadow-[0_0_16px_rgba(0,0,0,0.85)]">
            <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
              <circle cx="16" cy="16" r="11" fill="none" stroke={cfg.accentHex} strokeWidth="1.6" />
              <line x1="16" y1="3" x2="16" y2="29" stroke="#fde047" strokeWidth="1.4" />
              <path d="M8 20 Q16 25 24 20" fill="none" stroke="#d4af37" strokeWidth="1.4" />
            </svg>
            <span className="font-mono-num text-[9px] leading-none font-bold text-[#fde047]">
              {hud.level}
            </span>
          </div>

          <div className="space-y-1.5">
            {/* HP Bar (scales with maxHp) */}
            <div className="flex items-center gap-2">
              <div
                className="relative h-3.5 bg-[#160b0d]/95 border border-[#8e7444] shadow-md overflow-hidden"
                style={{ width: `${hpBarWidth}px` }}
              >
                <div className="absolute inset-y-0 left-0 bg-[#eab308]" style={{ width: `${ghostPct}%` }} />
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#dc2626]"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] font-bold text-[#f3ead3] hud-text-shadow">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {/* FP Bar (scales with maxFp) */}
            <div className="flex items-center gap-2">
              <div
                className="relative h-2.5 bg-[#0b1220]/95 border border-[#6e5d3b]/80 overflow-hidden"
                style={{ width: `${fpBarWidth}px` }}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#1d4ed8] to-[#3b82f6]"
                  style={{ width: `${fpPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[10px] text-[#93c5fd] hud-text-shadow">
                {hud.fp}/{hud.maxFp}
              </span>
            </div>

            {/* Stamina Bar */}
            <div className="flex items-center gap-2">
              <div
                className="relative h-2.5 bg-[#0b1610]/95 border border-[#6e5d3b]/80 overflow-hidden"
                style={{ width: `${stamBarWidth}px` }}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#14532d] to-[#22c55e]"
                  style={{ width: `${stamPct}%` }}
                />
              </div>
            </div>

            {/* Region, Movement Pace, Grace, Guard & Powerstance Status */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="font-display text-[11px] tracking-wider text-[#d4af37] hud-text-shadow">
                {hud.regionName}
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-mono-num border ${
                  hud.isRunning
                    ? 'bg-[#171c26]/92 border-[#fde047]/80 text-[#fde047]'
                    : 'bg-[#0b0e15]/88 border-[#475569]/75 text-[#cbd5e1]'
                }`}
              >
                {hud.isRunning ? 'Run [Alt]' : 'Walk [Alt]'}
              </span>
              {hud.totalGuardReductionPct > 0 && (
                <span className="bg-[#0e141f]/90 border border-[#60a5fa]/65 px-2 py-0.5 text-[10px] font-mono-num text-[#93c5fd]">
                  Guard {hud.totalGuardReductionPct}%
                </span>
              )}
              {hud.isSameClassPowerstance ? (
                <span className="bg-[#241118]/92 border border-[#facc15] px-2 py-0.5 text-[10px] font-display tracking-wider text-[#fde047]">
                  Powerstance · Paired Class
                </span>
              ) : (
                hud.isPowerstancing && (
                  <span className="bg-[#1b1116]/90 border border-[#facc15]/70 px-2 py-0.5 text-[10px] font-display tracking-wider text-[#fde047]">
                    Dual-Wield
                  </span>
                )
              )}
              {hud.nearGraceRestored && (
                <span className="bg-[#18150c]/90 border border-[#fde047]/70 px-2 py-0.5 text-[10px] font-display tracking-wider text-[#fde047]">
                  Grace Restored
                </span>
              )}
              {hud.isFlyingHawk && hud.flightDestName && (
                <span className="bg-[#0c1926]/92 border border-[#38bdf8] px-2 py-0.5 text-[10px] font-display tracking-wider text-[#7dd3fc]">
                  Spirit Hawk → {hud.flightDestName}
                </span>
              )}
            </div>

            {hud.ownedBoons.length > 0 && (
              <div className="flex flex-wrap gap-1 max-w-xs">
                {hud.ownedBoons.map((b) => (
                  <div
                    key={b.id}
                    title={`${b.name}: ${b.effectText}`}
                    className="bg-[#0b0d13]/88 border border-[#6e5d3b]/60 px-1.5 py-0.5 text-[10px] text-[#e7e2d5]"
                  >
                    {b.name}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* TOP-CENTER: Roundtable Hold Header OR Limveld Cardinal Compass & Phase Timer */}
        <div className="absolute top-3.5 md:top-4 left-1/2 -translate-x-1/2 flex flex-col items-center text-center">
          {isHold ? (
            <>
              <div className="bg-[#090b10]/88 border border-[#8c7a5b]/70 px-5 py-1.5 shadow-md">
                <div className="font-display text-xs tracking-[0.2em] text-[#fde047] uppercase">
                  ROUNDTABLE HOLD
                </div>
                <div className="text-[11px] text-[#cbd5e1] mt-0.5 whitespace-nowrap">
                  Target: <span className="text-[#f3ead3] font-semibold">{targetExpedition.bossName}</span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Compass Strip */}
              <div className="relative w-64 md:w-80 h-6 bg-[#090b10]/78 border-y border-[#8c7a5b]/55 flex items-center justify-between px-4 text-[10px] font-display tracking-widest text-[#b9b2a1] mb-1.5">
                <span>W</span>
                <span>NW</span>
                <span className="text-[#fde047] font-bold">N</span>
                <span>NE</span>
                <span>E</span>
                {/* Ring / Portal Target Beacon */}
                <div
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border ${
                    hud.nightPortalActive
                      ? 'bg-[#a855f7] border-white'
                      : 'bg-[#facc15] border-[#090b10]'
                  }`}
                  style={{ left: `${compassPct}%` }}
                />
              </div>

              {/* Phase Timer */}
              <div className="bg-[#090b10]/85 border border-[#6e5d3b]/60 px-3.5 py-1 shadow-md">
                <div className="flex items-center gap-2 text-[11px] whitespace-nowrap">
                  <span className="font-display tracking-wider text-[#f3ead3]">{hud.phaseLabel}</span>
                  {hud.phaseTimeLeft > 0 && (
                    <>
                      <span className="text-[#6b7280]" aria-hidden="true">·</span>
                      <span className="font-mono-num text-[#93c5fd] font-bold">
                        {formatTimer(hud.phaseTimeLeft)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {hud.isOutsideRing && (
                <div className="mt-1.5 bg-[#1e1b4b]/95 border border-[#818cf8] px-3 py-1 text-[11px] font-display tracking-wider text-[#c7d2fe] whitespace-nowrap">
                  NIGHT&apos;S TIDE CORRUPTION — RETURN TO SAFE CIRCLE
                </div>
              )}
            </>
          )}
        </div>

        {/* TOP-RIGHT: Live Pixel Minimap + Bird Map / Utilities */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {!isHold && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open World Map & Spirit Hawk Fast Travel (Tab)"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMap();
                }}
                className="h-8 px-2.5 flex items-center justify-center bg-[#0b0d13]/92 border border-[#8c7a5b]/70 hover:border-[#fde047] text-[11px] font-display tracking-wider text-[#f3ead3] cursor-pointer whitespace-nowrap"
              >
                Map · Hawk [Tab]
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-8 h-8 flex items-center justify-center bg-[#0b0d13]/92 border border-[#6e5d3b]/60 hover:border-[#d4af37] text-[#e7e2d5] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                {hud.muted ? (
                  <path d="M22 9l-6 6M16 9l6 6" stroke="#ef4444" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" stroke="#d4af37" />
                )}
              </svg>
            </button>

            {!isHold && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart Expedition"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestart();
                }}
                className="w-8 h-8 flex items-center justify-center bg-[#0b0d13]/92 border border-[#6e5d3b]/60 hover:border-[#d4af37] text-[#e7e2d5] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              aria-label="Equipment & Pause (P)"
              title="Equipment & Pause [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="h-8 px-2.5 flex items-center justify-center gap-1.5 bg-[#0b0d13]/92 border border-[#6e5d3b]/70 hover:border-[#d4af37] text-[#e7e2d5] text-[11px] font-display tracking-wider cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden="true">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
              <span>Gear [P]</span>
            </button>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label={isHold ? 'Roundtable Hold Minimap' : 'Toggle Full World Map'}
            onClick={(e) => {
              e.currentTarget.blur();
              if (!isHold) onToggleMap();
            }}
            className={`pointer-events-auto bg-[#0b0d13]/92 border border-[#8c7a5b]/70 p-1 shadow-lg ${
              isHold ? 'cursor-default' : 'hover:border-[#d4af37] cursor-pointer'
            }`}
          >
            <canvas
              ref={minimapRef}
              width={132}
              height={132}
              className="pixelated block w-[132px] h-[132px]"
              aria-label={isHold ? 'Roundtable Hold Minimap' : 'Limveld Minimap'}
            />
          </button>
        </div>
      </div>

      {/* CENTER-TOP FLOATING AREA / BOSS BANNER */}
      {hud.bannerText && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 text-center pointer-events-none px-10 py-3 bg-gradient-to-r from-transparent via-[#090b10]/92 to-transparent border-y border-[#d4af37]/75">
          <div className="font-display text-lg md:text-2xl font-bold tracking-[0.24em] text-[#f3ead3] hud-text-shadow">
            {hud.bannerText}
          </div>
          {hud.bannerSubtext && (
            <div className="text-xs text-[#c7b384] mt-0.5">{hud.bannerSubtext}</div>
          )}
        </div>
      )}

      {/* BOTTOM SECTION */}
      <div className="space-y-2.5">
        {/* Centered Ground Weapon Inspection, Interact Prompt & Authentic Elden Ring Boss Bar */}
        <div className="flex flex-col items-center gap-2">
          {hud.nearbyGroundWeapon && (() => {
            const gw = hud.nearbyGroundWeapon;
            const rarity = RARITY_COLORS[gw.rarity];
            return (
              <div
                data-testid="ground-weapon-preview"
                style={{ borderColor: rarity.border, background: 'rgba(10, 12, 17, 0.95)' }}
                className="pointer-events-none border-2 px-4 py-2.5 shadow-xl max-w-sm w-full sm:w-auto min-w-[270px]"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 bg-[#090b10] border flex items-center justify-center shrink-0"
                    style={{ borderColor: rarity.border }}
                  >
                    <WeaponIcon weaponType={gw.weaponType} accentColor={gw.accentColor} className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-display uppercase tracking-wider">
                      <span style={{ color: rarity.text }}>
                        {rarity.label} · {gw.weaponType.replace('_', ' ')}
                      </span>
                      <span className="font-mono-num text-[#fde047] font-bold">
                        {gw.isShield ? `Guard -${gw.guardBonusPct}%` : `ATK ${gw.effectiveAttack}`}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#f3ead3] truncate">
                      {gw.name}
                      {gw.upgradeLevel > 0 ? ` +${gw.upgradeLevel}` : ''}
                    </div>
                    <div className="text-[10px] text-[#cbd5e1] truncate">
                      {gw.statusKind !== 'none' ? `${formatGroundStatus(gw.statusKind)} (${gw.statusBuildup}) · ` : ''}
                      {gw.passiveBonus}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {hud.nearbyInteractPrompt && (
            <button
              type="button"
              data-testid="hud-interact-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="pointer-events-auto bg-[#0a0c11]/95 border border-[#d4af37] px-5 py-1.5 text-xs font-display tracking-wider text-[#fde047] hover:bg-[#1a1d27] cursor-pointer shadow-lg"
            >
              {hud.nearbyInteractPrompt}
            </button>
          )}

          {hud.activeBosses.length > 0 && (
            <div className="w-full max-w-2xl px-2 space-y-1.5">
              {hud.activeBosses.map((boss) => (
                <div key={boss.id}>
                  <div className="flex items-baseline justify-between mb-0.5">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-display text-xs md:text-sm font-bold tracking-wider text-[#f3ead3] hud-text-shadow">
                        {boss.name}
                      </span>
                      <span className="text-[11px] text-[#c7b384] hidden sm:inline hud-text-shadow">
                        {boss.subtitle}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs text-[#fca5a5] hud-text-shadow">
                      {boss.hp} / {boss.maxHp}
                    </span>
                  </div>
                  <div
                    className={`${
                      hud.activeBosses.length > 1 ? 'h-2.5' : 'h-3.5'
                    } bg-[#11090b]/95 border border-[#9f8652] p-px overflow-hidden shadow-lg`}
                  >
                    <div
                      className="h-full bg-gradient-to-r from-[#7f1d1d] via-[#b91c1c] to-[#ef4444]"
                      style={{
                        width: `${Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* BOTTOM ROW: Left Flask · Center Nightreign Skill & Ultimate Orbs · Right Runes */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 sm:gap-4">
          {/* BOTTOM-LEFT: Crimson Flask [1] */}
          <div className="justify-self-start flex items-end gap-2 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-flask-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onFlask();
              }}
              className="flex flex-col items-center justify-between w-14 h-14 sm:w-16 sm:h-16 bg-[#0a0c11]/92 border-2 border-[#8c7a5b] hover:border-[#ef4444] p-1.5 cursor-pointer"
            >
              <span className="text-[9px] font-mono-num text-[#9ca3af] self-start">[1]</span>
              <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true">
                <path d="M9 3h6v3l4 6v8H5v-8l4-6V3z" fill="#b91c1c" stroke="#d4af37" strokeWidth="1.6" />
              </svg>
              <span className="font-mono-num text-xs font-bold text-[#fca5a5] leading-none">
                {hud.flasks}/{hud.maxFlasks}
              </span>
            </button>
          </div>

          {/* BOTTOM-CENTER: Nightreign Circular Skill [E] & Ultimate [R] Medallions */}
          <div className="justify-self-center pb-0.5">
            <NightreignAbilityHud
              classId={hud.classId}
              skillName={cfg.skillName}
              skillCooldown={hud.skillCooldown}
              skillMaxCooldown={hud.skillMaxCooldown}
              skillFpCost={hud.skillFpCost}
              fp={hud.fp}
              ultimateName={cfg.ultimateName}
              ultimateCharge={hud.ultimateCharge}
              onSkill={onSkill}
              onUltimate={onUltimate}
            />
          </div>

          {/* BOTTOM-RIGHT: Elden Ring Ornate Held Runes & Boss Progress Box (or Hold Loadout Summary) */}
          <div className="justify-self-end bg-[#0a0c11]/92 border border-[#8c7a5b]/80 px-3 sm:px-4 py-2 text-right shadow-lg min-w-[140px] sm:min-w-[185px]">
            {isHold ? (
              <>
                <div className="text-[11px] font-display tracking-wider text-[#fde047]">
                  Target: {targetExpedition.codename}
                </div>
                <div className="text-[10px] font-mono-num text-[#c7b384] mt-1">
                  Equipped Relics {hud.equippedRelicIds.length}/{MAX_EQUIPPED_RELICS}
                </div>
                <div className="text-[10px] text-[#9ca3af] mt-0.5">
                  Table · Mirror · Altar · Sparring
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-end gap-2">
                  <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#fde047]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 4v16M7 14c3 2.5 7 2.5 10 0" />
                  </svg>
                  <span className="font-mono-num text-base sm:text-lg font-bold text-[#fde047] leading-none">
                    {hud.runes}
                  </span>
                </div>
                <div className="text-[10px] font-mono-num text-[#c7b384] mt-1">
                  Bosses {hud.bossesSlain}/{hud.totalBosses} · Foes {hud.kills}
                </div>
                {hud.lostRunes && (
                  <div className="text-[10px] font-mono-num text-[#fde047] mt-0.5">
                    Lost Runes on Map: {hud.lostRunes.amount}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
