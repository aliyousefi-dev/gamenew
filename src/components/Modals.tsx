import React, { useEffect, useRef, useState } from 'react';
import { NIGHTFARERS, RARITY_COLORS } from '../game/constants';
import { BossRewardCard, HudSnapshot, RelicBoon, StatusKind, WeaponViewItem } from '../game/types';
import { WeaponIcon } from './WeaponIcon';

interface BoonDraftModalProps {
  choices: RelicBoon[];
  onSelect: (id: string) => void;
}

export const BoonDraftModal: React.FC<BoonDraftModalProps> = ({ choices, onSelect }) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Choose Relic Boon">
      <div className="souls-panel max-w-3xl w-full p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="text-xs tracking-[0.22em] text-[#c7b384] uppercase mb-1">
            Dormant Power Awakened
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wider text-[#f3ead3]">
            Select a Relic Boon
          </h2>
          <div className="souls-divider w-48 mx-auto mt-3" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((boon) => (
            <button
              key={boon.id}
              type="button"
              onClick={() => onSelect(boon.id)}
              className="text-left bg-[#121620] border border-[#6e5d3b]/70 hover:border-[#facc15] p-4 flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#facc15]"
            >
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1">
                  {boon.category}
                </div>
                <h3 className="font-display text-base font-bold text-[#f3ead3] mb-2">
                  {boon.name}
                </h3>
                <p className="text-xs text-[#d1d5db] leading-relaxed">
                  {boon.effectText}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#2a2f3d] text-xs font-display tracking-wider text-[#d4af37]">
                Claim Relic
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface BossRewardModalProps {
  choices: BossRewardCard[];
  bossName: string | null;
  onSelect: (id: string) => void;
}

export const BossRewardModal: React.FC<BossRewardModalProps> = ({ choices, bossName, onSelect }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Dormant Power — Choose Boss Reward"
    >
      <div className="souls-panel max-w-4xl w-full p-6 md:p-8">
        <div className="text-center mb-6">
          <div className="text-xs tracking-[0.22em] text-[#c084fc] uppercase mb-1">
            {bossName ? `${bossName} Vanquished` : 'Boss Vanquished'} · Dormant Power
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold tracking-wider text-[#f3ead3]">
            Choose Your Spoil of Battle
          </h2>
          <div className="souls-divider w-56 mx-auto mt-3" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {choices.map((card, idx) => {
            const rarityStyle = card.rarity ? RARITY_COLORS[card.rarity] : null;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`boss-reward-card-${idx}`}
                onClick={() => onSelect(card.id)}
                style={{
                  borderColor: rarityStyle ? rarityStyle.border : card.accentColor,
                  background: rarityStyle ? rarityStyle.bg : 'rgba(18, 22, 32, 0.96)',
                }}
                className="text-left border-2 hover:border-[#fde047] p-4 flex flex-col justify-between transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#facc15]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className="text-[10px] font-display uppercase tracking-wider"
                      style={{ color: rarityStyle ? rarityStyle.text : card.accentColor }}
                    >
                      {card.subtitle}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#9ca3af]">[{idx + 1}]</span>
                  </div>

                  <div className="flex items-center gap-3 mb-2.5">
                    {card.kind === 'weapon' && card.weaponType ? (
                      <div className="w-10 h-10 bg-[#090c12] border border-[#3a352a] flex items-center justify-center shrink-0">
                        <WeaponIcon
                          weaponType={card.weaponType}
                          accentColor={card.accentColor}
                          className="w-7 h-7"
                        />
                      </div>
                    ) : (
                      <div
                        className="w-10 h-10 bg-[#090c12] border flex items-center justify-center shrink-0"
                        style={{ borderColor: card.accentColor }}
                      >
                        <span
                          className="w-3.5 h-3.5 rotate-45 block"
                          style={{ backgroundColor: card.accentColor }}
                        />
                      </div>
                    )}
                    <h3 className="font-display text-base font-bold text-[#f3ead3] leading-snug">
                      {card.title}
                    </h3>
                  </div>

                  <p className="text-xs text-[#d1d5db] leading-relaxed">{card.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#2a2f3d] flex items-center justify-between text-xs font-display tracking-wider text-[#fde047]">
                  <span>
                    {card.kind === 'weapon'
                      ? 'Take Armament'
                      : card.kind === 'boon'
                      ? 'Absorb Relic'
                      : 'Receive Blessing'}
                  </span>
                  <span className="font-mono-num text-[10px] text-[#9ca3af]">Click / {idx + 1}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface GraceModalProps {
  hud: HudSnapshot;
  onLevelUp: () => void;
  onClose: () => void;
}

export const GraceModal: React.FC<GraceModalProps> = ({ hud, onLevelUp, onClose }) => {
  const canAfford = hud.runes >= hud.nextLevelCost;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Site of Grace">
      <div className="souls-panel max-w-md w-full p-6">
        <div className="text-center mb-5">
          <div className="text-xs tracking-[0.2em] text-[#fde047] uppercase mb-1">
            Grace Restored
          </div>
          <h2 className="font-display text-2xl font-bold text-[#f3ead3]">
            Site of Grace
          </h2>
          <p className="text-xs text-[#9ca3af] mt-1">
            HP, FP, Stamina, and Crimson Flasks have been replenished.
          </p>
        </div>

        <div className="bg-[#121620] border border-[#3a352a] p-4 space-y-2 mb-5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#9ca3af]">Current Level</span>
            <span className="font-mono-num font-bold text-[#f3ead3]">LV {hud.level}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9ca3af]">Next Vitals</span>
            <span className="font-mono-num text-xs text-[#4ade80]">
              {hud.maxHp} → {hud.maxHp + 22} HP · {hud.maxFp} → {hud.maxFp + 12} FP
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9ca3af]">Held Runes</span>
            <span className="font-mono-num font-bold text-[#fde047]">{hud.runes}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9ca3af]">Runes Required</span>
            <span className="font-mono-num font-bold text-[#e7e2d5]">{hud.nextLevelCost}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={!canAfford}
            onClick={onLevelUp}
            data-testid="grace-levelup-btn"
            className={`w-full py-2.5 px-4 font-display text-sm font-bold tracking-wider uppercase transition-colors ${
              canAfford
                ? 'bg-[#d4af37] text-[#090b10] hover:bg-[#eab308] cursor-pointer'
                : 'bg-[#1f2430] text-[#6b7280] border border-[#333a4a] cursor-not-allowed'
            }`}
          >
            Level Up [F / Enter] (+22 HP, +12 FP)
          </button>

          <button
            type="button"
            onClick={onClose}
            data-testid="grace-close-btn"
            className="w-full py-2.5 px-4 border border-[#6e5d3b] text-sm font-display tracking-wider uppercase text-[#e7e2d5] hover:border-[#d4af37] cursor-pointer"
          >
            Leave Grace [Esc]
          </button>
        </div>
      </div>
    </div>
  );
};

interface WorldMapModalProps {
  hud: HudSnapshot;
  onFastTravel: (targetId: string) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({ hud, onFastTravel, onClose }) => {
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string>('Hover map or click a Spirit Hawk / Grace to fast travel');

  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const worldSize = hud.worldSize || 12800;
    const scale = size / worldSize;

    // Base Terrain
    ctx.fillStyle = hud.sceneMode === 'nightlord_arena' ? '#090714' : '#0f1615';
    ctx.fillRect(0, 0, size, size);

    if (hud.sceneMode === 'limveld') {
      // Soft organic biome washes
      const paintBiome = (cx: number, cy: number, r: number, color: string) => {
        const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(15, 22, 21, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      };
      paintBiome(size * 0.18, size * 0.18, size * 0.36, 'rgba(30, 58, 138, 0.34)'); // Carian NW
      paintBiome(size * 0.82, size * 0.82, size * 0.38, 'rgba(127, 29, 29, 0.34)'); // Caelid SE
      paintBiome(size * 0.5, size * 0.88, size * 0.28, 'rgba(186, 230, 253, 0.16)'); // Frostfield S
      paintBiome(size * 0.84, size * 0.48, size * 0.3, 'rgba(161, 98, 7, 0.22)'); // Leyndell E
      paintBiome(size * 0.82, size * 0.18, size * 0.3, 'rgba(154, 52, 18, 0.24)'); // Mt Gelmir NE

      // Subtle topographic contour rings
      ctx.strokeStyle = 'rgba(140, 122, 91, 0.08)';
      ctx.lineWidth = 1;
      for (const rad of [0.15, 0.28, 0.42]) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size * rad, 0, Math.PI * 2);
        ctx.stroke();
      }

      // King's Roads
      ctx.fillStyle = '#262b36';
      ctx.fillRect(Math.round(size / 2 - 3), 16, 6, size - 32);
      ctx.fillRect(16, Math.round(size / 2 - 3), size - 32, 6);
    }

    // Night's Tide Safe Circle & Target Arena Circle
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(hud.ringCenterX * scale, hud.ringCenterY * scale, Math.max(8, 520 * scale), 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(hud.ringCenterX * scale, hud.ringCenterY * scale, Math.min(size, hud.ringRadius * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Draw 550+ Mobs first as crisp orange-amber dots
    ctx.fillStyle = 'rgba(251, 146, 60, 0.65)';
    for (const m of hud.mapMarkers) {
      if (m.kind !== 'mob') continue;
      ctx.fillRect(Math.round(m.x * scale - 1), Math.round(m.y * scale - 1), 2, 2);
    }

    // Draw Camps, Loot, Bosses, Graces, Hawks, Portal
    for (const m of hud.mapMarkers) {
      if (m.kind === 'mob') continue;
      const mx = Math.round(m.x * scale);
      const my = Math.round(m.y * scale);
      if (m.kind === 'camp_active' || m.kind === 'camp_cleared') {
        ctx.fillStyle = m.kind === 'camp_active' ? '#d97706' : '#475569';
        ctx.fillRect(mx - 3, my - 3, 6, 6);
      } else if (m.kind === 'flask') {
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(mx - 2, my - 2, 5, 5);
      } else if (m.kind === 'weapon') {
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(mx - 2, my - 2, 5, 5);
      } else if (m.kind === 'boss') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(mx - 3, my - 3, 6, 6);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 3, my - 3, 6, 6);
      } else if (m.kind === 'grace') {
        ctx.fillStyle = m.discovered ? '#fde047' : '#a16207';
        ctx.fillRect(mx - 3, my - 3, 7, 7);
        ctx.strokeStyle = '#090b10';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - 3, my - 3, 7, 7);
      } else if (m.kind === 'hawk') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(mx, my, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (m.kind === 'portal') {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(mx - 5, my - 7, 10, 14);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(mx - 5, my - 7, 10, 14);
      } else if (m.kind === 'reward_orb') {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      } else if (m.kind === 'lost_runes') {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.restore();
      }
    }

    // Player Marker
    const px = Math.round(hud.playerX * scale);
    const py = Math.round(hud.playerY * scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(px - 4, py - 4, 8, 8);
  }, [hud]);

  const handleMapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hud.sceneMode !== 'limveld') return;
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * (hud.worldSize || 12800);
    const wy = ((e.clientY - rect.top) / rect.height) * (hud.worldSize || 12800);

    let best: { id: string; dist: number } | null = null;
    for (const t of hud.fastTravelTargets) {
      const d = Math.hypot(t.x - wx, t.y - wy);
      if (d < 460 && (!best || d < best.dist)) {
        best = { id: t.id, dist: d };
      }
    }
    if (best) {
      onFastTravel(best.id);
    }
  };

  const handleMapMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * (hud.worldSize || 12800);
    const wy = ((e.clientY - rect.top) / rect.height) * (hud.worldSize || 12800);

    let nearest = '';
    let bestD = 420;
    for (const m of hud.mapMarkers) {
      if (m.kind === 'mob') continue;
      const d = Math.hypot(m.x - wx, m.y - wy);
      if (d < bestD) {
        bestD = d;
        nearest =
          m.kind === 'hawk'
            ? `Spirit Hawk: ${m.label} (Click to fly)`
            : m.kind === 'grace' && m.discovered
            ? `Site of Grace: ${m.label} (Click to Hawk travel)`
            : m.label;
      }
    }
    if (nearest) setHoverLabel(nearest);
    else setHoverLabel(`Limveld · Bosses Alive: ${hud.totalBosses - hud.bossesSlain} · Mobs Alive: ${hud.totalMobsAlive}`);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-4" role="dialog" aria-modal="true" aria-label="Limveld World Map">
      <div className="souls-panel max-w-4xl w-full p-5 md:p-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wider text-[#f3ead3]">
              Map of Limveld · Spirit Hawk Fast Travel
            </h2>
            <p className="text-xs text-[#9ca3af] mt-0.5">{hoverLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-[#6e5d3b] hover:border-[#d4af37] font-display text-xs tracking-wider uppercase text-[#f3ead3] cursor-pointer"
          >
            Close [Tab / Esc]
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-4 items-center md:items-start">
          <div className="w-[440px] max-w-full aspect-square shrink-0 border border-[#6e5d3b]/80 bg-[#090b10]">
            <canvas
              ref={mapCanvasRef}
              width={440}
              height={440}
              onClick={handleMapClick}
              onMouseMove={handleMapMove}
              className="pixelated w-full h-full block cursor-crosshair"
            />
          </div>

          <div className="flex-1 w-full min-w-0">
            <div className="text-xs font-display tracking-wider text-[#38bdf8] uppercase mb-2">
              Summon Spirit Hawk (Click to Fly)
            </div>
            <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {hud.fastTravelTargets.length === 0 ? (
                <div className="text-xs text-[#9ca3af] p-2 bg-[#121620] border border-[#2a2f3d]">
                  Spirit Hawks cannot soar inside the Astral Abyss.
                </div>
              ) : (
                hud.fastTravelTargets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onFastTravel(t.id)}
                    className="w-full text-left px-3 py-2 bg-[#121620] border border-[#334155] hover:border-[#38bdf8] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-display font-bold text-[#f3ead3] truncate">
                        {t.name}
                      </div>
                      <div className="text-[10px] text-[#9ca3af]">{t.region}</div>
                    </div>
                    <span
                      className={`text-[10px] font-mono-num px-1.5 py-0.5 border ${
                        t.kind === 'hawk'
                          ? 'text-[#7dd3fc] border-[#38bdf8]/60'
                          : 'text-[#fde047] border-[#eab308]/60'
                      }`}
                    >
                      {t.kind === 'hawk' ? 'HAWK' : 'GRACE'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Clean Unboxed Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs text-[#d1d5db]">
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#38bdf8] rounded-full" /> Spirit Hawk</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#fde047]" /> Site of Grace</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#dc2626] border border-[#fde047]" /> Boss (120+)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2 h-2 bg-[#fb923c]" /> Mobs (550+)</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#93c5fd]" /> Armament</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#fb7185]" /> Flask</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#c084fc] rounded-full border border-[#fde047]" /> Dormant Power</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#fde047] rotate-45 border border-[#f97316]" /> Lost Runes</span>
          <span className="flex items-center gap-1.5"><span className="inline-block w-2.5 h-2.5 bg-[#a855f7]" /> Dark Window</span>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onSelectActive: (hand: 'right' | 'left', index: number) => void;
  onSwapSlots: (fromHand: 'right' | 'left', fromIdx: number, toHand: 'right' | 'left', toIdx: number) => void;
  onStrengthen: (hand: 'right' | 'left', index: number) => void;
  onDrop: (hand: 'right' | 'left', index: number) => void;
  onDiscard: (hand: 'right' | 'left', index: number) => void;
  onResume: () => void;
  onRestart: () => void;
  onRoundtableHold: () => void;
  onTitle: () => void;
}

function getStatusBadgeColor(status: StatusKind): string {
  switch (status) {
    case 'bleed':
      return '#ef4444';
    case 'frost':
      return '#38bdf8';
    case 'rot':
      return '#fb7185';
    case 'lightning':
      return '#facc15';
    case 'holy':
      return '#fef08a';
    default:
      return '#94a3b8';
  }
}

function formatStatusName(status: StatusKind): string {
  switch (status) {
    case 'bleed':
      return 'Hemorrhage (Bleed)';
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

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onSelectActive,
  onSwapSlots,
  onStrengthen,
  onDrop,
  onDiscard,
  onResume,
  onRestart,
  onRoundtableHold,
  onTitle,
}) => {
  const [selectedSlot, setSelectedSlot] = useState<{ hand: 'right' | 'left'; index: number }>({
    hand: 'left',
    index: hud.activeLeftIndex,
  });
  const [swapSource, setSwapSource] = useState<{ hand: 'right' | 'left'; index: number } | null>(null);

  const cfg = NIGHTFARERS[hud.classId];
  const inspectedItem: WeaponViewItem | null =
    selectedSlot.hand === 'right'
      ? hud.rightHandSlots[selectedSlot.index] ?? null
      : hud.leftHandSlots[selectedSlot.index] ?? null;

  const totalWeaponsCarried =
    hud.rightHandSlots.filter(Boolean).length + hud.leftHandSlots.filter(Boolean).length;

  const handleSlotClick = (hand: 'right' | 'left', index: number) => {
    if (swapSource) {
      if (swapSource.hand === hand && swapSource.index === index) {
        setSwapSource(null);
        return;
      }
      onSwapSlots(swapSource.hand, swapSource.index, hand, index);
      setSelectedSlot({ hand, index });
      setSwapSource(null);
      return;
    }
    setSelectedSlot({ hand, index });
  };

  const renderSlotTile = (hand: 'right' | 'left', index: number, item: WeaponViewItem | null) => {
    const isInspected = selectedSlot.hand === hand && selectedSlot.index === index;
    const isActiveHand =
      hand === 'right' ? index === hud.activeRightIndex : index === hud.activeLeftIndex;
    const isSwapOrigin = swapSource?.hand === hand && swapSource?.index === index;
    const rarity = item ? RARITY_COLORS[item.def.rarity] : null;
    const slotTag = `${hand === 'right' ? 'R' : 'L'}${index + 1}`;

    return (
      <button
        key={`${hand}_${index}`}
        type="button"
        onClick={() => handleSlotClick(hand, index)}
        data-testid={`inv-slot-${hand}-${index}`}
        style={
          item && rarity
            ? {
                borderColor: isInspected ? '#fde047' : rarity.border,
                background: isInspected ? 'rgba(30, 36, 50, 0.95)' : rarity.bg,
                boxShadow: isInspected
                  ? `0 0 16px ${rarity.glow}`
                  : isSwapOrigin
                  ? '0 0 14px rgba(56, 189, 248, 0.55)'
                  : undefined,
              }
            : undefined
        }
        className={`relative w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] border-2 flex flex-col items-center justify-center p-1.5 transition-all cursor-pointer ${
          !item
            ? isInspected
              ? 'border-[#fde047] bg-[#131722]'
              : swapSource
              ? 'border-[#38bdf8]/70 bg-[#101624] hover:border-[#fde047]'
              : 'border-[#283042] bg-[#0b0e15]/90 hover:border-[#6e5d3b]'
            : ''
        }`}
      >
        {/* Top-left Slot Label */}
        <span className="absolute top-1 left-1.5 font-mono-num text-[9px] text-[#9ca3af]">
          {slotTag}
        </span>

        {/* Top-right Active / Equipped Crest */}
        {item && isActiveHand && (
          <span
            title="Currently Active in Hand"
            className="absolute top-1 right-1 px-1 bg-[#d4af37] text-[#090b10] font-mono-num text-[8px] font-bold leading-tight"
          >
            EQ
          </span>
        )}

        {item ? (
          <>
            <WeaponIcon
              weaponType={item.def.weaponType}
              accentColor={item.def.accentColor}
              className="w-8 h-8"
            />
            <span className="mt-1 font-mono-num text-[10px] font-bold text-[#f3ead3] leading-none">
              {item.def.isShield
                ? `-${Math.round((item.def.guardBonus ?? 0) * 100)}%`
                : `${item.effectiveAttack} ATK`}
            </span>
            {item.upgradeLevel > 0 && (
              <span className="absolute bottom-1 left-1.5 font-mono-num text-[9px] font-bold text-[#fde047]">
                +{item.upgradeLevel}
              </span>
            )}
            {item.def.statusKind !== 'none' && (
              <span
                className="absolute bottom-1 right-1 w-2.5 h-2.5 border border-[#090b10]"
                style={{ backgroundColor: getStatusBadgeColor(item.def.statusKind) }}
                title={formatStatusName(item.def.statusKind)}
              />
            )}
          </>
        ) : (
          <span className="text-[10px] font-display text-[#475569]">
            {swapSource ? 'Place' : 'Empty'}
          </span>
        )}
      </button>
    );
  };

  const canUpgradeWithStone =
    inspectedItem !== null && inspectedItem.upgradeLevel < 3 && hud.smithingStones > 0;
  const canUpgradeWithRunes =
    inspectedItem !== null &&
    inspectedItem.upgradeLevel < 3 &&
    hud.smithingStones === 0 &&
    hud.runes >= inspectedItem.upgradeCost;
  const canStrengthen = canUpgradeWithStone || canUpgradeWithRunes;
  const canDiscard = inspectedItem !== null && totalWeaponsCarried > 1;
  const isSelectedActive =
    selectedSlot.hand === 'right'
      ? selectedSlot.index === hud.activeRightIndex
      : selectedSlot.index === hud.activeLeftIndex;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/82 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Equipment & Strengthen Armament"
    >
      <div className="souls-panel max-w-4xl w-full p-4 md:p-6 max-h-[94vh] overflow-y-auto">
        {/* Top Nightreign Header matching reference drawer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-[#6e5d3b]/45">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#131926] border border-[#818cf8]/65 flex items-center justify-center shrink-0">
              {/* Anvil & Sword Strengthen Armament Emblem */}
              <svg viewBox="0 0 32 32" className="w-6 h-6 text-[#c7d2fe]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M5 17h18l4-3H9l-4 3z" fill="currentColor" fillOpacity="0.25" />
                <path d="M10 17v6h10v-6M7 25h16" />
                <path d="M18 6l5 5M14 10l6-5" stroke="#fde047" />
              </svg>
            </div>
            <div>
              <h2 className="font-display text-lg md:text-xl font-bold tracking-[0.14em] text-[#f3ead3]">
                Strengthen Armament · Equipment
              </h2>
              <p className="text-[11px] text-[#9ca3af]">
                {cfg.name} · LV {hud.level} · Limited 3 Left + 3 Right Hand Slots
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono-num">
            <span className="text-[#c084fc]">
              Stones: <strong className="text-[#e9d5ff]">{hud.smithingStones}</strong>
            </span>
            <span className="text-[#fde047]">
              Runes: <strong>{hud.runes}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-start">
          {/* LEFT: Authentic 4-Row Nightreign Equipment Grid */}
          <div className="space-y-3 mx-auto md:mx-0">
            {/* Row 1: Left Hand (3 Slots) */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-display tracking-wider uppercase text-[#7dd3fc] mb-1">
                <span>Left Hand [Left-Click]</span>
                <span>{hud.leftHandSlots.filter(Boolean).length}/3</span>
              </div>
              <div className="flex gap-2">
                {hud.leftHandSlots.map((item, idx) => renderSlotTile('left', idx, item))}
              </div>
            </div>

            {/* Row 2: Right Hand (3 Slots) */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-display tracking-wider uppercase text-[#c7b384] mb-1">
                <span>Right Hand [Right-Click]</span>
                <span>{hud.rightHandSlots.filter(Boolean).length}/3</span>
              </div>
              <div className="flex gap-2">
                {hud.rightHandSlots.map((item, idx) => renderSlotTile('right', idx, item))}
              </div>
            </div>

            {/* Row 3: Relic Talismans */}
            <div>
              <div className="text-[10px] font-display tracking-wider uppercase text-[#9ca3af] mb-1">
                Relic Talismans ({hud.ownedBoons.length})
              </div>
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: Math.max(3, Math.ceil(hud.ownedBoons.length / 3) * 3) }, (_, idx) => {
                  const boon = hud.ownedBoons[idx];
                  return (
                    <div
                      key={`relic_${idx}`}
                      title={boon ? `${boon.name}: ${boon.effectText}` : 'Empty Relic Slot'}
                      className="w-[78px] sm:w-[86px] h-[54px] bg-[#0b0e15]/90 border border-[#3a352a] p-1.5 flex flex-col justify-center items-center text-center"
                    >
                      {boon ? (
                        <>
                          <span
                            className="w-2.5 h-2.5 rotate-45 mb-1"
                            style={{ backgroundColor: boon.accentColor }}
                          />
                          <span className="text-[9px] text-[#e7e2d5] leading-tight line-clamp-2">
                            {boon.name}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] text-[#475569]">Relic</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Row 4: Pouch (Crimson Flasks, Smithing Stones, Runes) */}
            <div>
              <div className="text-[10px] font-display tracking-wider uppercase text-[#9ca3af] mb-1">
                Expedition Pouch
              </div>
              <div className="flex gap-2">
                <div className="w-[78px] sm:w-[86px] h-[56px] bg-[#0e1119] border border-[#7f1d1d]/75 p-1.5 flex flex-col justify-between">
                  <span className="text-[9px] text-[#fca5a5]">Flasks</span>
                  <span className="font-mono-num text-xs font-bold text-[#f3ead3]">
                    {hud.flasks}/{hud.maxFlasks}
                  </span>
                </div>
                <div className="w-[78px] sm:w-[86px] h-[56px] bg-[#160f24] border border-[#a855f7]/80 p-1.5 flex flex-col justify-between">
                  <span className="text-[9px] text-[#d8b4fe]">Stones</span>
                  <span className="font-mono-num text-xs font-bold text-[#f3e8ff]">
                    {hud.smithingStones}
                  </span>
                </div>
                <div className="w-[78px] sm:w-[86px] h-[56px] bg-[#151209] border border-[#8c7a5b]/70 p-1.5 flex flex-col justify-between">
                  <span className="text-[9px] text-[#fde047]">Guard %</span>
                  <span className="font-mono-num text-xs font-bold text-[#fef08a]">
                    {hud.totalGuardReductionPct}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Armament Details, Damage Breakdown & Actions */}
          <div className="bg-[#0e121b]/95 border border-[#4b4333] p-4 flex flex-col justify-between min-h-[348px]">
            {swapSource && (
              <div className="mb-3 px-3 py-2 bg-[#0c1e2e] border border-[#38bdf8] text-xs text-[#bae6fd]">
                Select any Left or Right slot on the grid to swap with{' '}
                <strong>
                  {swapSource.hand === 'right' ? 'R' : 'L'}
                  {swapSource.index + 1}
                </strong>
                . Click the same slot to cancel.
              </div>
            )}

            {inspectedItem ? (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 text-[10px] font-display uppercase tracking-wider border"
                        style={{
                          color: RARITY_COLORS[inspectedItem.def.rarity].text,
                          borderColor: RARITY_COLORS[inspectedItem.def.rarity].border,
                          backgroundColor: RARITY_COLORS[inspectedItem.def.rarity].bg,
                        }}
                      >
                        {RARITY_COLORS[inspectedItem.def.rarity].label}
                      </span>
                      <span className="text-[10px] font-mono-num text-[#9ca3af] uppercase">
                        {selectedSlot.hand === 'right' ? 'Right' : 'Left'} Slot{' '}
                        {selectedSlot.hand === 'right' ? 'R' : 'L'}
                        {selectedSlot.index + 1} · {inspectedItem.def.weaponType.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#f3ead3]">
                      {inspectedItem.def.name}
                      {inspectedItem.upgradeLevel > 0 ? ` +${inspectedItem.upgradeLevel}` : ''}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-[#9ca3af] uppercase">Attack Power</div>
                    <div className="font-mono-num text-xl font-bold text-[#fde047]">
                      {inspectedItem.effectiveAttack}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#cbd5e1] leading-relaxed">
                  {inspectedItem.def.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-xs bg-[#090c12] border border-[#242a38] p-2.5">
                  <div>
                    <span className="text-[#9ca3af] block text-[10px]">Base / Scaling</span>
                    <span className="font-mono-num text-[#f3ead3]">
                      {inspectedItem.def.baseAttack} Base · x{inspectedItem.def.damageMult.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#9ca3af] block text-[10px]">Affinity / Status</span>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: getStatusBadgeColor(inspectedItem.def.statusKind) }}
                    >
                      {formatStatusName(inspectedItem.def.statusKind)}
                      {inspectedItem.def.statusBuildup > 0 ? ` (${inspectedItem.def.statusBuildup})` : ''}
                    </span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-[#1e2433]">
                    <span className="text-[#9ca3af] text-[10px] mr-1.5">Passive Trait:</span>
                    <span className="text-[#7dd3fc] font-medium">{inspectedItem.def.passiveBonus}</span>
                  </div>
                </div>

                {hud.isSameClassPowerstance ? (
                  <div className="px-2.5 py-1.5 bg-[#23121a] border border-[#facc15] text-[11px] text-[#fde047]">
                    Same-Class Powerstance Active: Matching weapon types unleash massive X-cleaves, wider arcs, and extra astral waves!
                  </div>
                ) : hud.isPowerstancing ? (
                  <div className="px-2.5 py-1.5 bg-[#1b1410] border border-[#facc15]/55 text-[11px] text-[#fde047]">
                    Dual-Wield Active: Equip two armaments of the exact same class (e.g. Dagger + Dagger or Colossal + Colossal) to unlock big Powerstance attacks.
                  </div>
                ) : (
                  <div className="px-2.5 py-1.5 bg-[#10141e] border border-[#334155] text-[11px] text-[#94a3b8]">
                    Tip: Pair two same-class armaments in Left &amp; Right hands for huge Powerstance cleave animations.
                  </div>
                )}

                {/* Armament Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canStrengthen}
                    onClick={() => onStrengthen(selectedSlot.hand, selectedSlot.index)}
                    data-testid="strengthen-armament-btn"
                    className={`py-2 px-3 text-xs font-display font-bold tracking-wider uppercase transition-colors ${
                      canStrengthen
                        ? 'bg-[#6d28d9] hover:bg-[#7c3aed] text-white border border-[#c084fc] cursor-pointer'
                        : 'bg-[#1a1e29] text-[#64748b] border border-[#2c3344] cursor-not-allowed'
                    }`}
                  >
                    {inspectedItem.upgradeLevel >= 3
                      ? 'Max Strengthened (+3)'
                      : hud.smithingStones > 0
                      ? `Strengthen +${inspectedItem.upgradeLevel + 1} (1 Stone)`
                      : `Strengthen +${inspectedItem.upgradeLevel + 1} (${inspectedItem.upgradeCost} Runes)`}
                  </button>

                  <button
                    type="button"
                    disabled={isSelectedActive}
                    onClick={() => onSelectActive(selectedSlot.hand, selectedSlot.index)}
                    className={`py-2 px-3 text-xs font-display tracking-wider uppercase border ${
                      isSelectedActive
                        ? 'bg-[#1e2536] border-[#d4af37]/50 text-[#fde047] cursor-default'
                        : 'bg-[#121723] border-[#6e5d3b] text-[#f3ead3] hover:border-[#fde047] cursor-pointer'
                    }`}
                  >
                    {isSelectedActive
                      ? `Active in ${selectedSlot.hand === 'right' ? 'Right' : 'Left'} Hand`
                      : `Set Active ${selectedSlot.hand === 'right' ? 'Right' : 'Left'} Hand`}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSwapSource(swapSource ? null : { hand: selectedSlot.hand, index: selectedSlot.index })
                    }
                    className={`py-2 px-3 text-xs font-display tracking-wider uppercase border cursor-pointer ${
                      swapSource
                        ? 'bg-[#0c2d48] border-[#38bdf8] text-[#e0f2fe]'
                        : 'bg-[#121723] border-[#3a4559] text-[#d1d5db] hover:border-[#38bdf8]'
                    }`}
                  >
                    {swapSource ? 'Cancel Swap' : 'Move / Swap Slot'}
                  </button>

                  <button
                    type="button"
                    disabled={!canDiscard}
                    onClick={() => onDrop(selectedSlot.hand, selectedSlot.index)}
                    data-testid="drop-weapon-btn"
                    className={`py-2 px-3 text-xs font-display tracking-wider uppercase border ${
                      canDiscard
                        ? 'bg-[#171822] border-[#d4af37]/75 text-[#fde047] hover:border-[#fde047] cursor-pointer'
                        : 'bg-[#141720] border-[#262c3a] text-[#475569] cursor-not-allowed'
                    }`}
                  >
                    {canDiscard ? 'Drop on Ground' : 'Keep Last Armament'}
                  </button>

                  <button
                    type="button"
                    disabled={!canDiscard}
                    onClick={() => onDiscard(selectedSlot.hand, selectedSlot.index)}
                    className={`sm:col-span-2 py-2 px-3 text-xs font-display tracking-wider uppercase border ${
                      canDiscard
                        ? 'bg-[#1c1014] border-[#7f1d1d] text-[#fca5a5] hover:border-[#ef4444] cursor-pointer'
                        : 'bg-[#141720] border-[#262c3a] text-[#475569] cursor-not-allowed'
                    }`}
                  >
                    {canDiscard
                      ? `Salvage for Runes (+${45 + inspectedItem.upgradeLevel * 65} Runes)`
                      : 'Keep Last Armament'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4 space-y-2">
                <div className="font-display text-sm tracking-wider text-[#c7b384]">
                  Empty {selectedSlot.hand === 'right' ? 'Right' : 'Left'} Hand Slot ({selectedSlot.hand === 'right' ? 'R' : 'L'}
                  {selectedSlot.index + 1})
                </div>
                <p className="text-xs text-[#9ca3af] max-w-xs leading-relaxed">
                  Limveld holds rare, epic, and legendary armaments on glowing pedestals and fallen bosses. Click an equipped weapon and choose Move / Swap Slot to place it here.
                </p>
              </div>
            )}

            <div className="pt-3 mt-4 border-t border-[#2d3446] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onResume}
                className="flex-1 min-w-[140px] py-2.5 px-4 bg-[#d4af37] text-[#090b10] font-display text-xs font-bold tracking-wider uppercase hover:bg-[#eab308] cursor-pointer"
              >
                Resume [P / Esc]
              </button>
              {hud.sceneMode !== 'roundtable_hold' && (
                <>
                  <button
                    type="button"
                    onClick={onRestart}
                    className="py-2.5 px-4 border border-[#6e5d3b] text-[#e7e2d5] font-display text-xs tracking-wider uppercase hover:border-[#d4af37] cursor-pointer"
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    onClick={onRoundtableHold}
                    className="py-2.5 px-4 border border-[#6e5d3b] text-[#fde047] font-display text-xs tracking-wider uppercase hover:border-[#fde047] cursor-pointer"
                  >
                    Roundtable Hold
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onTitle}
                className="py-2.5 px-4 border border-[#3a352a] text-[#9ca3af] font-display text-xs tracking-wider uppercase hover:text-[#e7e2d5] hover:border-[#6e5d3b] cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface OutcomeModalProps {
  snapshot: NonNullable<HudSnapshot['runSnapshot']>;
  onTryAgain: () => void;
  onRoundtableHold: () => void;
  onTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  snapshot,
  onTryAgain,
  onRoundtableHold,
  onTitle,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label={snapshot.victory ? 'Nightlord Felled' : 'You Died'}>
      <div className="souls-panel max-w-md w-full p-7 text-center">
        <div
          className={`font-display text-3xl md:text-4xl font-extrabold tracking-[0.22em] mb-2 ${
            snapshot.victory ? 'text-[#facc15]' : 'text-[#dc2626]'
          }`}
        >
          {snapshot.victory ? 'NIGHTLORD FELLED' : 'YOU DIED'}
        </div>
        <p className="text-xs text-[#9ca3af] mb-4">{snapshot.phaseReached}</p>
        <div className="souls-divider w-48 mx-auto mb-5" />

        <div className="grid grid-cols-2 gap-3 text-left mb-6">
          <div className="bg-[#121620] border border-[#3a352a] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Level / Foes</div>
            <div className="font-mono-num text-base font-bold text-[#f3ead3] mt-0.5">
              LV {snapshot.level} · {snapshot.kills} Slain
            </div>
          </div>
          <div className="bg-[#121620] border border-[#3a352a] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Bosses / Camps</div>
            <div className="font-mono-num text-base font-bold text-[#f3ead3] mt-0.5">
              {snapshot.bossesSlain} Bosses · {snapshot.campsCleared} Camps
            </div>
          </div>
          <div className="bg-[#121620] border border-[#3a352a] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Time Survived</div>
            <div className="font-mono-num text-base font-bold text-[#f3ead3] mt-0.5">
              {snapshot.elapsedSeconds}s
            </div>
          </div>
          <div className="bg-[#121620] border border-[#3a352a] p-3">
            <div className="text-[10px] uppercase tracking-wider text-[#9ca3af]">Expedition Score</div>
            <div className="font-mono-num text-base font-bold text-[#fde047] mt-0.5">
              {snapshot.score}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onTryAgain}
            className="flex-1 py-3 px-4 bg-[#d4af37] text-[#090b10] font-display text-xs sm:text-sm font-bold tracking-wider uppercase hover:bg-[#eab308] cursor-pointer"
          >
            {snapshot.victory ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onRoundtableHold}
            className="flex-1 py-3 px-4 border border-[#d4af37] text-[#fde047] font-display text-xs sm:text-sm tracking-wider uppercase hover:bg-[#171c26] cursor-pointer"
          >
            Roundtable Hold
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="py-3 px-4 border border-[#6e5d3b] text-[#e7e2d5] font-display text-xs sm:text-sm tracking-wider uppercase hover:border-[#d4af37] cursor-pointer"
          >
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
