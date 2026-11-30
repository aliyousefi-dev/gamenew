import { soundEngine } from './audio';
import {
  getRegionName,
  MAX_EQUIPPED_RELICS,
  NIGHTFARERS,
  NIGHTLORD_ARENA_SIZE,
  NIGHTLORD_EXPEDITIONS,
  RARITY_COLORS,
  RELIC_BOONS,
  ROUNDTABLE_HOLD_SIZE,
  SANCTUARY_RING_RADIUS,
  SANCTUARY_X,
  SANCTUARY_Y,
  WEAPONS,
  WORLD_SIZE,
} from './constants';
import {
  getBeastFormSprite,
  getEnemySprite,
  getFlaskPickupSprite,
  getGraceSprite,
  getHawkTreeSprite,
  getHubStationSprite,
  getPlayerSprite,
  getShrineChestSprite,
  getSpiritHawkSprite,
  getSpiritSprite,
  getWeaponPedestalSprite,
} from './pixelSprites';
import {
  applyBoonToStats,
  applyEquippedRelics,
  applyGuardianSteelGuardToStamina,
  applyLevelUp,
  applyStatusBuildup,
  buildWeaponViewItem,
  canClaimAttackToken,
  canSpendStamina,
  checkArcHit,
  checkCircleOverlap,
  computeBagcraftBonus,
  computeBleedBurst,
  computeDamage,
  computeLevelUpCost,
  computeRestageEchoDamage,
  computeRingState,
  computeWeaponEffectiveAttack,
  computeWeaponUpgradeCost,
  createInitialPlayerStats,
  findSafeRespawnNearDeath,
  isPermadeathPhase,
  isPointInsideSafeRing,
  isSameClassWeaponPair,
  isValidNightfarerId,
  normalizeAngleDiff,
  resolveElementalCocktail,
  rollBoonChoices,
  rollBossRewardCards,
  shouldEnemyAggro,
  shouldEnemyLeash,
} from './rules';
import {
  ActiveBossHud,
  AllySpiritEntity,
  AllySpiritKind,
  BossRewardCard,
  BossRewardDrop,
  EnemyEntity,
  FastTravelTarget,
  GamePhase,
  GameScreenState,
  GroundWeaponPreview,
  HazardZone,
  HubStation,
  HudSnapshot,
  LostRunesDrop,
  MapMarkerSummary,
  NightfarerId,
  NightlordId,
  PlayerStats,
  ProjectileEntity,
  RelicBoon,
  RingState,
  RuinCamp,
  RunePickup,
  SceneMode,
  SiteOfGrace,
  SpiritHawkPerch,
  StatusKind,
  WeaponDef,
  WeaponInstance,
  WeaponViewItem,
  WorldLootNode,
  WorldObstacle,
} from './types';
import { generateLimveldWorld, generateRoundtableHold, makeEnemy } from './worldGen';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

interface SlashVfx {
  x: number;
  y: number;
  angle: number;
  reach: number;
  arc: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth?: number;
  powerstance?: boolean;
}

interface Afterimage {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  facingLeft: boolean;
}

interface LightningArcVfx {
  points: Array<{ x: number; y: number }>;
  life: number;
  maxLife: number;
  color: string;
}

interface FlightState {
  active: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
  destName: string;
}

const MAX_PARTICLES = 260;
const MAX_FLOATING_TEXTS = 56;

export class NightreignEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId = 0;
  private lastTimestamp = 0;
  private hudSyncTimer = 0;

  // Screen & State Machine
  private screenState: GameScreenState = 'title';
  private sceneMode: SceneMode = 'limveld';
  private classId: NightfarerId = 'wylder';
  private dayPhase: GamePhase = 'day1';
  private phaseElapsed = 0;
  private elapsedSeconds = 0;
  private ring: RingState = computeRingState('day1', 0);

  // Randomized Boss Regions & Dark Window Portal
  private night1Region = { id: 'arena_sanctuary', name: "Night's Sanctuary Plaza", x: SANCTUARY_X, y: SANCTUARY_Y };
  private night2Region = { id: 'arena_stormhill', name: 'Stormhill Colosseum', x: 6400, y: 3400 };
  private nightPortalActive = false;
  private nightPortalX = SANCTUARY_X;
  private nightPortalY = SANCTUARY_Y;

  // World
  private graces: SiteOfGrace[] = [];
  private hawkPerches: SpiritHawkPerch[] = [];
  private camps: RuinCamp[] = [];
  private lootNodes: WorldLootNode[] = [];
  private obstacles: WorldObstacle[] = [];
  private hubStations: HubStation[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private hazards: HazardZone[] = [];
  private pickups: RunePickup[] = [];
  private bossRewardDrops: BossRewardDrop[] = [];
  private nextEntityId = 1000;
  private totalWorldBosses = 120;
  private selectedNightlordId: NightlordId = 'gladius';
  private equippedRelicIds: string[] = [];

  // Player & Limited 3+3 Left/Right Weapons
  private playerX = SANCTUARY_X;
  private playerY = SANCTUARY_Y + 86;
  private playerVx = 0;
  private playerVy = 0;
  private playerRadius = 15;
  private aimAngle = -Math.PI / 2;
  private facingLeft = false;
  private walkDist = 0;
  private isRunning = false;
  private stats: PlayerStats = createInitialPlayerStats('wylder');
  private rightHandSlots: (WeaponInstance | null)[] = [null, null, null];
  private leftHandSlots: (WeaponInstance | null)[] = [null, null, null];
  private activeRightIndex = 0;
  private activeLeftIndex = 0;
  private smithingStones = 1;
  private nextWeaponUid = 1;
  private offhandCooldown = 0;
  private nearGraceRestored = false;
  private graceRestoreChimeCooldown = 0;
  private flight: FlightState = {
    active: false,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    progress: 0,
    duration: 2,
    destName: '',
  };

  // Combat / Movement Timers
  private attackTimer = 0;
  private attackDuration = 0;
  private attackCooldown = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private attackHitIds = new Set<number>();

  private rollTimer = 0;
  private rollCooldown = 0;
  private rollDirX = 0;
  private rollDirY = 0;
  private iframeTimer = 0;

  private skillCooldown = 0;
  private ultimateCharge = 35;
  private flaskAnimTimer = 0;
  private playerHitFlash = 0;
  private nightflameTickTimer = 0;

  // Buffers
  private rollBufferTimer = 0;
  private attackBufferTimer = 0;
  private rightAttackBufferTimer = 0;

  // Juice
  private hitstopTimer = 0;
  private trauma = 0;
  private squashX = 1;
  private squashY = 1;

  // Camera
  private camX = SANCTUARY_X;
  private camY = SANCTUARY_Y;
  private viewW = 960;
  private viewH = 600;

  // Progression
  private kills = 0;
  private bossesSlain = 0;
  private ownedBoons: RelicBoon[] = [];
  private boonChoices: RelicBoon[] = [];
  private bossRewardChoices: BossRewardCard[] = [];
  private bossRewardSourceName: string | null = null;
  private pendingBossDropId: string | null = null;
  private pendingCampId: string | null = null;
  private bannerText: string | null = null;
  private bannerSubtext: string | null = null;
  private bannerTimer = 0;
  private runSnapshot: HudSnapshot['runSnapshot'] = null;
  private defeatDelayTimer = 0;
  private pendingDeathIsReal = false;
  private lostRunes: LostRunesDrop | null = null;
  private bossSpawnedNight1 = false;
  private bossSpawnedNight2 = false;
  private bossSpawnedNightlord = false;
  private runSeedCounter = 2026;

  // Input
  private keysHeld = new Set<string>();
  private mouseClientX = 0;
  private mouseClientY = 0;
  private hasMouseMoved = false;
  private rightMouseDown = false;
  private leftMouseDown = false;
  private canvasBounds: DOMRect | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private terrainPattern: CanvasPattern | null = null;
  private abyssPattern: CanvasPattern | null = null;
  private lastHudKey = '';
  private needsStaticRender = true;
  private minimapFrame = 0;

  // Pooled FX
  private particles: Particle[] = [];
  private particleIdx = 0;
  private floatingTexts: FloatingText[] = [];
  private textIdx = 0;
  private slashes: SlashVfx[] = [];
  private afterimages: Afterimage[] = [];
  private phalanxAngle = 0;
  private phalanxSlots: boolean[] = [true, true, true, true];
  private phalanxWarmupTimer = 1.25;
  private phalanxRespawnTimer = 0;
  private phalanxFireDelay = 0;
  private lightningAuraTimer = 3.0;
  private frostAuraTimer = 0.85;
  private goldenVowCooldown = 0;
  private lightningArcs: LightningArcVfx[] = [];

  // Nightfarer Class-Specific States (All 10 Nightfarers)
  private sixthSenseReady = true;
  private stealthTimer = 0;
  private resolveStacks = 0;
  private resolveTimer = 0;
  private recluseResidues: Array<'flame' | 'lightning' | 'frost' | 'holy'> = [];
  private recluseFpGainCooldown = 0;
  private tenacityTimer = 0;
  private cursedSwordTimer = 0;
  private cursedSwordCharges = 0;
  private beastFormTimer = 0;
  private allySpirits: AllySpiritEntity[] = [];
  private nextSpiritKindIdx = 0;
  private immortalTimer = 0;
  private bagcraftTier = 0;
  private analyzeBuffTimer = 0;
  private tranceTimer = 0;
  private grappleDash: { targetX: number; targetY: number; timer: number } | null = null;
  private isCommunionSync = false;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff' });
    }
    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
      this.floatingTexts.push({ active: false, x: 0, y: 0, vy: 0, text: '', color: '#fff', life: 0, maxLife: 1, isCrit: false });
    }

    this.loadHubPreferences();
    this.enterRoundtableHold(this.classId, false);
    this.bindEvents();
    this.handleResize();
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private loadHubPreferences() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const savedClass = window.localStorage.getItem('nightreign_class_id');
      if (savedClass && isValidNightfarerId(savedClass)) {
        this.classId = savedClass;
      }
      const savedBoss = window.localStorage.getItem('nightreign_target_nightlord');
      if (savedBoss === 'gladius' || savedBoss === 'heolstor' || savedBoss === 'adel' || savedBoss === 'libra') {
        this.selectedNightlordId = savedBoss;
      }
      const savedRelicsRaw = window.localStorage.getItem('nightreign_equipped_relics');
      if (savedRelicsRaw) {
        const parsed = JSON.parse(savedRelicsRaw);
        if (Array.isArray(parsed)) {
          this.equippedRelicIds = parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_EQUIPPED_RELICS);
        }
      }
    } catch {
      // Ignore storage failures
    }
  }

  private saveHubPreferences() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem('nightreign_class_id', this.classId);
      window.localStorage.setItem('nightreign_target_nightlord', this.selectedNightlordId);
      window.localStorage.setItem('nightreign_equipped_relics', JSON.stringify(this.equippedRelicIds));
    } catch {
      // Ignore storage failures
    }
  }

  public setMinimapCanvas(el: HTMLCanvasElement | null) {
    this.minimapCanvas = el;
    if (el) this.renderMinimap();
  }

  public destroy() {
    cancelAnimationFrame(this.rafId);
    this.unbindEvents();
    this.resizeObserver?.disconnect();
  }

  public enterRoundtableHold(classId?: NightfarerId, fromUserGesture = true) {
    if (fromUserGesture) soundEngine.unlock();
    const chosenClass = classId ?? this.classId;
    this.classId = chosenClass;
    this.saveHubPreferences();

    const hold = generateRoundtableHold();
    this.sceneMode = 'roundtable_hold';
    this.screenState = 'playing';
    this.dayPhase = 'day1';
    this.phaseElapsed = 0;
    this.elapsedSeconds = 0;

    this.graces = hold.graces;
    this.hawkPerches = [];
    this.camps = [];
    this.lootNodes = [];
    this.obstacles = hold.obstacles;
    this.hubStations = hold.stations;
    this.enemies = hold.dummies;
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.bossRewardDrops = [];
    this.lostRunes = null;
    this.nightPortalActive = false;
    this.flight.active = false;
    this.runSnapshot = null;

    const mid = ROUNDTABLE_HOLD_SIZE / 2;
    this.ring = {
      centerX: mid,
      centerY: mid,
      currentRadius: ROUNDTABLE_HOLD_SIZE,
      targetRadius: ROUNDTABLE_HOLD_SIZE,
      phase: 'day1',
      phaseLabel: 'Roundtable Hold · Sanctuary',
      phaseTimeLeft: 0,
      nightflameDps: 0,
      isShrinking: false,
    };

    this.playerX = hold.playerSpawnX;
    this.playerY = hold.playerSpawnY;
    this.playerVx = 0;
    this.playerVy = 0;
    this.aimAngle = -Math.PI / 2;
    this.facingLeft = false;
    this.isRunning = false;
    this.camX = this.playerX;
    this.camY = this.playerY;

    this.applyLoadoutToPlayer(chosenClass, true);
    this.smithingStones = 3;
    this.ultimateCharge = 100;
    this.skillCooldown = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.iframeTimer = 0;
    this.flaskAnimTimer = 0;
    this.playerHitFlash = 0;
    this.defeatDelayTimer = 0;
    this.pendingDeathIsReal = false;

    for (const p of this.particles) p.active = false;
    for (const f of this.floatingTexts) f.active = false;
    this.slashes = [];
    this.afterimages = [];
    this.lightningArcs = [];
    this.phalanxAngle = 0;
    this.resetPhalanxSet(false);
    this.lightningAuraTimer = 3.0;
    this.frostAuraTimer = 0.85;
    this.goldenVowCooldown = 0;
    this.resetClassMechanicsState();

    this.clearInputs();
    this.showBanner('ROUNDTABLE HOLD', 'Prepare at the Relic Altar & Mirror · Approach the Table to Embark', 3.4);
    if (fromUserGesture) {
      soundEngine.playGraceRest();
    }
    this.syncBodyState();
    this.emitHud();
  }

  private applyLoadoutToPlayer(classId: NightfarerId, resetWeapons: boolean) {
    this.classId = classId;
    const base = createInitialPlayerStats(classId);
    const applied = applyEquippedRelics(base, this.equippedRelicIds);
    this.equippedRelicIds = applied.equippedIds;
    this.stats = applied.stats;
    this.ownedBoons = applied.boons;

    if (resetWeapons) {
      const cfg = NIGHTFARERS[classId];
      this.nextWeaponUid = 1;
      this.leftHandSlots = [
        { uid: `w_${this.nextWeaponUid++}`, defId: cfg.starterWeaponId, upgradeLevel: 0 },
        null,
        null,
      ];
      this.rightHandSlots = [
        { uid: `w_${this.nextWeaponUid++}`, defId: cfg.starterLeftWeaponId, upgradeLevel: 0 },
        null,
        null,
      ];
      this.activeRightIndex = 0;
      this.activeLeftIndex = 0;
    }

    if (this.stats.carianPhalanx) {
      this.resetPhalanxSet(false);
    }
  }

  private resetClassMechanicsState() {
    this.sixthSenseReady = true;
    this.stealthTimer = 0;
    this.resolveStacks = 0;
    this.resolveTimer = 0;
    this.recluseResidues = [];
    this.recluseFpGainCooldown = 0;
    this.tenacityTimer = 0;
    this.cursedSwordTimer = 0;
    this.cursedSwordCharges = 0;
    this.beastFormTimer = 0;
    this.allySpirits = [];
    this.nextSpiritKindIdx = 0;
    this.immortalTimer = 0;
    this.bagcraftTier = 0;
    this.analyzeBuffTimer = 0;
    this.tranceTimer = 0;
    this.grappleDash = null;
    this.isCommunionSync = false;
  }

  public setHubClass(classId: NightfarerId) {
    this.classId = classId;
    this.resetClassMechanicsState();
    this.applyLoadoutToPlayer(classId, true);
    this.saveHubPreferences();
    if (this.sceneMode === 'roundtable_hold') {
      this.ultimateCharge = 100;
      this.skillCooldown = 0;
      this.spawnBurst(this.playerX, this.playerY, NIGHTFARERS[classId].accentHex, 20, 120);
      this.showBanner(NIGHTFARERS[classId].name.toUpperCase(), `${NIGHTFARERS[classId].epithet} · ${NIGHTFARERS[classId].roleSummary}`, 2.4);
    }
    this.emitHud();
  }

  public toggleEquippedRelic(relicId: string) {
    const idx = this.equippedRelicIds.indexOf(relicId);
    if (idx >= 0) {
      this.equippedRelicIds = this.equippedRelicIds.filter((id) => id !== relicId);
    } else if (this.equippedRelicIds.length < MAX_EQUIPPED_RELICS) {
      this.equippedRelicIds = [...this.equippedRelicIds, relicId];
    } else {
      // Replace the oldest equipped slot if all 3 are full
      this.equippedRelicIds = [...this.equippedRelicIds.slice(1), relicId];
    }
    this.applyLoadoutToPlayer(this.classId, false);
    this.saveHubPreferences();
    this.spawnBurst(this.playerX, this.playerY, '#818cf8', 16, 100);
    this.emitHud();
  }

  public clearEquippedRelics() {
    this.equippedRelicIds = [];
    this.applyLoadoutToPlayer(this.classId, false);
    this.saveHubPreferences();
    this.emitHud();
  }

  public setSelectedNightlord(id: NightlordId) {
    this.selectedNightlordId = id;
    this.saveHubPreferences();
    this.emitHud();
  }

  public equipSparringWeapon(weaponId: string, hand: 'left' | 'right') {
    if (this.sceneMode !== 'roundtable_hold') return;
    if (!WEAPONS[weaponId]) return;
    const inst: WeaponInstance = {
      uid: `spar_${this.nextWeaponUid++}`,
      defId: weaponId,
      upgradeLevel: 0,
    };
    if (hand === 'left') {
      this.leftHandSlots[this.activeLeftIndex] = inst;
    } else {
      this.rightHandSlots[this.activeRightIndex] = inst;
    }
    soundEngine.playRunePickup();
    this.spawnBurst(this.playerX, this.playerY, WEAPONS[weaponId].accentColor, 14, 100);
    this.emitHud();
  }

  public closeHubModal() {
    if (
      this.screenState === 'expedition_table' ||
      this.screenState === 'class_select' ||
      this.screenState === 'relic_altar' ||
      this.screenState === 'sparring_arsenal'
    ) {
      this.screenState = 'playing';
      this.clearInputs();
      this.syncBodyState();
      this.emitHud();
    }
  }

  public launchExpeditionFromTable() {
    this.startNewRun(this.classId, true);
  }

  public startNewRun(classId: NightfarerId, fromUserGesture = true) {
    if (fromUserGesture) soundEngine.unlock();
    this.runSeedCounter = fromUserGesture ? ((Date.now() ^ (this.runSeedCounter * 31)) >>> 0) : 2026;
    const dropName = this.initWorld(classId, 'playing');
    const targetExp =
      NIGHTLORD_EXPEDITIONS.find((e) => e.id === this.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[0];
    this.showBanner(
      dropName.toUpperCase(),
      `Expedition: ${targetExp.codename} · Day I Zone: ${this.night1Region.name}`,
      4.2
    );
    this.syncBodyState();
    this.emitHud();
  }

  public setTitleClass(classId: NightfarerId) {
    this.classId = classId;
    this.applyLoadoutToPlayer(classId, false);
    this.saveHubPreferences();
    this.emitHud();
  }

  public returnToTitle() {
    this.initWorld(this.classId, 'title');
    this.syncBodyState();
    this.emitHud();
  }

  public togglePause() {
    if (this.screenState === 'playing') {
      this.screenState = 'paused';
      this.clearInputs();
      this.syncBodyState();
      this.emitHud();
    } else if (this.screenState === 'paused') {
      this.screenState = 'playing';
      this.clearInputs();
      this.syncBodyState();
      this.emitHud();
    }
  }

  public toggleMapOverlay() {
    if (this.screenState === 'playing') {
      this.screenState = 'map_overlay';
      this.clearInputs();
      this.syncBodyState();
      this.emitHud();
    } else if (this.screenState === 'map_overlay') {
      this.screenState = 'playing';
      this.clearInputs();
      this.syncBodyState();
      this.emitHud();
    }
  }

  public fastTravelWithHawk(targetId: string) {
    if (this.sceneMode !== 'limveld' || this.flight.active) return;
    const grace = this.graces.find((g) => g.id === targetId);
    const perch = this.hawkPerches.find((p) => p.id === targetId);
    const dest = grace || perch;
    if (!dest) return;

    const dist = Math.hypot(dest.x - this.playerX, dest.y - this.playerY);
    const duration = Math.max(1.3, Math.min(3.2, dist / 2400));

    this.flight = {
      active: true,
      startX: this.playerX,
      startY: this.playerY,
      targetX: dest.x,
      targetY: dest.y + 42,
      progress: 0,
      duration,
      destName: dest.name,
    };
    this.screenState = 'playing';
    this.clearInputs();
    soundEngine.playSkill();
    this.showBanner('SPECTRAL HAWK SUMMONED', `Soaring toward ${dest.name}`, 2.4);
    this.syncBodyState();
    this.emitHud();
  }

  public selectRightSlot(index: number) {
    if (index >= 0 && index < 3 && this.rightHandSlots[index]) {
      this.activeRightIndex = index;
      this.comboStep = 0;
      soundEngine.playRunePickup();
      this.emitHud();
    }
  }

  public selectLeftSlot(index: number) {
    if (index >= 0 && index < 3 && this.leftHandSlots[index]) {
      this.activeLeftIndex = index;
      soundEngine.playRunePickup();
      this.emitHud();
    }
  }

  public cycleRightSlot() {
    const occupied = [0, 1, 2].filter((i) => this.rightHandSlots[i] !== null);
    if (occupied.length === 0) return;
    const pos = occupied.indexOf(this.activeRightIndex);
    this.activeRightIndex = occupied[(pos + 1) % occupied.length];
    soundEngine.playRunePickup();
    this.emitHud();
  }

  public setActiveHandSlot(hand: 'right' | 'left', index: number) {
    if (hand === 'right') this.selectRightSlot(index);
    else this.selectLeftSlot(index);
  }

  public selectWeaponSlot(index: number) {
    if (index === 3) {
      this.cycleRightSlot();
    } else {
      this.selectLeftSlot(index);
    }
  }

  public swapWeaponSlots(fromHand: 'right' | 'left', fromIdx: number, toHand: 'right' | 'left', toIdx: number) {
    if (fromIdx < 0 || fromIdx > 2 || toIdx < 0 || toIdx > 2) return;
    if (fromHand === toHand && fromIdx === toIdx) return;

    const srcArr = fromHand === 'right' ? this.rightHandSlots : this.leftHandSlots;
    const dstArr = toHand === 'right' ? this.rightHandSlots : this.leftHandSlots;
    const srcItem = srcArr[fromIdx];
    const dstItem = dstArr[toIdx];
    if (!srcItem && !dstItem) return;

    // Never allow Left Hand (Primary LMB) to become completely empty if no other Left Hand weapon exists
    if (fromHand === 'left' && toHand === 'right' && !dstItem) {
      const otherLeft = this.leftHandSlots.some((w, i) => i !== fromIdx && w !== null);
      if (!otherLeft) return;
    }

    srcArr[fromIdx] = dstItem;
    dstArr[toIdx] = srcItem;

    if (!this.leftHandSlots[this.activeLeftIndex]) {
      const firstL = this.leftHandSlots.findIndex((w) => w !== null);
      if (firstL >= 0) this.activeLeftIndex = firstL;
    }
    if (!this.rightHandSlots[this.activeRightIndex]) {
      const firstR = this.rightHandSlots.findIndex((w) => w !== null);
      this.activeRightIndex = firstR >= 0 ? firstR : 0;
    }

    soundEngine.playRunePickup();
    this.emitHud();
  }

  public strengthenWeaponSlot(hand: 'right' | 'left', index: number): boolean {
    if (index < 0 || index > 2) return false;
    const arr = hand === 'right' ? this.rightHandSlots : this.leftHandSlots;
    const inst = arr[index];
    if (!inst || inst.upgradeLevel >= 3) return false;
    const def = WEAPONS[inst.defId];
    if (!def) return false;

    if (this.smithingStones > 0) {
      this.smithingStones -= 1;
      inst.upgradeLevel += 1;
    } else {
      const cost = computeWeaponUpgradeCost(def.rarity, inst.upgradeLevel);
      if (this.stats.runes < cost) return false;
      this.stats.runes -= cost;
      inst.upgradeLevel += 1;
    }

    soundEngine.playGraceRest();
    this.spawnBurst(this.playerX, this.playerY, RARITY_COLORS[def.rarity].border, 16, 120);
    this.emitHud();
    return true;
  }

  public discardWeaponSlot(hand: 'right' | 'left', index: number): boolean {
    if (index < 0 || index > 2) return false;
    const arr = hand === 'right' ? this.rightHandSlots : this.leftHandSlots;
    const inst = arr[index];
    if (!inst) return false;

    const totalCarried =
      this.rightHandSlots.filter(Boolean).length + this.leftHandSlots.filter(Boolean).length;
    if (totalCarried <= 1) return false;

    // Ensure at least one Left-Hand weapon stays or promote a Right-Hand one
    arr[index] = null;
    if (!this.leftHandSlots.some(Boolean)) {
      const promoteIdx = this.rightHandSlots.findIndex((w) => w !== null);
      if (promoteIdx >= 0) {
        this.leftHandSlots[0] = this.rightHandSlots[promoteIdx];
        this.rightHandSlots[promoteIdx] = null;
        this.activeLeftIndex = 0;
      }
    }
    if (!this.leftHandSlots[this.activeLeftIndex]) {
      const firstL = this.leftHandSlots.findIndex((w) => w !== null);
      if (firstL >= 0) this.activeLeftIndex = firstL;
    }
    if (!this.rightHandSlots[this.activeRightIndex]) {
      const firstR = this.rightHandSlots.findIndex((w) => w !== null);
      this.activeRightIndex = firstR >= 0 ? firstR : 0;
    }

    const salvage = 45 + inst.upgradeLevel * 65;
    this.stats.runes += salvage;
    soundEngine.playRunePickup();
    this.emitHud();
    return true;
  }

  public dropWeaponSlot(hand: 'right' | 'left', index: number): boolean {
    if (index < 0 || index > 2) return false;
    const arr = hand === 'right' ? this.rightHandSlots : this.leftHandSlots;
    const inst = arr[index];
    if (!inst) return false;

    const totalCarried =
      this.rightHandSlots.filter(Boolean).length + this.leftHandSlots.filter(Boolean).length;
    if (totalCarried <= 1) return false;

    const def = WEAPONS[inst.defId];
    if (!def) return false;

    arr[index] = null;
    if (!this.leftHandSlots.some(Boolean)) {
      const promoteIdx = this.rightHandSlots.findIndex((w) => w !== null);
      if (promoteIdx >= 0) {
        this.leftHandSlots[0] = this.rightHandSlots[promoteIdx];
        this.rightHandSlots[promoteIdx] = null;
        this.activeLeftIndex = 0;
      }
    }
    if (!this.leftHandSlots[this.activeLeftIndex]) {
      const firstL = this.leftHandSlots.findIndex((w) => w !== null);
      if (firstL >= 0) this.activeLeftIndex = firstL;
    }
    if (!this.rightHandSlots[this.activeRightIndex]) {
      const firstR = this.rightHandSlots.findIndex((w) => w !== null);
      this.activeRightIndex = firstR >= 0 ? firstR : 0;
    }

    const activeDrops = this.lootNodes.filter((n) => !n.collected && n.kind === 'dropped_weapon').length;
    const angleOffset = (activeDrops % 6) * (Math.PI / 3);
    const dropDist = 36 + (activeDrops % 2) * 14;
    const dropX = this.playerX + Math.cos(angleOffset) * dropDist;
    const dropY = this.playerY + Math.sin(angleOffset) * dropDist;
    const upgradeSuffix = inst.upgradeLevel > 0 ? ` +${inst.upgradeLevel}` : '';

    this.lootNodes.push({
      id: `drop_${this.nextEntityId++}`,
      x: dropX,
      y: dropY,
      kind: 'dropped_weapon',
      weaponId: inst.defId,
      upgradeLevel: inst.upgradeLevel,
      collected: false,
      label: `${def.name}${upgradeSuffix} (${RARITY_COLORS[def.rarity].label})`,
    });

    soundEngine.playRunePickup();
    this.spawnBurst(dropX, dropY, RARITY_COLORS[def.rarity].border, 14, 90);
    this.emitHud();
    return true;
  }

  public toggleMute(): boolean {
    const m = soundEngine.toggleMute();
    this.emitHud();
    return m;
  }

  public selectBoon(boonId: string) {
    if (this.screenState !== 'boon_draft') return;
    const chosen = this.boonChoices.find((b) => b.id === boonId);
    if (!chosen) return;
    this.ownedBoons = [...this.ownedBoons, chosen];
    this.stats = applyBoonToStats(this.stats, chosen.id);
    if (chosen.id === 'carian_phalanx') {
      this.resetPhalanxSet(true);
    }
    if (this.pendingCampId) {
      const camp = this.camps.find((c) => c.id === this.pendingCampId);
      if (camp) camp.boonClaimed = true;
    }
    this.pendingCampId = null;
    this.boonChoices = [];
    this.screenState = 'playing';
    soundEngine.playGraceRest();
    this.showBanner(chosen.name.toUpperCase(), chosen.effectText, 2.8);
    this.clearInputs();
    this.syncBodyState();
    this.emitHud();
  }

  public selectBossRewardCard(cardId: string) {
    if (this.screenState !== 'boss_reward_draft') return;
    const chosen = this.bossRewardChoices.find((c) => c.id === cardId);
    if (!chosen) return;

    if (this.pendingBossDropId) {
      this.bossRewardDrops = this.bossRewardDrops.filter((d) => d.id !== this.pendingBossDropId);
    }
    this.pendingBossDropId = null;
    this.bossRewardChoices = [];
    this.bossRewardSourceName = null;
    this.screenState = 'playing';

    if (chosen.kind === 'weapon' && chosen.weaponId) {
      this.grantWeapon(chosen.weaponId);
    } else if (chosen.kind === 'boon' && chosen.boonId) {
      const boonObj: RelicBoon = {
        id: chosen.boonId,
        name: chosen.title,
        category: 'offense',
        effectText: chosen.description,
        accentColor: chosen.accentColor,
      };
      this.ownedBoons = [...this.ownedBoons, boonObj];
      this.stats = applyBoonToStats(this.stats, chosen.boonId);
      if (chosen.boonId === 'carian_phalanx') {
        this.resetPhalanxSet(true);
      }
      soundEngine.playGraceRest();
      this.spawnBurst(this.playerX, this.playerY, chosen.accentColor, 20, 140);
      this.showBanner(chosen.title.toUpperCase(), chosen.description, 3.0);
    } else if (chosen.kind === 'blessing') {
      if (chosen.blessingKind === 'stones') {
        this.smithingStones += 2;
        this.stats.runes += 350;
      } else if (chosen.blessingKind === 'flask') {
        this.stats.maxFlasks += 1;
        this.stats.flasks = this.stats.maxFlasks;
        this.stats.flaskHeal += 25;
      } else {
        this.stats.maxHp += 28;
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 28);
        this.stats.ghostHp = this.stats.hp;
        this.stats.maxFp += 12;
        this.stats.fp = Math.min(this.stats.maxFp, this.stats.fp + 12);
        this.stats.baseDamage += 6;
      }
      soundEngine.playGraceRest();
      this.spawnBurst(this.playerX, this.playerY, chosen.accentColor, 22, 150);
      this.showBanner(chosen.title.toUpperCase(), chosen.description, 3.0);
    }

    this.clearInputs();
    this.syncBodyState();
    this.emitHud();
  }

  public levelUpAtGrace() {
    if (this.screenState !== 'grace_menu') return;
    const next = applyLevelUp(this.stats);
    if (!next) return;
    this.stats = next;
    soundEngine.playGraceRest();
    this.spawnBurst(this.playerX, this.playerY, '#facc15', 18, 120);
    this.emitHud();
  }

  public closeGraceMenu() {
    if (this.screenState !== 'grace_menu') return;
    this.screenState = 'playing';
    this.clearInputs();
    this.syncBodyState();
    this.emitHud();
  }

  public triggerSkillAction() {
    if (this.screenState === 'playing' && !this.flight.active) this.performSkill();
  }

  public triggerUltimateAction() {
    if (this.screenState === 'playing' && !this.flight.active) this.performUltimate();
  }

  public triggerOffhandAction() {
    if (this.screenState === 'playing' && !this.flight.active) this.performOffhandAction();
  }

  public triggerFlaskAction() {
    if (this.screenState === 'playing' && !this.flight.active) this.drinkFlask();
  }

  public triggerInteractAction() {
    if (this.screenState === 'playing' && !this.flight.active) this.tryInteract();
  }

  private getActiveLeftPair(): { inst: WeaponInstance; def: WeaponDef } {
    const inst =
      this.leftHandSlots[this.activeLeftIndex] ||
      this.leftHandSlots.find((w): w is WeaponInstance => w !== null) || {
        uid: 'fallback_l',
        defId: NIGHTFARERS[this.classId].starterWeaponId,
        upgradeLevel: 0,
      };
    const def = WEAPONS[inst.defId] || WEAPONS[NIGHTFARERS[this.classId].starterWeaponId];
    return { inst, def };
  }

  private getActiveRightPair(): { inst: WeaponInstance; def: WeaponDef } | null {
    const inst = this.rightHandSlots[this.activeRightIndex];
    if (!inst) return null;
    const def = WEAPONS[inst.defId];
    if (!def) return null;
    return { inst, def };
  }

  private getActiveWeapon(): WeaponDef {
    return this.getActiveLeftPair().def;
  }

  private isPowerstancingNow(): boolean {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    if (!right) return false;
    return !left.def.isShield && !right.def.isShield && !left.def.rangedBolt && !right.def.rangedBolt;
  }

  private isSameClassPowerstanceNow(): boolean {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    return isSameClassWeaponPair(left.def, right?.def);
  }

  private getTotalGuardReductionPct(): number {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    let bonus = 0;
    if (this.classId === 'guardian' && this.hazards.some((h) => h.kind === 'guardian_ward' && Math.hypot(h.x - this.playerX, h.y - this.playerY) <= h.radius)) {
      bonus += 0.35;
    }
    if (this.beastFormTimer > 0) bonus += 0.35;
    if (this.analyzeBuffTimer > 0) bonus += 0.22;
    if (this.tranceTimer > 0) bonus += 0.2;
    const sum = this.stats.damageReduction + (left.def.guardBonus ?? 0) + (right?.def.guardBonus ?? 0) + bonus;
    return Math.min(0.8, sum);
  }

  private getTotalCritChance(): number {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    const stealthCrit = this.stealthTimer > 0 ? 1 : 0;
    return Math.min(1, this.stats.critChance + (left.def.critBonus ?? 0) + (right?.def.critBonus ?? 0) + stealthCrit);
  }

  private getTotalLifestealOnHit(): number {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    return (left.def.lifestealHit ?? 0) + (right?.def.lifestealHit ?? 0);
  }

  private getTotalFpRegenBonus(): number {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    return (left.def.fpRegenBonus ?? 0) + (right?.def.fpRegenBonus ?? 0);
  }

  private getEffectiveAttackPower(): number {
    const left = this.getActiveLeftPair();
    const right = this.getActiveRightPair();
    let total = computeWeaponEffectiveAttack(this.stats.baseDamage, left.def, left.inst.upgradeLevel);
    if (this.isPowerstancingNow() && right) {
      total += Math.round(computeWeaponEffectiveAttack(this.stats.baseDamage, right.def, right.inst.upgradeLevel) * 0.38);
    }
    let mult = 1;
    if (this.resolveStacks > 0) mult += this.resolveStacks * 0.12;
    if (this.tenacityTimer > 0) mult += 0.25;
    if (this.beastFormTimer > 0) mult += 0.3;
    if (this.analyzeBuffTimer > 0) mult += 0.22;
    if (this.classId === 'scholar' && this.bagcraftTier > 0) {
      mult += computeBagcraftBonus(this.bagcraftTier, this.stats.flaskHeal).dmgBonusPct / 100;
    }
    if (this.hazards.some((h) => h.kind === 'totem_stela' && Math.hypot(h.x - this.playerX, h.y - this.playerY) <= 175)) {
      mult += 0.25;
    }
    return Math.round(total * mult);
  }

  private getActiveWorldSize(): number {
    if (this.sceneMode === 'roundtable_hold') return ROUNDTABLE_HOLD_SIZE;
    return this.sceneMode === 'nightlord_arena' ? NIGHTLORD_ARENA_SIZE : WORLD_SIZE;
  }

  private initWorld(classId: NightfarerId, state: GameScreenState): string {
    this.classId = classId;
    this.screenState = state;
    this.sceneMode = 'limveld';
    this.dayPhase = 'day1';
    this.phaseElapsed = 0;
    this.elapsedSeconds = 0;

    const world = generateLimveldWorld(this.runSeedCounter);
    this.graces = world.graces;
    this.hawkPerches = world.hawkPerches;
    this.camps = world.camps;
    this.lootNodes = world.lootNodes;
    this.obstacles = world.obstacles;
    this.hubStations = [];
    this.enemies = world.enemies;
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.bossRewardDrops = [];
    this.night1Region = world.night1Region;
    this.night2Region = world.night2Region;
    this.totalWorldBosses = world.totalWorldBosses + 3;

    this.ring = computeRingState('day1', 0, this.night1Region.x, this.night1Region.y);
    this.nightPortalActive = false;
    this.nightPortalX = this.night2Region.x;
    this.nightPortalY = this.night2Region.y;

    this.playerX = world.playerSpawnX;
    this.playerY = world.playerSpawnY;
    this.playerVx = 0;
    this.playerVy = 0;
    this.aimAngle = -Math.PI / 2;
    this.facingLeft = false;
    this.isRunning = false;
    this.camX = this.playerX;
    this.camY = this.playerY;
    this.flight.active = false;

    this.applyLoadoutToPlayer(classId, true);
    this.smithingStones = 1;
    this.offhandCooldown = 0;
    this.nearGraceRestored = false;
    this.graceRestoreChimeCooldown = 0;

    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.comboStep = 0;
    this.rollTimer = 0;
    this.rollCooldown = 0;
    this.iframeTimer = 0;
    this.skillCooldown = 0;
    this.ultimateCharge = 35;
    this.flaskAnimTimer = 0;
    this.playerHitFlash = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.squashX = 1;
    this.squashY = 1;

    this.kills = 0;
    this.bossesSlain = 0;
    this.boonChoices = [];
    this.bossRewardChoices = [];
    this.bossRewardSourceName = null;
    this.pendingBossDropId = null;
    this.pendingCampId = null;
    this.runSnapshot = null;
    this.defeatDelayTimer = 0;
    this.pendingDeathIsReal = false;
    this.lostRunes = null;
    this.bossSpawnedNight1 = false;
    this.bossSpawnedNight2 = false;
    this.bossSpawnedNightlord = false;
    this.bannerText = null;
    this.bannerSubtext = null;
    this.bannerTimer = 0;

    for (const p of this.particles) p.active = false;
    for (const f of this.floatingTexts) f.active = false;
    this.slashes = [];
    this.afterimages = [];
    this.lightningArcs = [];
    this.phalanxAngle = 0;
    this.resetPhalanxSet(false);
    this.lightningAuraTimer = 3.0;
    this.frostAuraTimer = 0.85;
    this.goldenVowCooldown = 0;
    this.resetClassMechanicsState();
    this.clearInputs();
    this.syncBodyState();
    return world.dropSiteName;
  }

  private enterNightlordArenaScene() {
    this.sceneMode = 'nightlord_arena';
    this.dayPhase = 'nightlord';
    this.phaseElapsed = 0;
    this.nightPortalActive = false;
    this.flight.active = false;

    const mid = NIGHTLORD_ARENA_SIZE / 2;
    this.ring = computeRingState('nightlord', 0, mid, mid);

    // Clear Limveld scene entities and construct the Astral Abyss Boss Scene
    this.camps = [];
    this.hawkPerches = [];
    this.lootNodes = [];
    this.projectiles = [];
    this.hazards = [];
    this.pickups = [];
    this.bossRewardDrops = [];
    this.lostRunes = null;

    this.graces = [
      {
        id: 'grace_astral_threshold',
        x: mid,
        y: mid + 520,
        name: 'Spirit Shelter Grace',
        region: 'Astral Abyss',
        discovered: true,
      },
    ];

    this.obstacles = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      this.obstacles.push({
        id: `abyss_pillar_${i}`,
        x: Math.round(mid + Math.cos(ang) * 430),
        y: Math.round(mid + Math.sin(ang) * 430),
        radius: 28,
        kind: 'crystal',
      });
    }

    this.playerX = mid;
    this.playerY = mid + 340;
    this.camX = this.playerX;
    this.camY = this.playerY;

    // Replenish player vitals on entering the Dark Window sanctuary
    this.stats.hp = this.stats.maxHp;
    this.stats.ghostHp = this.stats.maxHp;
    this.stats.fp = this.stats.maxFp;
    this.stats.stamina = this.stats.maxStamina;
    this.stats.flasks = this.stats.maxFlasks;

    // Spawn Selected Nightlord Super Boss!
    const targetExp =
      NIGHTLORD_EXPEDITIONS.find((e) => e.id === this.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[1];
    const superBoss = makeEnemy(targetExp.id, mid, mid - 180, undefined, 1, undefined, targetExp.bossName, targetExp.subtitle);
    superBoss.isSuperBoss = true;
    superBoss.hp = targetExp.hp;
    superBoss.maxHp = targetExp.hp;
    this.enemies = [superBoss];
    this.bossSpawnedNightlord = true;

    this.lightningArcs = [];
    soundEngine.playBossAwaken();
    this.trauma = 0.85;
    this.showBanner('THE DARK WINDOW', `${targetExp.bossName} awaits in the Astral Abyss`, 4.8);
    this.spawnBurst(this.playerX, this.playerY, '#818cf8', 36, 190);
    this.emitHud();
  }

  private syncBodyState() {
    this.needsStaticRender = true;
    if (typeof document === 'undefined') return;
    let bodyState = 'playing';
    if (this.screenState === 'title') bodyState = 'title';
    else if (
      this.screenState === 'paused' ||
      this.screenState === 'boon_draft' ||
      this.screenState === 'boss_reward_draft' ||
      this.screenState === 'grace_menu' ||
      this.screenState === 'map_overlay' ||
      this.screenState === 'expedition_table' ||
      this.screenState === 'class_select' ||
      this.screenState === 'relic_altar' ||
      this.screenState === 'sparring_arsenal'
    ) {
      bodyState = 'paused';
    } else if (this.screenState === 'victory' || this.screenState === 'defeat') {
      bodyState = 'gameover';
    }
    document.body.dataset.state = bodyState;
  }

  private clearInputs() {
    this.keysHeld.clear();
    this.rightMouseDown = false;
    this.leftMouseDown = false;
    this.rollBufferTimer = 0;
    this.attackBufferTimer = 0;
    this.rightAttackBufferTimer = 0;
  }

  private handleResize = () => {
    const rect = this.canvas.getBoundingClientRect();
    const pixelScale = 1.5;
    const w = Math.max(320, Math.round(rect.width / pixelScale));
    const h = Math.max(240, Math.round(rect.height / pixelScale));
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.canvasBounds = rect;
    this.needsStaticRender = true;
  };

  private screenToWorld(clientX: number, clientY: number) {
    const rect = this.canvasBounds || this.canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * this.viewW;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * this.viewH;
    return {
      x: this.camX - this.viewW / 2 + sx,
      y: this.camY - this.viewH / 2 + sy,
    };
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    soundEngine.unlock();

    if (this.screenState === 'title') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        this.enterRoundtableHold(this.classId);
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (e.code === 'Tab' || e.code === 'KeyN') {
      if (this.sceneMode !== 'roundtable_hold' && (this.screenState === 'playing' || this.screenState === 'map_overlay')) {
        e.preventDefault();
        this.toggleMapOverlay();
      }
      return;
    }

    if (
      this.screenState === 'expedition_table' ||
      this.screenState === 'class_select' ||
      this.screenState === 'relic_altar' ||
      this.screenState === 'sparring_arsenal'
    ) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeHubModal();
      }
      return;
    }

    if (this.screenState === 'grace_menu') {
      if (e.code === 'KeyF' || e.code === 'Enter') {
        e.preventDefault();
        this.levelUpAtGrace();
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.closeGraceMenu();
        return;
      }
      return;
    }

    if (this.screenState === 'boss_reward_draft') {
      if (e.code === 'Digit1' && this.bossRewardChoices[0]) {
        this.selectBossRewardCard(this.bossRewardChoices[0].id);
      } else if (e.code === 'Digit2' && this.bossRewardChoices[1]) {
        this.selectBossRewardCard(this.bossRewardChoices[1].id);
      } else if (e.code === 'Digit3' && this.bossRewardChoices[2]) {
        this.selectBossRewardCard(this.bossRewardChoices[2].id);
      }
      return;
    }

    if (this.screenState === 'boon_draft') {
      if (e.code === 'Digit1' && this.boonChoices[0]) {
        this.selectBoon(this.boonChoices[0].id);
      } else if (e.code === 'Digit2' && this.boonChoices[1]) {
        this.selectBoon(this.boonChoices[1].id);
      } else if (e.code === 'Digit3' && this.boonChoices[2]) {
        this.selectBoon(this.boonChoices[2].id);
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.screenState === 'map_overlay') {
        e.preventDefault();
        this.toggleMapOverlay();
        return;
      }
      if (this.screenState === 'playing' || this.screenState === 'paused') {
        e.preventDefault();
        this.togglePause();
        return;
      }
    }

    if (this.screenState !== 'playing' || this.flight.active) return;

    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();
      this.isRunning = !this.isRunning;
      this.emitHud();
      return;
    }

    if (e.code === 'Digit1') {
      this.drinkFlask();
      return;
    }

    this.keysHeld.add(e.code);

    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.rollBufferTimer = 0.13;
    } else if (e.code === 'KeyJ') {
      this.attackBufferTimer = 0.13;
    } else if (e.code === 'KeyC') {
      this.rightAttackBufferTimer = 0.13;
    } else if (e.code === 'KeyE') {
      this.performSkill();
    } else if (e.code === 'KeyR') {
      this.performUltimate();
    } else if (e.code === 'KeyF') {
      this.tryInteract();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.hasMouseMoved = true;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.screenState !== 'playing' || this.flight.active) return;
    if (e.target !== this.canvas) return;
    soundEngine.unlock();
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    this.hasMouseMoved = true;

    if (e.button === 0) {
      this.leftMouseDown = true;
      this.attackBufferTimer = 0.13;
    } else if (e.button === 2) {
      e.preventDefault();
      this.rightMouseDown = true;
      this.rightAttackBufferTimer = 0.13;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) this.rightMouseDown = false;
    if (e.button === 0) this.leftMouseDown = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.screenState === 'playing' || e.target === this.canvas) e.preventDefault();
  };

  private onBlur = () => {
    this.clearInputs();
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.clearInputs();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('resize', this.handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.canvas);
    }
  }

  private unbindEvents() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.handleResize);
  }

  private loop = (now: number) => {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.screenState === 'playing') {
      this.updateVisualTimers(dt);
      if (this.defeatDelayTimer > 0) {
        this.defeatDelayTimer -= dt;
        if (this.defeatDelayTimer <= 0) {
          if (this.pendingDeathIsReal) {
            this.finalizeOutcome(false);
          } else {
            this.respawnNearDeath();
          }
        }
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateSimulation(dt);
      }
      this.render();
      this.needsStaticRender = false;
    } else if (this.needsStaticRender) {
      this.render();
      this.needsStaticRender = false;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateVisualTimers(dt: number) {
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.2);
    if (this.playerHitFlash > 0) this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
    if (this.graceRestoreChimeCooldown > 0) this.graceRestoreChimeCooldown = Math.max(0, this.graceRestoreChimeCooldown - dt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.bannerSubtext = null;
      }
    }

    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    if (this.stats.ghostHp > this.stats.hp) {
      this.stats.ghostHp = Math.max(this.stats.hp, this.stats.ghostHp - dt * 36);
    } else {
      this.stats.ghostHp = this.stats.hp;
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    for (const f of this.floatingTexts) {
      if (!f.active) continue;
      f.y += f.vy * dt;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }
  }

  private updateSimulation(dt: number) {
    this.elapsedSeconds += dt;
    this.phaseElapsed += dt;

    this.updateDayNightProgression();

    if (this.flight.active) {
      this.updateSpiritHawkFlight(dt);
    } else {
      if (this.hasMouseMoved) {
        const worldMouse = this.screenToWorld(this.mouseClientX, this.mouseClientY);
        this.aimAngle = Math.atan2(worldMouse.y - this.playerY, worldMouse.x - this.playerX);
        this.facingLeft = Math.cos(this.aimAngle) < 0;
      }
      this.updatePlayer(dt);
      this.updatePassives(dt);
    }

    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    if (this.sceneMode === 'limveld') {
      this.checkCampClears();
    }

    const lookAheadX = this.flight.active ? 0 : Math.cos(this.aimAngle) * 24;
    const lookAheadY = this.flight.active ? 0 : Math.sin(this.aimAngle) * 24;
    this.camX += (this.playerX + lookAheadX - this.camX) * Math.min(1, dt * 8.5);
    this.camY += (this.playerY + lookAheadY - this.camY) * Math.min(1, dt * 8.5);
  }

  private updateSpiritHawkFlight(dt: number) {
    this.flight.progress += dt / Math.max(0.5, this.flight.duration);
    const t = Math.min(1, this.flight.progress);
    // Smooth easeInOutQuad
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    this.playerX = this.flight.startX + (this.flight.targetX - this.flight.startX) * ease;
    this.playerY = this.flight.startY + (this.flight.targetY - this.flight.startY) * ease;
    this.facingLeft = this.flight.targetX < this.flight.startX;
    this.iframeTimer = 0.25;

    if (Math.random() < 0.6) {
      this.spawnBurst(this.playerX, this.playerY + 12, '#7dd3fc', 1, 70);
    }

    if (t >= 1) {
      this.flight.active = false;
      this.spawnBurst(this.playerX, this.playerY, '#38bdf8', 18, 120);
      this.showBanner('ARRIVED', this.flight.destName, 2.0);
    }
  }

  private updateDayNightProgression() {
    if (this.sceneMode === 'roundtable_hold') {
      return;
    }
    if (this.sceneMode === 'nightlord_arena') {
      const mid = NIGHTLORD_ARENA_SIZE / 2;
      this.ring = computeRingState('nightlord', this.phaseElapsed, mid, mid);
      return;
    }

    const activeRegion =
      this.dayPhase === 'day1' || this.dayPhase === 'night1' ? this.night1Region : this.night2Region;

    this.ring = computeRingState(this.dayPhase, this.phaseElapsed, activeRegion.x, activeRegion.y);

    if (this.dayPhase === 'day1' && this.ring.phaseTimeLeft <= 0) {
      this.dayPhase = 'night1';
      this.phaseElapsed = 0;
      this.ring = computeRingState('night1', 0, this.night1Region.x, this.night1Region.y);
      if (!this.bossSpawnedNight1) {
        this.bossSpawnedNight1 = true;
        const margit = makeEnemy('margit', this.night1Region.x, this.night1Region.y - 140);
        this.enemies.push(margit);
        soundEngine.playBossAwaken();
        this.trauma = 0.55;
        this.showBanner('NIGHT I FELL', `Margit manifests at ${this.night1Region.name}!`, 4.2);
      }
    } else if (this.dayPhase === 'day2' && this.ring.phaseTimeLeft <= 0) {
      this.dayPhase = 'night2';
      this.phaseElapsed = 0;
      this.ring = computeRingState('night2', 0, this.night2Region.x, this.night2Region.y);
      if (!this.bossSpawnedNight2) {
        this.bossSpawnedNight2 = true;
        const morgott = makeEnemy('morgott', this.night2Region.x, this.night2Region.y - 160);
        this.enemies.push(morgott);
        soundEngine.playBossAwaken();
        this.trauma = 0.68;
        this.showBanner('NIGHT II CRUCIBLE', `Morgott, Grace-Given Shade rises at ${this.night2Region.name}!`, 4.4);
      }
    }
  }

  private updatePlayer(dt: number) {
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.offhandCooldown > 0) this.offhandCooldown = Math.max(0, this.offhandCooldown - dt);
    if (this.rollCooldown > 0) this.rollCooldown = Math.max(0, this.rollCooldown - dt);
    if (this.iframeTimer > 0) this.iframeTimer = Math.max(0, this.iframeTimer - dt);
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.flaskAnimTimer > 0) this.flaskAnimTimer = Math.max(0, this.flaskAnimTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.rollBufferTimer > 0) this.rollBufferTimer -= dt;
    if (this.attackBufferTimer > 0) this.attackBufferTimer -= dt;
    if (this.rightAttackBufferTimer > 0) this.rightAttackBufferTimer -= dt;
    if (this.leftMouseDown && this.attackCooldown <= 0 && this.attackTimer <= 0) {
      this.attackBufferTimer = 0.08;
    }
    if (this.rightMouseDown && this.offhandCooldown <= 0 && this.rollTimer <= 0) {
      this.rightAttackBufferTimer = 0.08;
    }

    if (this.rollTimer <= 0 && this.attackTimer <= 0) {
      const stamRate = 34 * this.stats.staminaRegenMult;
      this.stats.stamina = Math.min(this.stats.maxStamina, this.stats.stamina + stamRate * dt);
    }
    const baseFpRegen = this.ownedBoons.some((b) => b.id === 'starlight_crest') ? 3.8 : 1.5;
    const fpRegen = baseFpRegen + this.getTotalFpRegenBonus();
    this.stats.fp = Math.min(this.stats.maxFp, this.stats.fp + fpRegen * dt);

    // Near Site of Grace: Auto-discover AND replenish HP, FP, Stamina & Flasks to full!
    let inGraceAura = false;
    for (const g of this.graces) {
      if (Math.hypot(g.x - this.playerX, g.y - this.playerY) < 110) {
        inGraceAura = true;
        if (!g.discovered) {
          g.discovered = true;
          this.showBanner('SITE OF GRACE DISCOVERED', `${g.name} · Vitals Restored`, 2.4);
        }
        const neededRestore =
          this.stats.hp < this.stats.maxHp ||
          this.stats.fp < this.stats.maxFp ||
          this.stats.flasks < this.stats.maxFlasks;
        this.stats.hp = this.stats.maxHp;
        this.stats.ghostHp = this.stats.maxHp;
        this.stats.fp = this.stats.maxFp;
        this.stats.stamina = this.stats.maxStamina;
        this.stats.flasks = this.stats.maxFlasks;
        if (neededRestore && this.graceRestoreChimeCooldown <= 0) {
          this.graceRestoreChimeCooldown = 1.6;
          soundEngine.playGraceRest();
          this.spawnBurst(g.x, g.y, '#fde047', 14, 90);
          this.spawnFloatingText(this.playerX, this.playerY - 26, 'GRACE RESTORED', '#fde047', false);
        }
        break;
      }
    }
    this.nearGraceRestored = inGraceAura;

    // Entering the Dark Window Portal transitions cleanly into the Nightlord Super Boss scene!
    if (this.nightPortalActive && Math.hypot(this.nightPortalX - this.playerX, this.nightPortalY - this.playerY) < 56) {
      this.enterNightlordArenaScene();
      return;
    }

    // Ground props & drops (weapons, pedestals, and Sacred Flask Seeds) are collected via [F] interaction

    // Night's Tide damage outside ring
    if (this.sceneMode !== 'roundtable_hold' && !isPointInsideSafeRing(this.playerX, this.playerY, this.ring)) {
      this.nightflameTickTimer += dt;
      if (this.nightflameTickTimer >= 0.65) {
        this.nightflameTickTimer = 0;
        const dmg = Math.round(this.ring.nightflameDps * 0.65);
        this.applyPlayerDamage(dmg, true);
        this.spawnBurst(this.playerX, this.playerY, '#6366f1', 6, 60);
      }
    } else {
      this.nightflameTickTimer = 0;
    }

    // Movement vector
    let ix = 0;
    let iy = 0;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    const len = Math.hypot(ix, iy);
    if (len > 0) {
      ix /= len;
      iy /= len;
      if (!this.hasMouseMoved) {
        this.aimAngle = Math.atan2(iy, ix);
        this.facingLeft = ix < 0;
      }
    }

    if (this.rollBufferTimer > 0 && this.rollTimer <= 0 && this.rollCooldown <= 0 && canSpendStamina(this.stats.stamina, 20)) {
      this.rollBufferTimer = 0;
      this.stats.stamina = Math.max(0, this.stats.stamina - 20);
      this.attackTimer = 0;
      this.rollTimer = 0.28;
      this.rollCooldown = 0.42;
      this.iframeTimer = 0.25;
      this.rollDirX = len > 0 ? ix : Math.cos(this.aimAngle);
      this.rollDirY = len > 0 ? iy : Math.sin(this.aimAngle);
      this.squashX = 1.24;
      this.squashY = 0.78;
      soundEngine.playRoll();
      this.spawnBurst(this.playerX, this.playerY + 8, '#94a3b8', 7, 75);

      if (this.stats.lightningRoll) {
        this.hazards.push({
          id: this.nextEntityId++,
          x: this.playerX,
          y: this.playerY,
          radius: 76,
          timer: 0.14,
          maxTimer: 0.14,
          damage: Math.round(this.stats.baseDamage * 0.9),
          fromPlayer: true,
          kind: 'whirlwind',
          triggered: false,
        });
      }

      if (this.stats.astralRollSlash) {
        const rollAngle = Math.atan2(this.rollDirY, this.rollDirX);
        const effAtk = this.getEffectiveAttackPower();
        this.slashes.push({
          x: this.playerX + this.rollDirX * 18,
          y: this.playerY + this.rollDirY * 18,
          angle: rollAngle,
          reach: 84,
          arc: 1.9,
          color: '#a78bfa',
          life: 0.18,
          maxLife: 0.18,
          lineWidth: 7,
        });
        this.spawnBurst(this.playerX, this.playerY, '#a78bfa', 10, 125);
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (checkCircleOverlap(this.playerX + this.rollDirX * 24, this.playerY + this.rollDirY * 24, 86, e.x, e.y, e.radius)) {
            this.damageEnemy(e, 0.9, false, 110, 'none', 0, effAtk);
          }
        }
      }
    }

    if (this.attackBufferTimer > 0 && this.rollTimer <= 0 && this.attackTimer <= 0 && this.attackCooldown <= 0) {
      if (canSpendStamina(this.stats.stamina, 14)) {
        this.attackBufferTimer = 0;
        this.startPrimaryAttack();
      }
    }

    if (this.rightAttackBufferTimer > 0 && this.rollTimer <= 0 && this.offhandCooldown <= 0) {
      this.rightAttackBufferTimer = 0;
      this.performOffhandAction();
    }

    if (this.rollTimer > 0) {
      this.rollTimer -= dt;
      const rollSpeed = this.stats.moveSpeed * 2.25;
      this.playerVx = this.rollDirX * rollSpeed;
      this.playerVy = this.rollDirY * rollSpeed;
      if (Math.random() < 0.65) {
        this.afterimages.push({
          x: this.playerX,
          y: this.playerY,
          life: 0.16,
          maxLife: 0.16,
          facingLeft: this.facingLeft,
        });
      }
    } else if (this.attackTimer > 0) {
      this.attackTimer -= dt;
      const progress = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
      if (progress >= 0.22 && progress <= 0.65) {
        this.resolveMeleeSwingHits();
      }
      const lunge = progress < 0.35 ? 110 : 25;
      this.playerVx = Math.cos(this.aimAngle) * lunge;
      this.playerVy = Math.sin(this.aimAngle) * lunge;
    } else {
      const slowMult = this.flaskAnimTimer > 0 ? 0.55 : 1;
      const gaitMult = this.isRunning ? 1.34 : 0.86;
      this.playerVx = ix * this.stats.moveSpeed * gaitMult * slowMult;
      this.playerVy = iy * this.stats.moveSpeed * gaitMult * slowMult;
    }

    const prevX = this.playerX;
    const prevY = this.playerY;
    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;
    this.resolveObstacleCollisions(true);
    this.walkDist += Math.hypot(this.playerX - prevX, this.playerY - prevY);
  }

  private buildLightningArcPoints(x1: number, y1: number, x2: number, y2: number, segments = 5): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      const jitter = (Math.random() - 0.5) * Math.min(28, len * 0.24);
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });
    return pts;
  }

  private resetPhalanxSet(withBurst: boolean) {
    this.phalanxSlots = [true, true, true, true];
    this.phalanxWarmupTimer = 1.25;
    this.phalanxRespawnTimer = 0;
    this.phalanxFireDelay = 0;
    if (withBurst) {
      for (let i = 0; i < 4; i++) {
        const ang = this.phalanxAngle + (i * Math.PI) / 2;
        const sx = this.playerX + Math.cos(ang) * 34;
        const sy = this.playerY + Math.sin(ang) * 34;
        this.spawnBurst(sx, sy, '#7dd3fc', 5, 65);
      }
    }
  }

  private updatePassives(dt: number) {
    // 1. Carian Glintblade Phalanx: all 4 orbiting glintstone swords spawn together,
    // rotate for a warmup delay, then project sequentially at nearby enemies before respawning as a full set
    if (this.stats.carianPhalanx) {
      this.phalanxAngle = (this.phalanxAngle + dt * 2.65) % (Math.PI * 2);

      const anyActive = this.phalanxSlots.some(Boolean);
      if (!anyActive) {
        this.phalanxRespawnTimer = Math.max(0, this.phalanxRespawnTimer - dt);
        if (this.phalanxRespawnTimer <= 0) {
          this.resetPhalanxSet(true);
        }
      } else if (this.phalanxWarmupTimer > 0) {
        // Let all 4 freshly spawned swords orbit visibly before firing
        this.phalanxWarmupTimer = Math.max(0, this.phalanxWarmupTimer - dt);
      } else {
        if (this.phalanxFireDelay > 0) {
          this.phalanxFireDelay = Math.max(0, this.phalanxFireDelay - dt);
        }

        if (this.phalanxFireDelay <= 0) {
          const readyIdx = this.phalanxSlots.findIndex(Boolean);
          if (readyIdx >= 0) {
            let nearest: EnemyEntity | null = null;
            let bestDistSq = 360 * 360;
            for (const e of this.enemies) {
              if (e.state === 'dying') continue;
              const dSq = (e.x - this.playerX) * (e.x - this.playerX) + (e.y - this.playerY) * (e.y - this.playerY);
              if (dSq < bestDistSq) {
                bestDistSq = dSq;
                nearest = e;
              }
            }
            if (nearest) {
              const orbitAng = this.phalanxAngle + (readyIdx * Math.PI) / 2;
              const sx = this.playerX + Math.cos(orbitAng) * 34;
              const sy = this.playerY + Math.sin(orbitAng) * 34;
              const shotAng = Math.atan2(nearest.y - sy, nearest.x - sx);
              const speed = 520;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: true,
                x: sx,
                y: sy,
                vx: Math.cos(shotAng) * speed,
                vy: Math.sin(shotAng) * speed,
                radius: 8,
                damage: Math.max(14, Math.round(this.getEffectiveAttackPower() * 0.72)),
                life: 0.95,
                maxLife: 0.95,
                color: '#38bdf8',
                kind: 'glintstone',
                pierce: 1,
                isSword: true,
              });
              this.spawnBurst(sx, sy, '#7dd3fc', 6, 85);
              this.phalanxSlots[readyIdx] = false;
              this.phalanxFireDelay = 0.24;
              if (!this.phalanxSlots.some(Boolean)) {
                this.phalanxRespawnTimer = 2.6;
              }
            }
          }
        }
      }
    }

    // 2. Dragonbolt Tempest: Electric light arcs around player every 3.0s
    if (this.stats.lightningAura) {
      this.lightningAuraTimer -= dt;
      if (this.lightningAuraTimer <= 0) {
        this.lightningAuraTimer = 3.0;
        const arcCount = 6;
        for (let k = 0; k < arcCount; k++) {
          const ang = (k / arcCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const reach = 105 + Math.random() * 55;
          this.lightningArcs.push({
            points: this.buildLightningArcPoints(
              this.playerX,
              this.playerY,
              this.playerX + Math.cos(ang) * reach,
              this.playerY + Math.sin(ang) * reach,
              5
            ),
            life: 0.26,
            maxLife: 0.26,
            color: '#facc15',
          });
        }
        this.spawnBurst(this.playerX, this.playerY, '#facc15', 14, 155);

        const auraDmg = Math.max(14, Math.round(this.getEffectiveAttackPower() * 0.68));
        let struckAny = false;
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 195 + e.radius) {
            struckAny = true;
            this.lightningArcs.push({
              points: this.buildLightningArcPoints(this.playerX, this.playerY, e.x, e.y, 6),
              life: 0.3,
              maxLife: 0.3,
              color: '#fef08a',
            });
            this.damageEnemy(e, 1.0, false, 60, 'lightning', 36, auraDmg);
          }
        }
        if (struckAny) {
          soundEngine.playCast();
        }
      }
    }

    // 3. Borealis's Mist: Chilling frost aura pulsing every 0.85s
    if (this.stats.frostAura) {
      this.frostAuraTimer -= dt;
      if (this.frostAuraTimer <= 0) {
        this.frostAuraTimer = 0.85;
        for (let k = 0; k < 4; k++) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 35 + Math.random() * 65;
          this.spawnBurst(this.playerX + Math.cos(ang) * dist, this.playerY + Math.sin(ang) * dist, '#7dd3fc', 2, 35);
        }
        const mistDmg = Math.max(6, Math.round(this.stats.baseDamage * 0.38));
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 125 + e.radius) {
            this.damageEnemy(e, 1.0, false, 0, 'frost', 18, mistDmg);
          }
        }
      }
    }

    // 4. Sacred Golden Vow cooldown tick
    if (this.goldenVowCooldown > 0) {
      this.goldenVowCooldown = Math.max(0, this.goldenVowCooldown - dt);
    }
  }

  private grantWeapon(weaponId: string, upgradeLevel = 0, allowDuplicateFromGround = false) {
    const wep = WEAPONS[weaponId];
    if (!wep) return;

    // For fresh boss/pedestal copies when not explicitly picked up from a dropped item, convert duplicate to Stones + Runes
    if (!allowDuplicateFromGround) {
      const rightMatch = this.rightHandSlots.findIndex((w) => w?.defId === weaponId);
      if (rightMatch >= 0) {
        this.activeRightIndex = rightMatch;
        this.stats.runes += 150;
        this.smithingStones += 1;
        soundEngine.playRunePickup();
        this.showBanner(`${wep.name.toUpperCase()}`, 'Duplicate Armament · +150 Runes & +1 Smithing Stone', 2.4);
        this.emitHud();
        return;
      }
      const leftMatch = this.leftHandSlots.findIndex((w) => w?.defId === weaponId);
      if (leftMatch >= 0) {
        this.activeLeftIndex = leftMatch;
        this.stats.runes += 150;
        this.smithingStones += 1;
        soundEngine.playRunePickup();
        this.showBanner(`${wep.name.toUpperCase()}`, 'Duplicate Armament · +150 Runes & +1 Smithing Stone', 2.4);
        this.emitHud();
        return;
      }
    }

    const inst: WeaponInstance = {
      uid: `w_${this.nextWeaponUid++}`,
      defId: weaponId,
      upgradeLevel,
    };

    const preferRight = wep.isShield || (Boolean(wep.rangedBolt) && this.classId !== 'recluse');
    let placedHand: 'right' | 'left' | null = null;

    if (preferRight) {
      const emptyR = this.rightHandSlots.findIndex((w) => w === null);
      if (emptyR >= 0) {
        this.rightHandSlots[emptyR] = inst;
        this.activeRightIndex = emptyR;
        placedHand = 'right';
      } else {
        const emptyL = this.leftHandSlots.findIndex((w) => w === null);
        if (emptyL >= 0) {
          this.leftHandSlots[emptyL] = inst;
          this.activeLeftIndex = emptyL;
          placedHand = 'left';
        }
      }
    } else {
      const emptyL = this.leftHandSlots.findIndex((w) => w === null);
      if (emptyL >= 0) {
        this.leftHandSlots[emptyL] = inst;
        this.activeLeftIndex = emptyL;
        placedHand = 'left';
      } else {
        const emptyR = this.rightHandSlots.findIndex((w) => w === null);
        if (emptyR >= 0) {
          this.rightHandSlots[emptyR] = inst;
          this.activeRightIndex = emptyR;
          placedHand = 'right';
        }
      }
    }

    let replacedName: string | null = null;
    if (!placedHand) {
      // All 6 limited slots are full: swap lowest-rarity slot and drop the replaced weapon cleanly on the ground!
      const rarityRank: Record<string, number> = { common: 0, rare: 1, epic: 2, legendary: 3 };
      const targetHand: 'right' | 'left' = preferRight ? 'right' : 'left';
      const targetArr = targetHand === 'right' ? this.rightHandSlots : this.leftHandSlots;
      let replaceIdx = targetHand === 'right' ? this.activeRightIndex : this.activeLeftIndex;
      let lowestRank = 99;
      targetArr.forEach((slotInst, i) => {
        if (!slotInst) return;
        const r = rarityRank[WEAPONS[slotInst.defId]?.rarity ?? 'common'] ?? 0;
        if (r < lowestRank) {
          lowestRank = r;
          replaceIdx = i;
        }
      });
      const oldInst = targetArr[replaceIdx];
      const oldDef = oldInst ? WEAPONS[oldInst.defId] : null;
      replacedName = oldDef ? `${oldDef.name}${oldInst!.upgradeLevel > 0 ? ` +${oldInst!.upgradeLevel}` : ''}` : null;
      if (oldInst && oldDef) {
        this.lootNodes.push({
          id: `drop_${this.nextEntityId++}`,
          x: this.playerX + 28,
          y: this.playerY + 26,
          kind: 'dropped_weapon',
          weaponId: oldInst.defId,
          upgradeLevel: oldInst.upgradeLevel,
          collected: false,
          label: `${replacedName} (${RARITY_COLORS[oldDef.rarity].label})`,
        });
      }
      targetArr[replaceIdx] = inst;
      if (targetHand === 'right') this.activeRightIndex = replaceIdx;
      else this.activeLeftIndex = replaceIdx;
      placedHand = targetHand;
    }

    const atk = computeWeaponEffectiveAttack(this.stats.baseDamage, wep, upgradeLevel);
    const rarityLabel = RARITY_COLORS[wep.rarity].label.toUpperCase();
    const upgradeTag = upgradeLevel > 0 ? ` +${upgradeLevel}` : '';
    soundEngine.playGraceRest();
    this.spawnBurst(this.playerX, this.playerY, RARITY_COLORS[wep.rarity].border, 22, 150);
    this.showBanner(
      `${rarityLabel} ARMAMENT · ${wep.name.toUpperCase()}${upgradeTag}`,
      replacedName
        ? `Placed in ${placedHand.toUpperCase()} Hand (Dropped ${replacedName}) · ATK ${atk}`
        : `Added to ${placedHand.toUpperCase()} Hand · ATK ${atk} · ${wep.passiveBonus}`,
      3.4
    );
    this.emitHud();
  }

  private performOffhandAction() {
    const right = this.getActiveRightPair();
    if (!right || this.offhandCooldown > 0 || this.rollTimer > 0) return;

    const effAtk = computeWeaponEffectiveAttack(this.stats.baseDamage, right.def, right.inst.upgradeLevel);
    const sameClass = this.isSameClassPowerstanceNow();
    const left = this.getActiveLeftPair();

    if (right.def.isShield) {
      if (!canSpendStamina(this.stats.stamina, 14)) return;
      this.stats.stamina = Math.max(0, this.stats.stamina - 14);
      this.offhandCooldown = 0.72;
      this.iframeTimer = Math.max(this.iframeTimer, 0.34);
      soundEngine.playSkill();

      const reach = 74;
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        reach,
        arc: 2.1,
        color: right.def.accentColor,
        life: 0.2,
        maxLife: 0.2,
      });
      this.spawnBurst(
        this.playerX + Math.cos(this.aimAngle) * 26,
        this.playerY + Math.sin(this.aimAngle) * 26,
        right.def.accentColor,
        14,
        125
      );

      for (const proj of this.projectiles) {
        if (!proj.fromPlayer && Math.hypot(proj.x - this.playerX, proj.y - this.playerY) < 95) {
          proj.fromPlayer = true;
          proj.vx *= -1.35;
          proj.vy *= -1.35;
          proj.color = right.def.accentColor;
        }
      }

      for (const e of this.enemies) {
        if (e.state === 'dying') continue;
        if (checkArcHit(this.playerX, this.playerY, this.aimAngle, reach + 8, 1.15, e.x, e.y, e.radius)) {
          this.damageEnemy(e, 1.15, false, 240, right.def.statusKind, right.def.statusBuildup, effAtk);
          if (!e.isBoss) {
            e.state = 'staggered';
            e.stateTimer = 0.55;
          }
        }
      }
      return;
    }

    if (right.def.rangedBolt) {
      if (this.stats.fp < 6) return;
      this.stats.fp -= 6;
      this.offhandCooldown = 0.45 * right.def.cooldownMult;
      soundEngine.playCast();
      const offsets = sameClass ? [-0.2, 0, 0.2] : [-0.09, 0.09];
      for (const off of offsets) {
        const ang = this.aimAngle + off;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.playerX + Math.cos(ang) * 18,
          y: this.playerY + Math.sin(ang) * 18,
          vx: Math.cos(ang) * (sameClass ? 520 : 470),
          vy: Math.sin(ang) * (sameClass ? 520 : 470),
          radius: sameClass ? 10 : 7,
          damage: Math.round(effAtk * (sameClass ? 0.96 : 0.78)),
          life: 0.92,
          maxLife: 0.92,
          color: right.def.accentColor,
          kind: 'glintstone',
          statusKind: right.def.statusKind,
          statusBuildup: right.def.statusBuildup,
          pierce: sameClass ? 2 : 1,
        });
      }
      if (sameClass) {
        this.spawnBurst(this.playerX, this.playerY, right.def.accentColor, 14, 140);
      }
      return;
    }

    // Off-hand strike (or Mega Powerstance Cross-Cleave when matching class!)
    const stamCost = sameClass ? 16 : 12;
    if (!canSpendStamina(this.stats.stamina, stamCost)) return;
    this.stats.stamina = Math.max(0, this.stats.stamina - stamCost);
    this.offhandCooldown = (sameClass ? 0.5 : 0.44) * right.def.cooldownMult;
    soundEngine.playSwing(sameClass);
    const baseReach = NIGHTFARERS[this.classId].attackReach * right.def.reachMult;
    const baseArc = NIGHTFARERS[this.classId].attackArcRad * right.def.arcMult;
    const reach = sameClass ? baseReach * 1.34 : baseReach;
    const arc = sameClass ? baseArc * 1.38 : baseArc;

    if (sameClass) {
      // Big X-Slash Powerstance Cross Animation
      this.slashes.push(
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle - 0.24,
          reach,
          arc,
          color: right.def.accentColor,
          life: 0.24,
          maxLife: 0.24,
          lineWidth: 10,
          powerstance: true,
        },
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle + 0.24,
          reach: reach * 1.04,
          arc,
          color: left.def.accentColor,
          life: 0.24,
          maxLife: 0.24,
          lineWidth: 10,
          powerstance: true,
        },
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle,
          reach: reach * 1.12,
          arc: arc * 1.08,
          color: '#fde047',
          life: 0.2,
          maxLife: 0.2,
          lineWidth: 5,
          powerstance: true,
        }
      );
      this.spawnBurst(
        this.playerX + Math.cos(this.aimAngle) * (reach * 0.55),
        this.playerY + Math.sin(this.aimAngle) * (reach * 0.55),
        '#fde047',
        16,
        160
      );
      this.trauma = Math.min(1, this.trauma + 0.24);
      this.squashX = 1.28;
      this.squashY = 0.78;
    } else {
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        reach,
        arc,
        color: right.def.accentColor,
        life: 0.16,
        maxLife: 0.16,
      });
    }

    const totalAtk = sameClass ? Math.round((effAtk + this.getEffectiveAttackPower()) * 0.65) : effAtk;
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      if (checkArcHit(this.playerX, this.playerY, this.aimAngle, reach, arc * 0.62, e.x, e.y, e.radius)) {
        this.damageEnemy(
          e,
          sameClass ? 1.48 : 1.08,
          !sameClass,
          sameClass ? 210 : 130,
          right.def.statusKind,
          sameClass ? Math.round(right.def.statusBuildup * 1.35) : right.def.statusBuildup,
          totalAtk
        );
      }
    }
  }

  private startPrimaryAttack() {
    const cfg = NIGHTFARERS[this.classId];
    const left = this.getActiveLeftPair();
    const wep = left.def;
    const right = this.getActiveRightPair();
    const sameClass = this.isSameClassPowerstanceNow();
    const effectiveAtk = this.getEffectiveAttackPower();

    if (wep.isShield) {
      this.stats.stamina = Math.max(0, this.stats.stamina - 14);
      this.attackCooldown = 0.65;
      this.iframeTimer = Math.max(this.iframeTimer, 0.34);
      soundEngine.playSkill();
      const reach = 74;
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        reach,
        arc: 2.1,
        color: wep.accentColor,
        life: 0.2,
        maxLife: 0.2,
      });
      this.spawnBurst(
        this.playerX + Math.cos(this.aimAngle) * 26,
        this.playerY + Math.sin(this.aimAngle) * 26,
        wep.accentColor,
        14,
        125
      );
      for (const proj of this.projectiles) {
        if (!proj.fromPlayer && Math.hypot(proj.x - this.playerX, proj.y - this.playerY) < 95) {
          proj.fromPlayer = true;
          proj.vx *= -1.35;
          proj.vy *= -1.35;
          proj.color = wep.accentColor;
        }
      }
      for (const e of this.enemies) {
        if (e.state === 'dying') continue;
        if (checkArcHit(this.playerX, this.playerY, this.aimAngle, reach + 8, 1.15, e.x, e.y, e.radius)) {
          this.damageEnemy(e, 1.15, false, 240, wep.statusKind, wep.statusBuildup, effectiveAtk);
          if (!e.isBoss) {
            e.state = 'staggered';
            e.stateTimer = 0.55;
          }
        }
      }
      return;
    }
    this.stats.stamina = Math.max(0, this.stats.stamina - 14);
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 0.85;
    this.attackHitIds.clear();

    if (wep.rangedBolt) {
      this.attackDuration = 0.22;
      this.attackTimer = 0.22;
      this.attackCooldown = 0.28 * wep.cooldownMult;
      soundEngine.playCast();
      const speed = sameClass ? 540 : 490;
      const spread = sameClass
        ? this.comboStep === 3
          ? [-0.24, -0.08, 0.08, 0.24]
          : [-0.12, 0.12]
        : this.comboStep === 3
        ? [-0.14, 0, 0.14]
        : [0];
      for (const offset of spread) {
        const ang = this.aimAngle + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.playerX + Math.cos(ang) * 18,
          y: this.playerY + Math.sin(ang) * 18,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          radius: sameClass ? 10 : wep.rarity === 'epic' || wep.rarity === 'legendary' ? 9 : 7,
          damage: Math.round(effectiveAtk * (sameClass ? 0.94 : this.comboStep === 3 ? 0.92 : 1.0)),
          life: 0.95,
          maxLife: 0.95,
          color: wep.accentColor,
          kind: 'glintstone',
          statusKind: wep.statusKind,
          statusBuildup: wep.statusBuildup,
          pierce: sameClass || wep.id === 'lusats_staff' ? 2 : 1,
        });
      }
      if (sameClass) {
        this.spawnBurst(this.playerX, this.playerY, wep.accentColor, 12, 130);
      }
      this.squashX = 0.88;
      this.squashY = 1.14;
      this.maybeSpawnEchoBlade();
      return;
    }

    const isFinisher = this.comboStep === 3;
    this.attackDuration = (isFinisher ? 0.28 : 0.2) * wep.cooldownMult;
    this.attackTimer = this.attackDuration;
    this.attackCooldown = (isFinisher ? 0.34 : 0.22) * wep.cooldownMult;
    soundEngine.playSwing(isFinisher || sameClass);

    const baseReach = cfg.attackReach * wep.reachMult + (isFinisher ? 12 : 0);
    const baseArc = cfg.attackArcRad * wep.arcMult;
    const reach = sameClass ? baseReach * 1.38 : baseReach;
    const arc = sameClass ? baseArc * 1.42 : baseArc;

    if (sameClass && right) {
      // Colossal / Same-Class Mega Powerstance Animation: twin huge crossed arcs + golden outer shockwave
      this.slashes.push(
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle - 0.22,
          reach,
          arc,
          color: isFinisher ? '#facc15' : wep.accentColor,
          life: 0.25,
          maxLife: 0.25,
          lineWidth: 10,
          powerstance: true,
        },
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle + 0.22,
          reach: reach * 0.96,
          arc: arc * 1.05,
          color: right.def.accentColor,
          life: 0.23,
          maxLife: 0.23,
          lineWidth: 9,
          powerstance: true,
        },
        {
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle,
          reach: reach * 1.12,
          arc: arc * 1.1,
          color: '#fef08a',
          life: 0.2,
          maxLife: 0.2,
          lineWidth: 5,
          powerstance: true,
        }
      );
      this.spawnBurst(
        this.playerX + Math.cos(this.aimAngle) * (reach * 0.55),
        this.playerY + Math.sin(this.aimAngle) * (reach * 0.55),
        wep.accentColor,
        14,
        165
      );
      this.trauma = Math.min(1, this.trauma + 0.22);
      this.squashX = 1.28;
      this.squashY = 0.78;
    } else {
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        reach,
        arc,
        color: isFinisher ? '#facc15' : wep.accentColor,
        life: 0.16,
        maxLife: 0.16,
      });
      if (this.isPowerstancingNow() && right) {
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle + 0.16,
          reach: reach * 0.88,
          arc: arc * 0.9,
          color: right.def.accentColor,
          life: 0.14,
          maxLife: 0.14,
        });
      }
      this.squashX = 1.18;
      this.squashY = 0.86;
    }

    this.maybeSpawnEchoBlade();

    if (
      (isFinisher || (sameClass && (wep.weaponType === 'colossal' || wep.weaponType === 'greatsword' || wep.weaponType === 'katana'))) &&
      (sameClass ||
        wep.id === 'moonveil' ||
        wep.id === 'golden_order_blade' ||
        wep.id === 'dark_moon_greatsword' ||
        wep.id === 'sacred_relic_sword' ||
        wep.id === 'blasphemous_blade' ||
        wep.id === 'maliketh_black_blade' ||
        wep.id === 'ruins_greatsword' ||
        wep.id === 'starscourge_greatsword' ||
        wep.id === 'reduvia' ||
        wep.id === 'frozen_needle')
    ) {
      const ang = this.aimAngle;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        x: this.playerX + Math.cos(ang) * 24,
        y: this.playerY + Math.sin(ang) * 24,
        vx: Math.cos(ang) * 440,
        vy: Math.sin(ang) * 440,
        radius: sameClass ? 15 : 12,
        damage: Math.round(effectiveAtk * (sameClass ? 1.05 : 0.92)),
        life: 0.78,
        maxLife: 0.78,
        color: wep.accentColor,
        kind: 'holy_wave',
        statusKind: wep.statusKind,
        statusBuildup: wep.statusBuildup,
        pierce: 3,
      });
    }
  }

  private maybeSpawnEchoBlade() {
    if (!this.stats.bladeEcho) return;
    const ang = this.aimAngle;
    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: true,
      x: this.playerX + Math.cos(ang) * 20,
      y: this.playerY + Math.sin(ang) * 20,
      vx: Math.cos(ang) * 390,
      vy: Math.sin(ang) * 390,
      radius: 9,
      damage: Math.round(this.getEffectiveAttackPower() * 0.55),
      life: 0.65,
      maxLife: 0.65,
      color: '#93c5fd',
      kind: 'echo_blade',
      pierce: 2,
    });
  }

  private resolveMeleeSwingHits() {
    const cfg = NIGHTFARERS[this.classId];
    const left = this.getActiveLeftPair();
    const wep = left.def;
    if (wep.rangedBolt || wep.isShield) return;
    const isFinisher = this.comboStep === 3;
    const sameClass = this.isSameClassPowerstanceNow();
    const baseReach = cfg.attackReach * wep.reachMult + (isFinisher ? 12 : 0);
    const reach = sameClass ? baseReach * 1.38 : baseReach;
    const halfArc = cfg.attackArcRad * wep.arcMult * (sameClass ? 0.8 : 0.58);
    const baseMult = isFinisher ? 1.42 : this.comboStep === 2 ? 1.12 : 1.0;
    const comboMult = sameClass ? baseMult * 1.28 : baseMult;
    const effectiveAtk = this.getEffectiveAttackPower();
    const powerstanceRight = this.isPowerstancingNow() ? this.getActiveRightPair() : null;

    for (const e of this.enemies) {
      if (e.state === 'dying' || this.attackHitIds.has(e.id)) continue;
      if (Math.abs(e.x - this.playerX) > reach + e.radius + 14 || Math.abs(e.y - this.playerY) > reach + e.radius + 14) {
        continue;
      }
      if (checkArcHit(this.playerX, this.playerY, this.aimAngle, reach, halfArc, e.x, e.y, e.radius)) {
        this.attackHitIds.add(e.id);
        this.damageEnemy(
          e,
          comboMult,
          !isFinisher && !sameClass,
          sameClass ? 200 : 145,
          wep.statusKind,
          sameClass ? Math.round(wep.statusBuildup * 1.25) : wep.statusBuildup,
          effectiveAtk
        );
        if (powerstanceRight && powerstanceRight.def.statusKind !== 'none' && e.hp > 0) {
          this.damageEnemy(
            e,
            sameClass ? 0.24 : 0.16,
            false,
            0,
            powerstanceRight.def.statusKind,
            Math.round(powerstanceRight.def.statusBuildup * (sameClass ? 0.9 : 0.65)),
            effectiveAtk
          );
        }
      }
    }
  }

  private performSkill() {
    const cfg = NIGHTFARERS[this.classId];
    const wep = this.getActiveWeapon();
    const effectiveAtk = this.getEffectiveAttackPower();
    if (this.skillCooldown > 0 || this.stats.fp < cfg.skillFpCost) return;

    this.stats.fp -= cfg.skillFpCost;
    this.skillCooldown = cfg.skillCooldown * this.stats.skillCooldownMult;
    soundEngine.playSkill();

    if (this.classId === 'wylder') {
      this.iframeTimer = 0.24;
      this.rollTimer = 0.22;
      this.rollDirX = Math.cos(this.aimAngle);
      this.rollDirY = Math.sin(this.aimAngle);
      this.slashes.push({
        x: this.playerX + this.rollDirX * 35,
        y: this.playerY + this.rollDirY * 35,
        angle: this.aimAngle,
        reach: 96,
        arc: 2.0,
        color: '#f97316',
        life: 0.24,
        maxLife: 0.24,
      });
      this.spawnBurst(this.playerX, this.playerY, '#f97316', 16, 150);
      for (const e of this.enemies) {
        if (e.state === 'dying') continue;
        if (checkCircleOverlap(this.playerX + this.rollDirX * 45, this.playerY + this.rollDirY * 45, 86, e.x, e.y, e.radius)) {
          this.damageEnemy(e, 1.55, false, 210, wep.statusKind, wep.statusBuildup, effectiveAtk);
        }
      }
    } else if (this.classId === 'guardian') {
      this.hazards.push({
        id: this.nextEntityId++,
        x: this.playerX,
        y: this.playerY,
        radius: 108,
        timer: 0.16,
        maxTimer: 0.16,
        damage: Math.round(effectiveAtk * 1.45),
        fromPlayer: true,
        kind: 'whirlwind',
        triggered: false,
      });
      for (const proj of this.projectiles) {
        if (!proj.fromPlayer && Math.hypot(proj.x - this.playerX, proj.y - this.playerY) < 120) {
          proj.fromPlayer = true;
          proj.vx *= -1.3;
          proj.vy *= -1.3;
          proj.color = '#facc15';
        }
      }
      this.spawnBurst(this.playerX, this.playerY, '#e0a958', 22, 165);
    } else {
      const offsets = [-0.36, -0.18, 0, 0.18, 0.36];
      offsets.forEach((off, idx) => {
        const ang = this.aimAngle + off;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: this.playerX,
          y: this.playerY,
          vx: Math.cos(ang) * 430,
          vy: Math.sin(ang) * 430,
          radius: 9,
          damage: Math.round(effectiveAtk * 0.85),
          life: 0.95,
          maxLife: 0.95,
          color: idx % 2 === 0 ? '#60a5fa' : '#c084fc',
          kind: 'glintstone',
          statusKind: wep.statusKind,
          statusBuildup: wep.statusBuildup,
        });
      });
      this.spawnBurst(this.playerX, this.playerY, '#818cf8', 16, 130);
    }
  }

  private performUltimate() {
    if (this.ultimateCharge < 100) return;
    this.ultimateCharge = 0;
    this.iframeTimer = 0.45;
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.hitstopTimer = 0.055;
    soundEngine.playUltimate();
    const wep = this.getActiveWeapon();
    const effectiveAtk = this.getEffectiveAttackPower();

    if (this.classId === 'wylder') {
      this.spawnBurst(this.playerX, this.playerY, '#f97316', 32, 220);
      this.slashes.push({
        x: this.playerX,
        y: this.playerY,
        angle: this.aimAngle,
        reach: 135,
        arc: Math.PI * 2,
        color: '#fb923c',
        life: 0.3,
        maxLife: 0.3,
      });
      for (const e of this.enemies) {
        if (e.state !== 'dying' && checkCircleOverlap(this.playerX, this.playerY, 145, e.x, e.y, e.radius)) {
          this.damageEnemy(e, 2.5, false, 290, wep.statusKind, wep.statusBuildup * 1.5, effectiveAtk);
          if (!e.isBoss) e.state = 'staggered';
          e.stateTimer = 0.8;
        }
      }
    } else if (this.classId === 'guardian') {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + Math.round(this.stats.maxHp * 0.3));
      this.spawnBurst(this.playerX, this.playerY, '#fde047', 30, 210);
      for (const e of this.enemies) {
        if (e.state !== 'dying' && checkCircleOverlap(this.playerX, this.playerY, 155, e.x, e.y, e.radius)) {
          this.damageEnemy(e, 2.2, false, 320, wep.statusKind, wep.statusBuildup * 1.5, effectiveAtk);
          e.state = 'staggered';
          e.stateTimer = 1.0;
        }
      }
    } else {
      this.hazards.push({
        id: this.nextEntityId++,
        x: this.playerX,
        y: this.playerY,
        radius: 175,
        timer: 2.2,
        maxTimer: 2.2,
        damage: Math.round(effectiveAtk * 2.3),
        fromPlayer: true,
        kind: 'soulblood_sigil',
        triggered: false,
      });
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 28);
      this.stats.fp = Math.min(this.stats.maxFp, this.stats.fp + 35);
      this.spawnBurst(this.playerX, this.playerY, '#c084fc', 30, 190);
    }
  }

  private drinkFlask() {
    if (this.stats.flasks <= 0 || this.stats.hp >= this.stats.maxHp || this.flaskAnimTimer > 0) return;
    this.stats.flasks -= 1;
    this.flaskAnimTimer = 0.55;
    this.squashX = 0.88;
    this.squashY = 1.15;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.flaskHeal);
    soundEngine.playFlask();
    this.spawnBurst(this.playerX, this.playerY, '#ef4444', 14, 95);
    this.spawnBurst(this.playerX, this.playerY - 6, '#fde047', 12, 85);
    this.spawnFloatingText(this.playerX, this.playerY - 22, `+${this.stats.flaskHeal}`, '#4ade80', false);
    this.emitHud();
  }

  private tryInteract() {
    if (this.sceneMode === 'roundtable_hold') {
      for (const station of this.hubStations) {
        if (Math.hypot(station.x - this.playerX, station.y - this.playerY) <= station.radius + 58) {
          if (
            station.kind === 'expedition_table' ||
            station.kind === 'class_select' ||
            station.kind === 'relic_altar' ||
            station.kind === 'sparring_arsenal'
          ) {
            this.screenState = station.kind;
            soundEngine.playRunePickup();
            this.clearInputs();
            this.syncBodyState();
            this.emitHud();
            return;
          }
          if (station.kind === 'hub_duchess') {
            const targetExp =
              NIGHTLORD_EXPEDITIONS.find((e) => e.id === this.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[0];
            soundEngine.playGraceRest();
            this.spawnBurst(station.x, station.y, '#818cf8', 12, 70);
            this.showBanner(
              'PRIESTESS OF THE HOLD',
              `Target: ${targetExp.bossName} (${targetExp.weakness}) · Relics Equipped: ${this.equippedRelicIds.length}/${MAX_EQUIPPED_RELICS}`,
              3.8
            );
            this.emitHud();
            return;
          }
          if (station.kind === 'hub_smith') {
            soundEngine.playRunePickup();
            this.screenState = 'paused';
            this.clearInputs();
            this.syncBodyState();
            this.emitHud();
            return;
          }
        }
      }

      for (const g of this.graces) {
        if (Math.hypot(g.x - this.playerX, g.y - this.playerY) < 105) {
          this.stats.hp = this.stats.maxHp;
          this.stats.ghostHp = this.stats.maxHp;
          this.stats.fp = this.stats.maxFp;
          this.stats.stamina = this.stats.maxStamina;
          this.stats.flasks = this.stats.maxFlasks;
          this.skillCooldown = 0;
          this.ultimateCharge = 100;
          soundEngine.playGraceRest();
          this.spawnBurst(g.x, g.y, '#fde047', 20, 100);
          this.showBanner('HEARTH OF THE HOLD', 'Vitals, Flasks, Skill [E] & Ultimate [R] restored', 2.4);
          this.emitHud();
          return;
        }
      }
      return;
    }

    if (this.nightPortalActive && Math.hypot(this.nightPortalX - this.playerX, this.nightPortalY - this.playerY) < 110) {
      this.enterNightlordArenaScene();
      return;
    }

    for (const drop of this.bossRewardDrops) {
      if (Math.hypot(drop.x - this.playerX, drop.y - this.playerY) < 95) {
        this.pendingBossDropId = drop.id;
        this.bossRewardChoices = drop.cards;
        this.bossRewardSourceName = drop.bossName;
        this.screenState = 'boss_reward_draft';
        this.clearInputs();
        this.syncBodyState();
        this.emitHud();
        return;
      }
    }

    if (this.lostRunes && Math.hypot(this.lostRunes.x - this.playerX, this.lostRunes.y - this.playerY) < 95) {
      const recovered = this.lostRunes.amount;
      this.stats.runes += recovered;
      this.lostRunes = null;
      soundEngine.playGraceRest();
      this.spawnBurst(this.playerX, this.playerY, '#fde047', 24, 150);
      this.spawnFloatingText(this.playerX, this.playerY - 28, `+${recovered} RUNES RECOVERED`, '#fde047', true);
      this.showBanner('RUNES RECOVERED', `Reclaimed ${recovered} Lost Runes`, 2.6);
      this.emitHud();
      return;
    }

    // Check closest ground prop or drop (weapon pedestal, dropped weapon, or Sacred Flask Seed)
    let closestLootNode: WorldLootNode | null = null;
    let closestLootDist = 96;
    for (const node of this.lootNodes) {
      if (node.collected) continue;
      if (node.kind !== 'weapon_pedestal' && node.kind !== 'dropped_weapon' && node.kind !== 'flask_seed') continue;
      const d = Math.hypot(node.x - this.playerX, node.y - this.playerY);
      if (d < closestLootDist) {
        closestLootDist = d;
        closestLootNode = node;
      }
    }
    if (closestLootNode) {
      if (closestLootNode.kind === 'flask_seed') {
        closestLootNode.collected = true;
        this.stats.maxFlasks += 1;
        this.stats.flasks = Math.min(this.stats.maxFlasks, this.stats.flasks + 2);
        soundEngine.playGraceRest();
        this.spawnBurst(closestLootNode.x, closestLootNode.y, '#ef4444', 18, 120);
        this.showBanner('SACRED FLASK ENHANCED', `${closestLootNode.label} · Max Flasks: ${this.stats.maxFlasks}`, 2.6);
        this.emitHud();
        return;
      }
      if (closestLootNode.weaponId) {
        closestLootNode.collected = true;
        this.grantWeapon(
          closestLootNode.weaponId,
          closestLootNode.upgradeLevel ?? 0,
          true
        );
        return;
      }
    }

    for (const c of this.camps) {
      if (c.cleared && !c.boonClaimed && Math.hypot(c.x - this.playerX, c.y - this.playerY) < 95) {
        this.pendingCampId = c.id;
        this.boonChoices = rollBoonChoices(this.ownedBoons.map((b) => b.id));
        this.screenState = 'boon_draft';
        this.clearInputs();
        this.syncBodyState();
        this.emitHud();
        return;
      }
    }

    for (const h of this.hawkPerches) {
      if (Math.hypot(h.x - this.playerX, h.y - this.playerY) < 105) {
        this.screenState = 'map_overlay';
        this.clearInputs();
        this.syncBodyState();
        this.emitHud();
        return;
      }
    }

    for (const g of this.graces) {
      if (Math.hypot(g.x - this.playerX, g.y - this.playerY) < 110) {
        g.discovered = true;
        this.stats.hp = this.stats.maxHp;
        this.stats.ghostHp = this.stats.maxHp;
        this.stats.fp = this.stats.maxFp;
        this.stats.flasks = this.stats.maxFlasks;
        this.screenState = 'grace_menu';
        soundEngine.playGraceRest();
        this.spawnBurst(g.x, g.y, '#fde047', 18, 95);
        this.clearInputs();
        this.syncBodyState();
        this.emitHud();
        return;
      }
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    multiplier: number,
    allowShieldBlock: boolean,
    knockbackForce: number,
    statusKind: StatusKind = 'none',
    statusBuildup = 0,
    overrideBaseAttack?: number
  ) {
    if (e.kind !== 'training_dummy' && (e.state === 'idle' || e.state === 'returning')) {
      e.state = 'chase';
    }

    const angleFromPlayer = Math.atan2(e.y - this.playerY, e.x - this.playerX);
    const angleToPlayer = Math.atan2(this.playerY - e.y, this.playerX - e.x);
    const hitFromFront = normalizeAngleDiff(angleToPlayer, e.facingAngle) < 1.15;
    const shieldBlocked = allowShieldBlock && e.hasShield && hitFromFront && e.state !== 'staggered';

    const isCrit = !shieldBlocked && Math.random() < this.getTotalCritChance();
    const atkBase = overrideBaseAttack ?? this.stats.baseDamage;
    const dmg = computeDamage(atkBase, multiplier, isCrit, shieldBlocked);

    e.hp -= dmg;
    e.hitFlashTimer = 0.08;

    const hitHeal = this.getTotalLifestealOnHit();
    if (!shieldBlocked && hitHeal > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + hitHeal);
    }

    if (!shieldBlocked) {
      const bleedAmt = (statusKind === 'bleed' ? statusBuildup : 0) + this.stats.bleedBuild;
      if (bleedAmt > 0) {
        const res = applyStatusBuildup(e.bleedMeter, bleedAmt, 100);
        e.bleedMeter = res.newMeter;
        if (res.triggered) {
          const burst = computeBleedBurst(e.maxHp, e.isBoss);
          e.hp -= burst;
          this.trauma = Math.min(1, this.trauma + 0.36);
          this.spawnBurst(e.x, e.y, '#dc2626', 22, 180);
          this.spawnFloatingText(e.x, e.y - e.radius - 22, `HEMORRHAGE -${burst}`, '#ef4444', true);
        }
      }

      const frostAmt = (statusKind === 'frost' ? statusBuildup : 0) + this.stats.frostBuild;
      if (frostAmt > 0) {
        const res = applyStatusBuildup(e.frostMeter, frostAmt, 100);
        e.frostMeter = res.newMeter;
        if (res.triggered) {
          const burst = Math.round(computeBleedBurst(e.maxHp, e.isBoss) * 0.78);
          e.hp -= burst;
          e.frostTimer = 5.0;
          this.spawnBurst(e.x, e.y, '#93c5fd', 18, 155);
          this.spawnFloatingText(e.x, e.y - e.radius - 22, `FROSTBITE -${burst}`, '#93c5fd', true);
        }
      }

      const rotAmt = (statusKind === 'rot' ? statusBuildup : 0) + this.stats.rotBuild;
      if (rotAmt > 0) {
        const res = applyStatusBuildup(e.rotMeter, rotAmt, 100);
        e.rotMeter = res.newMeter;
        if (res.triggered) {
          e.rotTimer = 8.0;
          e.rotTickTimer = 0.2;
          this.spawnBurst(e.x, e.y, '#fb7185', 16, 130);
          this.spawnFloatingText(e.x, e.y - e.radius - 22, 'SCARLET ROT!', '#fb7185', true);
        }
      }

      if (this.stats.blackflameBurn && (multiplier >= 1.25 || this.comboStep === 3)) {
        e.blackflameTimer = 3.2;
        e.blackflameTickTimer = Math.min(e.blackflameTickTimer ?? 0.35, 0.35);
        this.spawnBurst(e.x, e.y, '#e2e8f0', 6, 85);
      }

      if (statusKind === 'lightning' && statusBuildup > 0) {
        const chainTarget = this.enemies.find(
          (other) => other.id !== e.id && other.state !== 'dying' && Math.hypot(other.x - e.x, other.y - e.y) < 180
        );
        if (chainTarget) {
          const shock = Math.round(dmg * 0.48);
          chainTarget.hp -= shock;
          chainTarget.hitFlashTimer = 0.08;
          this.spawnBurst(chainTarget.x, chainTarget.y, '#facc15', 8, 110);
          this.spawnFloatingText(chainTarget.x, chainTarget.y - 18, `${shock}`, '#facc15', false);
          if (chainTarget.hp <= 0 && chainTarget.state !== 'dying') {
            this.handleEnemyKilled(chainTarget);
          }
        }
      }
    }

    const kb =
      e.kind === 'training_dummy'
        ? 0
        : e.isBoss
        ? knockbackForce * 0.14
        : shieldBlocked
        ? knockbackForce * 0.35
        : knockbackForce;
    e.vx += Math.cos(angleFromPlayer) * kb;
    e.vy += Math.sin(angleFromPlayer) * kb;

    this.ultimateCharge = Math.min(100, this.ultimateCharge + (shieldBlocked ? 4 : 10));
    soundEngine.playHit(isCrit, shieldBlocked);

    if (isCrit || multiplier >= 1.4) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.trauma = Math.min(1, this.trauma + 0.28);
    } else {
      this.trauma = Math.min(1, this.trauma + 0.12);
    }

    this.spawnBurst(e.x, e.y, shieldBlocked ? '#fde047' : isCrit ? '#facc15' : '#ef4444', isCrit ? 14 : 8, 120);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 6,
      shieldBlocked ? `${dmg} BLOCK` : isCrit ? `${dmg}!` : `${dmg}`,
      shieldBlocked ? '#cbd5e1' : isCrit ? '#facc15' : '#f8fafc',
      isCrit
    );

    if (e.kind === 'training_dummy') {
      if (e.hp <= 0) {
        e.hp = e.maxHp;
        e.bleedMeter = 0;
        e.frostMeter = 0;
        e.rotMeter = 0;
        e.rotTimer = 0;
        e.frostTimer = 0;
        e.blackflameTimer = 0;
        this.spawnBurst(e.x, e.y, '#fde047', 16, 110);
        this.spawnFloatingText(e.x, e.y - e.radius - 26, 'TARGET RESET', '#fde047', true);
      }
      return;
    }

    if (e.isSuperBoss && e.state !== 'dying') {
      if (!e.phase2Triggered && e.hp <= e.maxHp * 0.7) {
        e.phase2Triggered = true;
        e.speed *= 1.18;
        if (e.kind === 'heolstor') {
          const echo = makeEnemy('gladius_echo', e.x + 120, e.y + 45);
          this.enemies.push(echo);
          e.telegraphType = 'void_meteor';
          this.executeEnemyAttack(e);
          this.showBanner('ABYSSAL AWAKENING', 'Heolstor cleaves the void & summons a Spectral Echo!', 3.2);
        } else if (e.kind === 'adel') {
          e.telegraphType = 'lightning_call';
          this.executeEnemyAttack(e);
          this.showBanner('STORM OF THE RIFT', 'Adel calls down tempest lightning across the Abyss!', 3.2);
        } else if (e.kind === 'libra') {
          e.telegraphType = 'holy_halo';
          this.executeEnemyAttack(e);
          this.showBanner('EQUILIBRIUM SHATTERED', 'Libra unleashes golden madness halos!', 3.2);
        } else {
          const echo = makeEnemy('gladius_echo', e.x + 120, e.y + 45);
          this.enemies.push(echo);
          e.telegraphType = 'fire_sweep';
          this.executeEnemyAttack(e);
          this.showBanner('TRICEPHALOS UNBOUND', 'Gladius splits off a Cinder Hound Echo!', 3.2);
        }
        soundEngine.playBossAwaken();
        this.trauma = 0.78;
      } else if (!e.phase3Triggered && e.hp <= e.maxHp * 0.35) {
        e.phase3Triggered = true;
        e.speed *= 1.18;
        if (e.kind === 'heolstor' || e.kind === 'gladius') {
          const echoA = makeEnemy('gladius_echo', e.x - 125, e.y - 45);
          const echoB = makeEnemy('gladius_echo', e.x + 125, e.y - 45);
          this.enemies.push(echoA, echoB);
        }
        e.telegraphType = e.kind === 'adel' ? 'lightning_call' : e.kind === 'libra' ? 'void_meteor' : 'lightning_call';
        this.executeEnemyAttack(e);
        e.telegraphType = e.kind === 'gladius' ? 'nova_aoe' : 'holy_halo';
        this.executeEnemyAttack(e);
        soundEngine.playBossAwaken();
        this.trauma = 0.92;
        this.showBanner('NIGHTLORD UNLEASHED', `${e.name} unleashes final phase fury!`, 3.6);
      }
    } else if (e.kind === 'morgott' && !e.phase2Triggered && e.hp <= e.maxHp * 0.55) {
      e.phase2Triggered = true;
      e.speed *= 1.2;
      e.telegraphType = 'holy_halo';
      this.executeEnemyAttack(e);
      this.showBanner('OMEN CURSE', 'Morgott unleashes bloodflame blades!', 2.8);
    } else if (e.kind === 'margit' && !e.phase2Triggered && e.hp <= e.maxHp * 0.55) {
      e.phase2Triggered = true;
      e.speed *= 1.16;
      e.telegraphType = 'holy_halo';
      this.executeEnemyAttack(e);
      this.showBanner('GOLDEN HAMMER DRAWN', 'Margit intensifies his assault!', 2.6);
    }

    if (e.hp <= 0 && e.state !== 'dying') {
      this.handleEnemyKilled(e);
    }
  }

  private handleEnemyKilled(e: EnemyEntity) {
    e.state = 'dying';
    e.koTimer = 0.34;
    e.hasAttackToken = false;
    this.kills += 1;
    if (e.isBoss) this.bossesSlain += 1;
    this.hitstopTimer = Math.max(this.hitstopTimer, e.isBoss ? 0.075 : 0.032);
    this.trauma = Math.min(1, this.trauma + (e.isBoss ? 0.8 : 0.22));
    this.spawnBurst(e.x, e.y, e.isBoss ? '#facc15' : '#fde047', e.isBoss ? 36 : 14, 165);

    const moteCount = e.isBoss ? 6 : 3;
    const perMote = Math.max(1, Math.round(e.runeReward / moteCount));
    for (let m = 0; m < moteCount; m++) {
      const ang = (m / moteCount) * Math.PI * 2 + Math.random() * 0.6;
      const spd = 85 + Math.random() * 90;
      this.pickups.push({
        id: this.nextEntityId++,
        x: e.x,
        y: e.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        amount: m === moteCount - 1 ? Math.max(1, e.runeReward - perMote * (moteCount - 1)) : perMote,
        life: 16,
        delay: 0.24,
      });
    }

    if (this.stats.lifestealOnKill > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + this.stats.lifestealOnKill);
      this.stats.fp = Math.min(this.stats.maxFp, this.stats.fp + 5);
    }

    if (this.stats.rotExplosionOnKill) {
      const sporeCount = 6;
      const sporeDmg = Math.max(12, Math.round(this.getEffectiveAttackPower() * 0.55));
      this.spawnBurst(e.x, e.y, '#fb7185', 16, 145);
      for (let s = 0; s < sporeCount; s++) {
        const ang = (s / sporeCount) * Math.PI * 2 + Math.random() * 0.3;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          x: e.x,
          y: e.y,
          vx: Math.cos(ang) * 265,
          vy: Math.sin(ang) * 265,
          radius: 7,
          damage: sporeDmg,
          life: 1.05,
          maxLife: 1.05,
          color: '#fb7185',
          kind: 'rot_spore',
          statusKind: 'rot',
          statusBuildup: 34,
          pierce: 1,
        });
      }
    }

    if (e.isBoss) {
      this.smithingStones += 1;
    }

    // Spawn a glowing Dormant Power Boss Reward Orb (3-Card Picker) when any boss falls!
    if (e.isBoss && !e.isSuperBoss) {
      const carriedIds = [...this.rightHandSlots, ...this.leftHandSlots]
        .filter((s): s is WeaponInstance => s !== null)
        .map((s) => s.defId);
      const cards = rollBossRewardCards(
        this.ownedBoons.map((b) => b.id),
        carriedIds,
        e.dropsWeaponId
      );
      const dropX = e.kind === 'morgott' ? e.x - 95 : e.x;
      const dropY = e.kind === 'morgott' ? e.y + 45 : e.y;
      this.bossRewardDrops.push({
        id: `drop_${this.nextEntityId++}`,
        x: dropX,
        y: dropY,
        bossName: e.name,
        cards,
      });
    }

    if (e.kind === 'margit' && this.dayPhase === 'night1') {
      this.dayPhase = 'day2';
      this.phaseElapsed = 0;
      this.ring = computeRingState('day2', 0, this.night2Region.x, this.night2Region.y);
      this.stats.flasks = this.stats.maxFlasks;
      soundEngine.playGraceRest();
      this.showBanner(
        'NIGHT I CLEARED',
        `Claim Margit's Dormant Power Orb [F] · Day II Ring shifts toward ${this.night2Region.name}`,
        4.6
      );
      this.emitHud();
    } else if (e.kind === 'morgott' && this.dayPhase === 'night2') {
      this.dayPhase = 'nightlord_gate';
      this.phaseElapsed = 0;
      this.nightPortalActive = true;
      this.nightPortalX = this.night2Region.x;
      this.nightPortalY = this.night2Region.y;
      this.ring = computeRingState('nightlord_gate', 0, this.night2Region.x, this.night2Region.y);
      this.stats.flasks = this.stats.maxFlasks;
      soundEngine.playBossAwaken();
      const targetExp =
        NIGHTLORD_EXPEDITIONS.find((ex) => ex.id === this.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[1];
      this.showBanner(
        'DARK WINDOW OPENED',
        `Claim Morgott’s Orb [F], then step into the Dark Window to face ${targetExp.bossName}!`,
        5.2
      );
      this.emitHud();
    } else if (e.isSuperBoss) {
      soundEngine.playVictory();
      this.finalizeOutcome(true);
    } else if (e.isBoss) {
      this.showBanner('DORMANT POWER DROPPED', `Approach ${e.name}'s Orb & press [F] to pick 1 of 3 Rewards`, 3.4);
    }
  }

  private updateEnemies(dt: number) {
    const worldSize = this.getActiveWorldSize();
    const px = this.playerX;
    const py = this.playerY;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.frostTimer > 0) e.frostTimer = Math.max(0, e.frostTimer - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.rotTimer > 0 && e.state !== 'dying') {
        e.rotTimer -= dt;
        e.rotTickTimer -= dt;
        if (e.rotTickTimer <= 0) {
          e.rotTickTimer = 0.8;
          const rotDmg = Math.max(6, Math.round(e.maxHp * 0.032));
          e.hp -= rotDmg;
          this.spawnBurst(e.x, e.y, '#fb7185', 4, 55);
          this.spawnFloatingText(e.x, e.y - e.radius - 8, `${rotDmg}`, '#fb7185', false);
          if (e.hp <= 0) {
            if (e.kind === 'training_dummy') {
              e.hp = e.maxHp;
              e.rotTimer = 0;
              e.rotMeter = 0;
              this.spawnFloatingText(e.x, e.y - e.radius - 26, 'TARGET RESET', '#fde047', true);
            } else {
              this.handleEnemyKilled(e);
              continue;
            }
          }
        }
      }

      if (e.blackflameTimer && e.blackflameTimer > 0 && e.state !== 'dying') {
        e.blackflameTimer -= dt;
        e.blackflameTickTimer = (e.blackflameTickTimer ?? 0.6) - dt;
        if (e.blackflameTickTimer <= 0) {
          e.blackflameTickTimer = 0.6;
          const bfDmg = Math.max(8, Math.min(180, Math.round(e.maxHp * (e.isBoss ? 0.018 : 0.045))));
          e.hp -= bfDmg;
          this.spawnBurst(e.x, e.y, '#e2e8f0', 4, 65);
          this.spawnFloatingText(e.x, e.y - e.radius - 14, `${bfDmg}`, '#e2e8f0', false);
          if (e.hp <= 0) {
            if (e.kind === 'training_dummy') {
              e.hp = e.maxHp;
              e.blackflameTimer = 0;
              this.spawnFloatingText(e.x, e.y - e.radius - 26, 'TARGET RESET', '#fde047', true);
            } else {
              this.handleEnemyKilled(e);
              continue;
            }
          }
        }
      }

      if (e.kind === 'training_dummy') {
        e.vx = 0;
        e.vy = 0;
        e.state = 'idle';
        continue;
      }

      if (e.state === 'dying') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.88;
        e.vy *= 0.88;
        if (e.koTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = px - e.x;
      const dy = py - e.y;
      const distSq = dx * dx + dy * dy;

      // Fast-path for distant stationed idle enemies (keeps 680+ enemies ultra smooth at 60fps!)
      if (e.state === 'idle') {
        const aggroSq = e.aggroRadius * e.aggroRadius;
        if (distSq > aggroSq || this.flight.active) {
          continue;
        }
        if (shouldEnemyAggro(Math.sqrt(distSq), e.aggroRadius)) {
          e.state = 'chase';
          if (e.isBoss && !e.isNightBoss) {
            soundEngine.playBossAwaken();
          }
        }
        continue;
      }

      const dist = Math.sqrt(distSq);
      const distFromHome = Math.hypot(e.x - e.homeX, e.y - e.homeY);
      const angleToPlayer = Math.atan2(dy, dx);
      const frostMult = e.frostTimer > 0 ? 0.68 : 1;

      if (e.state === 'staggered') {
        e.stateTimer -= dt;
        e.vx *= 0.88;
        e.vy *= 0.88;
        if (e.stateTimer <= 0) e.state = 'chase';
      } else if (e.state === 'returning') {
        const hdx = e.homeX - e.x;
        const hdy = e.homeY - e.y;
        const hdist = Math.hypot(hdx, hdy);
        if (!this.flight.active && shouldEnemyAggro(dist, e.aggroRadius * 0.85)) {
          e.state = 'chase';
        } else if (hdist < 24) {
          e.state = 'idle';
          e.vx = 0;
          e.vy = 0;
          continue;
        } else {
          e.facingAngle = Math.atan2(hdy, hdx);
          e.vx = (hdx / hdist) * e.speed * 0.9;
          e.vy = (hdy / hdist) * e.speed * 0.9;
        }
      } else if (e.state === 'chase') {
        if ((!e.isNightBoss && shouldEnemyLeash(distFromHome, e.leashRadius) && dist > e.aggroRadius * 1.45) || this.flight.active) {
          if (!e.isNightBoss) {
            e.state = 'returning';
            e.hasAttackToken = false;
            continue;
          }
        }

        e.facingAngle = angleToPlayer;
        const moveSpd = e.speed * frostMult;
        const isRangedKind = e.kind === 'scholar' || e.kind === 'albinauric' || e.kind === 'loretta';

        if (isRangedKind) {
          if (dist < 145) {
            e.vx = -Math.cos(angleToPlayer) * moveSpd;
            e.vy = -Math.sin(angleToPlayer) * moveSpd;
          } else if (dist > 275) {
            e.vx = Math.cos(angleToPlayer) * moveSpd;
            e.vy = Math.sin(angleToPlayer) * moveSpd;
          } else {
            e.vx = -Math.sin(angleToPlayer) * moveSpd * 0.65;
            e.vy = Math.cos(angleToPlayer) * moveSpd * 0.65;
          }
          if (dist < 340 && e.attackCooldown <= 0 && (e.isBoss || canClaimAttackToken(this.enemies, 4))) {
            e.hasAttackToken = true;
            e.state = 'windup';
            e.telegraphType = e.abilityPool[Math.floor(Math.random() * e.abilityPool.length)] || 'ranged';
            e.stateTimer = e.telegraphDuration;
            e.targetX = px;
            e.targetY = py;
            soundEngine.playEnemyTelegraph();
          }
        } else {
          const triggerRange = e.isBoss ? 225 : e.kind === 'crucible' || e.kind === 'banished_knight' ? 105 : 80;
          e.vx = Math.cos(angleToPlayer) * moveSpd;
          e.vy = Math.sin(angleToPlayer) * moveSpd;

          if (dist <= triggerRange && e.attackCooldown <= 0 && (e.isBoss || canClaimAttackToken(this.enemies, 4))) {
            e.hasAttackToken = true;
            e.state = 'windup';
            e.targetX = px;
            e.targetY = py;
            const pool = e.abilityPool.length > 0 ? e.abilityPool : ['slash' as const];
            e.telegraphType = pool[Math.floor(Math.random() * pool.length)];
            e.stateTimer = e.telegraphDuration;
            soundEngine.playEnemyTelegraph();
          }
        }
      } else if (e.state === 'windup') {
        e.vx *= 0.8;
        e.vy *= 0.8;
        e.stateTimer -= dt;
        if (e.telegraphType !== 'charge') {
          e.facingAngle = Math.atan2(e.targetY - e.y, e.targetX - e.x);
        }
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = e.telegraphType === 'charge' ? 0.32 : 0.16;
          this.executeEnemyAttack(e);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (e.telegraphType === 'charge') {
          const ang = e.facingAngle;
          const dashSpd = e.isBoss ? 410 : 320;
          e.vx = Math.cos(ang) * dashSpd;
          e.vy = Math.sin(ang) * dashSpd;
          if (checkCircleOverlap(e.x, e.y, e.radius + 9, px, py, this.playerRadius)) {
            this.applyPlayerDamage(e.damage, false);
            e.state = 'recover';
            e.stateTimer = 0.52;
            e.hasAttackToken = false;
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'recover';
          e.stateTimer = e.isSuperBoss ? 0.26 : e.isBoss ? 0.34 : 0.52;
          e.attackCooldown = e.isSuperBoss ? 0.5 : e.isBoss ? 0.64 : 0.96;
          e.hasAttackToken = false;
        }
      } else if (e.state === 'recover') {
        e.vx *= 0.85;
        e.vy *= 0.85;
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = 'chase';
      }

      const prevEx = e.x;
      const prevEy = e.y;
      e.x = Math.max(40, Math.min(worldSize - 40, e.x + e.vx * dt));
      e.y = Math.max(40, Math.min(worldSize - 40, e.y + e.vy * dt));
      e.walkDist += Math.hypot(e.x - prevEx, e.y - prevEy);

      for (const obs of this.obstacles) {
        if (Math.abs(e.x - obs.x) > 80 || Math.abs(e.y - obs.y) > 80) continue;
        const odx = e.x - obs.x;
        const ody = e.y - obs.y;
        const odist = Math.hypot(odx, ody);
        const minD = e.radius + obs.radius;
        if (odist < minD && odist > 0.001) {
          e.x = obs.x + (odx / odist) * minD;
          e.y = obs.y + (ody / odist) * minD;
        }
      }
    }
  }

  private executeEnemyAttack(e: EnemyEntity) {
    const ang = Math.atan2(this.playerY - e.y, this.playerX - e.x);

    switch (e.telegraphType) {
      case 'ranged': {
        const count = e.isSuperBoss ? 5 : e.isBoss ? 3 : e.kind === 'albinauric' ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const spread = count > 1 ? (i - (count - 1) / 2) * 0.22 : 0;
          const a = ang + spread;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x + Math.cos(a) * e.radius,
            y: e.y + Math.sin(a) * e.radius,
            vx: Math.cos(a) * (e.isSuperBoss ? 395 : e.isBoss ? 360 : 280),
            vy: Math.sin(a) * (e.isSuperBoss ? 395 : e.isBoss ? 360 : 280),
            radius: 7,
            damage: e.damage,
            life: 1.8,
            maxLife: 1.8,
            color: e.kind === 'margit' || e.kind === 'morgott' ? '#fde047' : '#38bdf8',
            kind: e.kind === 'margit' || e.kind === 'morgott' ? 'omen_dagger' : 'enemy_bolt',
          });
        }
        return;
      }
      case 'slam': {
        const slamRadius = e.isSuperBoss ? 145 : e.isBoss ? 115 : 80;
        this.hazards.push({
          id: this.nextEntityId++,
          x: e.targetX,
          y: e.targetY,
          radius: slamRadius,
          timer: 0.22,
          maxTimer: 0.22,
          damage: e.damage,
          fromPlayer: false,
          kind: 'slam_telegraph',
          triggered: false,
        });
        return;
      }
      case 'fire_sweep': {
        const reach = e.isBoss ? 145 : 95;
        this.slashes.push({ x: e.x, y: e.y, angle: e.facingAngle, reach, arc: 2.2, color: '#f97316', life: 0.25, maxLife: 0.25 });
        if (checkArcHit(e.x, e.y, e.facingAngle, reach, 1.15, this.playerX, this.playerY, this.playerRadius)) {
          this.applyPlayerDamage(e.damage, false);
        }
        [-0.35, 0, 0.35].forEach((off) => {
          const a = e.facingAngle + off;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 275,
            vy: Math.sin(a) * 275,
            radius: 9,
            damage: Math.round(e.damage * 0.72),
            life: 1.5,
            maxLife: 1.5,
            color: '#fb923c',
            kind: 'nightflame_orb',
          });
        });
        return;
      }
      case 'nova_aoe': {
        this.hazards.push({
          id: this.nextEntityId++,
          x: e.x,
          y: e.y,
          radius: e.isSuperBoss ? 185 : 140,
          timer: 0.28,
          maxTimer: 0.28,
          damage: Math.round(e.damage * 1.1),
          fromPlayer: false,
          kind: 'nightflame_burst',
          triggered: false,
        });
        return;
      }
      case 'frost_storm': {
        this.hazards.push({
          id: this.nextEntityId++,
          x: e.targetX,
          y: e.targetY,
          radius: 130,
          timer: 0.3,
          maxTimer: 0.3,
          damage: e.damage,
          fromPlayer: false,
          kind: 'frost_nova',
          triggered: false,
        });
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + e.facingAngle;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 245,
            vy: Math.sin(a) * 245,
            radius: 8,
            damage: Math.round(e.damage * 0.68),
            life: 1.6,
            maxLife: 1.6,
            color: '#7dd3fc',
            kind: 'enemy_bolt',
          });
        }
        return;
      }
      case 'bleed_flurry': {
        this.slashes.push({ x: e.x, y: e.y, angle: e.facingAngle, reach: 120, arc: 2.0, color: '#dc2626', life: 0.24, maxLife: 0.24 });
        if (checkArcHit(e.x, e.y, e.facingAngle, 120, 1.05, this.playerX, this.playerY, this.playerRadius)) {
          this.applyPlayerDamage(Math.round(e.damage * 1.12), false);
        }
        [-0.25, 0.25].forEach((off) => {
          const a = ang + off;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 325,
            vy: Math.sin(a) * 325,
            radius: 8,
            damage: Math.round(e.damage * 0.72),
            life: 1.4,
            maxLife: 1.4,
            color: '#ef4444',
            kind: 'omen_dagger',
          });
        });
        return;
      }
      case 'lightning_call': {
        for (let l = 0; l < 3; l++) {
          const ox = l === 0 ? 0 : (Math.random() - 0.5) * 160;
          const oy = l === 0 ? 0 : (Math.random() - 0.5) * 160;
          this.hazards.push({
            id: this.nextEntityId++,
            x: this.playerX + ox,
            y: this.playerY + oy,
            radius: 75,
            timer: 0.36 + l * 0.14,
            maxTimer: 0.36 + l * 0.14,
            damage: Math.round(e.damage * 0.95),
            fromPlayer: false,
            kind: 'lightning_strike',
            triggered: false,
          });
        }
        return;
      }
      case 'holy_halo': {
        const count = e.isBoss ? 8 : 5;
        for (let k = 0; k < count; k++) {
          const a = (k / count) * Math.PI * 2 + e.facingAngle;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * 260,
            vy: Math.sin(a) * 260,
            radius: 9,
            damage: Math.round(e.damage * 0.75),
            life: 1.75,
            maxLife: 1.75,
            color: '#fde047',
            kind: 'holy_wave',
          });
        }
        return;
      }
      case 'rot_burst': {
        this.hazards.push({
          id: this.nextEntityId++,
          x: e.targetX,
          y: e.targetY,
          radius: 105,
          timer: 0.32,
          maxTimer: 0.32,
          damage: e.damage,
          fromPlayer: false,
          kind: 'rot_pool',
          triggered: false,
        });
        return;
      }
      case 'void_meteor': {
        const count = e.isSuperBoss ? 5 : 3;
        for (let m = 0; m < count; m++) {
          const ox = m === 0 ? 0 : (Math.random() - 0.5) * 240;
          const oy = m === 0 ? 0 : (Math.random() - 0.5) * 240;
          this.hazards.push({
            id: this.nextEntityId++,
            x: this.playerX + ox,
            y: this.playerY + oy,
            radius: 88,
            timer: 0.42 + m * 0.16,
            maxTimer: 0.42 + m * 0.16,
            damage: Math.round(e.damage * 1.1),
            fromPlayer: false,
            kind: 'void_meteor',
            triggered: false,
          });
        }
        return;
      }
      default: {
        const reach = 62;
        this.slashes.push({ x: e.x, y: e.y, angle: e.facingAngle, reach, arc: 1.4, color: '#ef4444', life: 0.15, maxLife: 0.15 });
        if (checkArcHit(e.x, e.y, e.facingAngle, reach, 0.8, this.playerX, this.playerY, this.playerRadius)) {
          this.applyPlayerDamage(e.damage, false);
        }
      }
    }
  }

  private applyPlayerDamage(rawDmg: number, bypassIframes: boolean) {
    if (this.flight.active) return;
    if (!bypassIframes && this.iframeTimer > 0) return;
    if (this.defeatDelayTimer > 0 || this.screenState !== 'playing') return;

    const guardPct = this.getTotalGuardReductionPct();
    let mitigated = Math.max(1, Math.round(rawDmg * (1 - guardPct)));
    if (!bypassIframes && this.stats.goldenVow && this.goldenVowCooldown <= 0) {
      mitigated = Math.max(1, Math.round(mitigated * 0.5));
      this.goldenVowCooldown = 12.0;
      this.spawnBurst(this.playerX, this.playerY, '#fde047', 16, 130);
      this.spawnFloatingText(this.playerX, this.playerY - 34, 'SACRED WARD', '#fde047', true);
    }

    this.stats.hp = Math.max(0, this.stats.hp - mitigated);
    this.playerHitFlash = 0.14;
    if (!bypassIframes) {
      this.iframeTimer = 0.36;
      this.trauma = Math.min(1, this.trauma + 0.38);
      soundEngine.playPlayerHurt();
      if (this.stats.thornsOnHit) {
        const thornDmg = Math.max(14, Math.round(this.getEffectiveAttackPower() * 0.85));
        this.slashes.push({
          x: this.playerX,
          y: this.playerY,
          angle: this.aimAngle,
          reach: 120,
          arc: Math.PI * 2,
          color: '#ef4444',
          life: 0.2,
          maxLife: 0.2,
          lineWidth: 5,
        });
        this.spawnBurst(this.playerX, this.playerY, '#dc2626', 18, 160);
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 130 + e.radius) {
            this.damageEnemy(e, 1.0, false, 150, 'bleed', 42, thornDmg);
          }
        }
      }
    }
    this.spawnFloatingText(this.playerX, this.playerY - 22, `-${mitigated}`, '#ef4444', false);

    if (this.sceneMode === 'roundtable_hold') {
      this.stats.hp = Math.max(1, this.stats.hp - mitigated);
      return;
    }

    if (this.stats.hp <= 0) {
      this.defeatDelayTimer = 0.52;
      this.pendingDeathIsReal = isPermadeathPhase(this.dayPhase);
      this.trauma = 0.75;
      soundEngine.playDefeat();
      this.spawnBurst(this.playerX, this.playerY, '#dc2626', 28, 150);
    }
  }

  private respawnNearDeath() {
    const deathX = this.playerX;
    const deathY = this.playerY;
    let droppedAmount = 0;

    if (this.stats.runes > 0) {
      droppedAmount = this.stats.runes;
      this.lostRunes = {
        x: deathX,
        y: deathY,
        amount: droppedAmount,
      };
      this.stats.runes = 0;
    }

    const activeFoes = this.enemies
      .filter((e) => e.state !== 'dying' && Math.hypot(e.x - deathX, e.y - deathY) < 700)
      .map((e) => ({ x: e.x, y: e.y, radius: e.radius }));

    const spawn = findSafeRespawnNearDeath(
      deathX,
      deathY,
      this.ring,
      this.obstacles,
      this.getActiveWorldSize(),
      activeFoes
    );

    this.playerX = spawn.x;
    this.playerY = spawn.y;
    this.playerVx = 0;
    this.playerVy = 0;
    this.attackTimer = 0;
    this.rollTimer = 0;
    this.playerHitFlash = 0;
    this.nightflameTickTimer = 0;
    this.iframeTimer = 2.2;

    this.stats.hp = this.stats.maxHp;
    this.stats.ghostHp = this.stats.maxHp;
    this.stats.fp = this.stats.maxFp;
    this.stats.stamina = this.stats.maxStamina;
    this.stats.flasks = this.stats.maxFlasks;

    // Clear enemy projectiles right around the respawn spot and briefly stagger close mobs
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.fromPlayer && Math.hypot(p.x - spawn.x, p.y - spawn.y) < 220) {
        this.projectiles.splice(i, 1);
      }
    }
    for (const e of this.enemies) {
      if (e.state !== 'dying' && !e.isBoss && Math.hypot(e.x - spawn.x, e.y - spawn.y) < 160) {
        e.state = 'staggered';
        e.stateTimer = 0.9;
        e.hasAttackToken = false;
      }
    }

    soundEngine.playGraceRest();
    this.spawnBurst(spawn.x, spawn.y, '#fde047', 22, 130);
    if (droppedAmount > 0) {
      this.spawnBurst(deathX, deathY, '#facc15', 22, 110);
      this.showBanner(
        'YOU FELL · RUNES DROPPED',
        `Respawned nearby · Return to your golden beacon & press [F] to reclaim ${droppedAmount} Runes`,
        4.2
      );
    } else {
      this.showBanner(
        'YOU FELL',
        'Respawned near your place of death · Only Night Bosses end the expedition',
        3.2
      );
    }
    this.clearInputs();
    this.emitHud();
  }

  private updateProjectiles(dt: number) {
    const worldSize = this.getActiveWorldSize();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.fromPlayer && p.kind === 'rot_spore') {
        let target: EnemyEntity | null = null;
        let bestSq = 280 * 280;
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          const dSq = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
          if (dSq < bestSq) {
            bestSq = dSq;
            target = e;
          }
        }
        if (target) {
          const desired = Math.atan2(target.y - p.y, target.x - p.x);
          const spd = Math.max(180, Math.hypot(p.vx, p.vy));
          p.vx += (Math.cos(desired) * spd - p.vx) * Math.min(1, dt * 6);
          p.vy += (Math.sin(desired) * spd - p.vy) * Math.min(1, dt * 6);
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      let remove = p.life <= 0 || p.x < 0 || p.x > worldSize || p.y < 0 || p.y > worldSize;

      if (!remove) {
        for (const obs of this.obstacles) {
          if (Math.abs(p.x - obs.x) > 55 || Math.abs(p.y - obs.y) > 55) continue;
          if (checkCircleOverlap(p.x, p.y, p.radius, obs.x, obs.y, obs.radius)) {
            this.spawnBurst(p.x, p.y, p.color, 5, 65);
            remove = true;
            break;
          }
        }
      }

      if (!remove && p.fromPlayer) {
        for (const e of this.enemies) {
          if (e.state === 'dying') continue;
          if (Math.abs(p.x - e.x) > 65 || Math.abs(p.y - e.y) > 65) continue;
          if (checkCircleOverlap(p.x, p.y, p.radius, e.x, e.y, e.radius)) {
            this.damageEnemy(
              e,
              p.damage / Math.max(1, this.stats.baseDamage),
              true,
              90,
              p.statusKind ?? 'none',
              p.statusBuildup ?? 0
            );
            if (p.pierce && p.pierce > 1) {
              p.pierce -= 1;
            } else {
              remove = true;
            }
            break;
          }
        }
      } else if (!remove && !p.fromPlayer) {
        if (checkCircleOverlap(p.x, p.y, p.radius, this.playerX, this.playerY, this.playerRadius)) {
          this.applyPlayerDamage(p.damage, false);
          remove = true;
        }
      }

      if (remove) this.projectiles.splice(i, 1);
    }
  }

  private updateHazards(dt: number) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;

      if (h.kind === 'soulblood_sigil') {
        if (Math.random() < 0.35) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * h.radius;
          this.spawnBurst(h.x + Math.cos(ang) * r, h.y + Math.sin(ang) * r, '#c084fc', 1, 35);
        }
        if (!h.triggered) {
          h.triggered = true;
          for (const e of this.enemies) {
            if (e.state !== 'dying' && checkCircleOverlap(h.x, h.y, h.radius, e.x, e.y, e.radius)) {
              this.damageEnemy(e, h.damage / Math.max(1, this.stats.baseDamage), false, 120);
            }
          }
        }
      } else if (h.timer <= 0 && !h.triggered) {
        h.triggered = true;
        if (h.fromPlayer) {
          for (const e of this.enemies) {
            if (e.state !== 'dying' && checkCircleOverlap(h.x, h.y, h.radius, e.x, e.y, e.radius)) {
              this.damageEnemy(e, h.damage / Math.max(1, this.stats.baseDamage), false, 220);
            }
          }
        } else {
          const burstColor =
            h.kind === 'frost_nova'
              ? '#7dd3fc'
              : h.kind === 'lightning_strike'
              ? '#facc15'
              : h.kind === 'rot_pool'
              ? '#fb7185'
              : h.kind === 'void_meteor'
              ? '#a855f7'
              : '#f59e0b';
          this.spawnBurst(h.x, h.y, burstColor, 22, 160);
          this.trauma = Math.min(1, this.trauma + 0.3);
          if (checkCircleOverlap(h.x, h.y, h.radius, this.playerX, this.playerY, this.playerRadius)) {
            this.applyPlayerDamage(h.damage, false);
          }
        }
      }

      if (h.timer <= 0) this.hazards.splice(i, 1);
    }
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      pk.life -= dt;
      if (pk.delay > 0) {
        pk.delay -= dt;
        pk.x += pk.vx * dt;
        pk.y += pk.vy * dt;
        pk.vx *= 0.9;
        pk.vy *= 0.9;
      } else {
        // Magnetic Rune absorption straight into character from across the screen!
        const dx = this.playerX - pk.x;
        const dy = this.playerY - pk.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 1100) {
          const pullSpeed = Math.min(760, 290 + Math.max(0, 600 - dist) * 0.8);
          pk.x += (dx / Math.max(1, dist)) * pullSpeed * dt;
          pk.y += (dy / Math.max(1, dist)) * pullSpeed * dt;
        }
        if (dist < 28) {
          this.stats.runes += pk.amount;
          soundEngine.playRunePickup();
          this.spawnBurst(this.playerX, this.playerY - 8, '#fde047', 4, 65);
          this.spawnFloatingText(this.playerX, this.playerY - 26, `+${pk.amount} Runes`, '#fde047', false);
          this.pickups.splice(i, 1);
          continue;
        }
      }
      if (pk.life <= 0) this.pickups.splice(i, 1);
    }
  }

  private checkCampClears() {
    for (const c of this.camps) {
      if (c.cleared) continue;
      const remaining = this.enemies.some((e) => e.campId === c.id && e.state !== 'dying');
      if (!remaining) {
        c.cleared = true;
        this.smithingStones += 1;
        soundEngine.playGraceRest();
        this.showBanner('ENCAMPMENT CLEARED', `Claim Relic Chest at ${c.name} [F] · +1 Smithing Stone`, 3.2);
      }
    }
  }

  private clampToRoundtableWalkable() {
    const px = this.playerX;
    const py = this.playerY;
    const hallCx = 700;
    const hallCy = 520;
    const hallR = 252;

    const rects = [
      { minX: 356, maxX: 525, minY: 460, maxY: 580 }, // West Armory Wing
      { minX: 875, maxX: 1044, minY: 460, maxY: 580 }, // East Relic Wing
      { minX: 625, maxX: 775, minY: 278, maxY: 390 }, // North Hearth Alcove
      { minX: 625, maxX: 775, minY: 690, maxY: 815 }, // South Corridor
      { minX: 452, maxX: 948, minY: 800, maxY: 1142 }, // Sparring Grounds Courtyard
    ];

    if (Math.hypot(px - hallCx, py - hallCy) <= hallR) return;
    for (const r of rects) {
      if (px >= r.minX && px <= r.maxX && py >= r.minY && py <= r.maxY) return;
    }

    // Clamp to nearest walkable shape
    const hdx = px - hallCx;
    const hdy = py - hallCy;
    const hd = Math.max(0.001, Math.hypot(hdx, hdy));
    let bestX = hallCx + (hdx / hd) * hallR;
    let bestY = hallCy + (hdy / hd) * hallR;
    let bestDistSq = (px - bestX) ** 2 + (py - bestY) ** 2;

    for (const r of rects) {
      const cx = Math.max(r.minX, Math.min(r.maxX, px));
      const cy = Math.max(r.minY, Math.min(r.maxY, py));
      const dSq = (px - cx) ** 2 + (py - cy) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestY = cy;
      }
    }

    this.playerX = bestX;
    this.playerY = bestY;
  }

  private resolveObstacleCollisions(clampWorld: boolean) {
    const worldSize = this.getActiveWorldSize();
    if (clampWorld) {
      if (this.sceneMode === 'roundtable_hold') {
        this.clampToRoundtableWalkable();
      } else {
        this.playerX = Math.max(36, Math.min(worldSize - 36, this.playerX));
        this.playerY = Math.max(36, Math.min(worldSize - 36, this.playerY));
      }
    }
    for (const obs of this.obstacles) {
      if (Math.abs(this.playerX - obs.x) > 70 || Math.abs(this.playerY - obs.y) > 70) continue;
      const dx = this.playerX - obs.x;
      const dy = this.playerY - obs.y;
      const dist = Math.hypot(dx, dy);
      const minD = this.playerRadius + obs.radius;
      if (dist < minD && dist > 0.001) {
        this.playerX = obs.x + (dx / dist) * minD;
        this.playerY = obs.y + (dy / dist) * minD;
      }
    }
  }

  private finalizeOutcome(victory: boolean) {
    const activeBoss = this.enemies.find((e) => e.isNightBoss && e.isBoss && e.state !== 'dying');
    const bossPct = activeBoss ? Math.round((activeBoss.hp / activeBoss.maxHp) * 100) : victory ? 0 : 100;
    const campsCleared = this.camps.filter((c) => c.cleared).length;
    const score = this.kills * 100 + this.bossesSlain * 500 + campsCleared * 450 + this.stats.level * 250 + (victory ? 5000 : 0);

    this.runSnapshot = {
      victory,
      phaseReached: this.ring.phaseLabel,
      level: this.stats.level,
      kills: this.kills,
      bossesSlain: this.bossesSlain,
      campsCleared,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      bossHpRemainingPct: bossPct,
      score,
    };
    this.screenState = victory ? 'victory' : 'defeat';
    this.clearInputs();
    this.syncBodyState();
    this.emitHud();
  }

  private showBanner(title: string, subtitle: string, duration = 3.0) {
    this.bannerText = title;
    this.bannerSubtext = subtitle;
    this.bannerTimer = duration;
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIdx];
      this.particleIdx = (this.particleIdx + 1) % MAX_PARTICLES;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd;
      p.maxLife = 0.25 + Math.random() * 0.35;
      p.life = p.maxLife;
      p.size = 2 + Math.floor(Math.random() * 3);
      p.color = color;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, isCrit: boolean) {
    const f = this.floatingTexts[this.textIdx];
    this.textIdx = (this.textIdx + 1) % MAX_FLOATING_TEXTS;
    f.active = true;
    f.x = x;
    f.y = y;
    f.vy = -34;
    f.text = text;
    f.color = color;
    f.maxLife = 0.72;
    f.life = 0.72;
    f.isCrit = isCrit;
  }

  // ==================== RENDERER ====================
  private render() {
    const ctx = this.ctx;
    const w = this.viewW;
    const h = this.viewH;
    ctx.imageSmoothingEnabled = false;

    const shakeMag = this.trauma * this.trauma * 12;
    const shakeX = shakeMag > 0.2 ? Math.round((Math.random() * 2 - 1) * shakeMag) : 0;
    const shakeY = shakeMag > 0.2 ? Math.round((Math.random() * 2 - 1) * shakeMag) : 0;
    const camLeft = Math.round(this.camX - w / 2) + shakeX;
    const camTop = Math.round(this.camY - h / 2) + shakeY;

    ctx.fillStyle =
      this.sceneMode === 'nightlord_arena'
        ? '#07060f'
        : this.sceneMode === 'roundtable_hold'
        ? '#09090d'
        : '#12181d';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(-camLeft, -camTop);

    if (this.sceneMode === 'roundtable_hold') {
      this.renderRoundtableHoldTerrain(ctx);
      this.renderHazards(ctx);
      this.renderGracesChestsAndLoot(ctx, camLeft, camTop, w, h);
      this.renderRoundtableStations(ctx);
    } else {
      this.renderTerrain(ctx, camLeft, camTop, w, h);
      if (this.sceneMode === 'limveld') {
        this.renderSanctuaryAndCamps(ctx, camLeft, camTop, w, h);
      }
      this.renderHazards(ctx);
      this.renderGracesChestsAndLoot(ctx, camLeft, camTop, w, h);
      if (this.nightPortalActive) {
        this.renderDarkWindowPortal(ctx);
      }
    }

    for (const pk of this.pickups) {
      if (pk.x < camLeft - 24 || pk.x > camLeft + w + 24 || pk.y < camTop - 24 || pk.y > camTop + h + 24) continue;
      const bob = Math.round(Math.sin(this.elapsedSeconds * 6 + pk.id) * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fillRect(Math.round(pk.x - 6), Math.round(pk.y - 6 + bob), 12, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(pk.x - 4), Math.round(pk.y - 4 + bob), 8, 8);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(Math.round(pk.x - 2), Math.round(pk.y - 2 + bob), 4, 4);
    }

    this.renderObstacles(ctx, camLeft, camTop, w, h);
    this.renderEnemies(ctx, camLeft, camTop, w, h);
    this.renderPlayer(ctx);
    this.renderGroundWeaponLabels(ctx, camLeft, camTop, w, h);
    this.renderSlashesAndProjectiles(ctx);
    this.renderParticlesAndTexts(ctx);
    if (this.sceneMode !== 'roundtable_hold') {
      this.renderNightflameRing(ctx, camLeft, camTop, w, h);
    }

    ctx.restore();

    if (this.sceneMode !== 'roundtable_hold') {
      this.renderVignette(ctx, w, h);
    }
    this.minimapFrame++;
    if (this.minimapFrame % 2 === 0 || this.needsStaticRender) {
      this.renderMinimap();
    }
  }

  private renderRoundtableHoldTerrain(ctx: CanvasRenderingContext2D) {
    const mid = ROUNDTABLE_HOLD_SIZE / 2;
    const hallY = 520;

    // Outer heavy stone wall trim
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath();
    ctx.arc(mid, hallY, 276, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(340, 444, 195, 152); // West Armory Wing outer
    ctx.fillRect(865, 444, 195, 152); // East Relic Wing outer
    ctx.fillRect(608, 260, 184, 145); // North Hearth Alcove outer
    ctx.fillRect(608, 680, 184, 140); // South Corridor outer
    ctx.fillRect(435, 785, 530, 380); // Sparring Courtyard outer

    // Interior stone floor
    ctx.fillStyle = '#20242e';
    ctx.beginPath();
    ctx.arc(mid, hallY, 264, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(350, 454, 175, 132); // West Armory floor
    ctx.fillRect(875, 454, 175, 132); // East Relic floor
    ctx.fillRect(620, 274, 160, 120); // North Hearth floor
    ctx.fillRect(620, 690, 160, 125); // South Corridor floor

    // Subtle stone flagstones inside main hall
    ctx.fillStyle = '#262b38';
    for (let gx = 460; gx <= 920; gx += 32) {
      for (let gy = 300; gy <= 740; gy += 32) {
        if (Math.hypot(gx + 16 - mid, gy + 16 - hallY) <= 245 && ((gx / 32 + gy / 32) & 1) === 0) {
          ctx.fillRect(gx, gy, 30, 30);
        }
      }
    }

    // Gilded inlaid ring around the Roundtable
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(mid, hallY, 152, 0, Math.PI * 2);
    ctx.stroke();

    // Warm Hearth fireglow at North alcove
    const hearthPulse = 0.78 + Math.sin(this.elapsedSeconds * 5) * 0.14;
    ctx.fillStyle = `rgba(249, 115, 22, ${0.14 * hearthPulse})`;
    ctx.beginPath();
    ctx.arc(mid, 315, 92, 0, Math.PI * 2);
    ctx.fill();

    // Sparring Grounds sandy courtyard floor
    ctx.fillStyle = '#2b241d';
    ctx.fillRect(445, 795, 510, 355);
    ctx.fillStyle = '#362c22';
    for (let sx = 460; sx < 940; sx += 40) {
      for (let sy = 810; sy < 1130; sy += 40) {
        if (((sx / 40 + sy / 40) & 1) === 0) {
          ctx.fillRect(sx, sy, 36, 36);
        }
      }
    }
    ctx.strokeStyle = '#6e5d3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(445, 795, 510, 355);

    // Sparring target rings under the 2 dummies
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.lineWidth = 1.5;
    for (const dx of [620, 780]) {
      ctx.beginPath();
      ctx.arc(dx, 975, 34, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flickering wall sconces / braziers
    const torchCoords: Array<[number, number]> = [
      [525, 360],
      [875, 360],
      [525, 680],
      [875, 680],
      [375, 470],
      [375, 570],
      [1025, 470],
      [1025, 570],
      [475, 815],
      [925, 815],
    ];
    for (const [tx, ty] of torchCoords) {
      const flicker = 0.75 + Math.sin(this.elapsedSeconds * 8 + tx) * 0.2;
      ctx.fillStyle = `rgba(251, 146, 60, ${0.14 * flicker})`;
      ctx.beginPath();
      ctx.arc(tx, ty - 6, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle zone title painted on stone floor
    ctx.font = 'bold 10px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.fillText('SPARRING GROUNDS', mid, 835);
  }

  private renderRoundtableStations(ctx: CanvasRenderingContext2D) {
    const targetExp =
      NIGHTLORD_EXPEDITIONS.find((e) => e.id === this.selectedNightlordId) ?? NIGHTLORD_EXPEDITIONS[0];

    for (const st of this.hubStations) {
      if (st.kind === 'expedition_table') {
        const pulse = 0.8 + Math.sin(this.elapsedSeconds * 3.5) * 0.16;
        // Shadow & stone dais
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.arc(st.x, st.y + 6, 48, 0, Math.PI * 2);
        ctx.fill();

        // Heavy oak/gilded Roundtable
        ctx.fillStyle = '#4a2e19';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#2d1c10';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 30, 0, Math.PI * 2);
        ctx.fill();

        // Embedded swords around the Roundtable rim
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.25;
          const sx = Math.round(st.x + Math.cos(ang) * 34);
          const sy = Math.round(st.y + Math.sin(ang) * 34);
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(ang + Math.PI / 2);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(-1, -10, 2, 12);
          ctx.fillStyle = '#d4af37';
          ctx.fillRect(-3, 0, 6, 2);
          ctx.restore();
        }

        // Center Expedition Chalice glow colored by selected Nightlord
        ctx.fillStyle = `rgba(250, 204, 21, ${0.22 * pulse})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = targetExp.accentColor;
        ctx.fillRect(st.x - 5, st.y - 5, 10, 10);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(st.x - 2, st.y - 2, 4, 4);
      } else if (st.kind === 'class_select') {
        const spr = getHubStationSprite('mirror');
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(spr, Math.round(st.x - 22), Math.round(st.y - 26), 44, 44);
      } else if (st.kind === 'relic_altar') {
        const spr = getHubStationSprite('altar');
        ctx.fillStyle = 'rgba(129, 140, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(spr, Math.round(st.x - 22), Math.round(st.y - 24), 44, 44);
        // Show small colored pips for currently equipped starting Relics
        this.equippedRelicIds.forEach((rid, idx) => {
          const boon = RELIC_BOONS.find((b) => b.id === rid);
          ctx.fillStyle = boon?.accentColor ?? '#fde047';
          ctx.fillRect(Math.round(st.x - 10 + idx * 9), Math.round(st.y - 22), 5, 5);
        });
      } else if (st.kind === 'sparring_arsenal') {
        const spr = getHubStationSprite('rack');
        ctx.fillStyle = 'rgba(251, 146, 60, 0.14)';
        ctx.beginPath();
        ctx.arc(st.x, st.y, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(spr, Math.round(st.x - 20), Math.round(st.y - 20), 40, 40);
      } else if (st.kind === 'hub_duchess') {
        const spr = getHubStationSprite('duchess');
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(Math.round(st.x - 12), Math.round(st.y + 10), 24, 6);
        ctx.drawImage(spr, Math.round(st.x - 16), Math.round(st.y - 20), 32, 36);
      } else if (st.kind === 'hub_smith') {
        const spr = getHubStationSprite('smith');
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(Math.round(st.x - 12), Math.round(st.y + 10), 24, 6);
        ctx.drawImage(spr, Math.round(st.x - 16), Math.round(st.y - 20), 32, 36);
      }

      // Floating nameplate when nearby
      if (Math.hypot(st.x - this.playerX, st.y - this.playerY) < 150) {
        const tag = st.label.toUpperCase();
        ctx.font = 'bold 10px "Cinzel", serif';
        const tw = ctx.measureText(tag).width;
        const bx = Math.round(st.x - tw / 2 - 8);
        const by = Math.round(st.y - st.radius - 24);
        ctx.fillStyle = 'rgba(9, 11, 16, 0.92)';
        ctx.fillRect(bx, by, tw + 16, 17);
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, tw + 16, 17);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.fillText(tag, Math.round(st.x), by + 12);
      }
    }
  }

  private ensureTerrainPattern(ctx: CanvasRenderingContext2D, abyss: boolean): CanvasPattern | null {
    if (abyss && this.abyssPattern) return this.abyssPattern;
    if (!abyss && this.terrainPattern) return this.terrainPattern;

    const tile = document.createElement('canvas');
    tile.width = 192;
    tile.height = 192;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    const cell = 48;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const tx = c * cell;
        const ty = r * cell;
        const hash = ((c * 73856093) ^ (r * 19349663)) >>> 0;
        if (abyss) {
          tctx.fillStyle = (c + r) % 2 === 0 ? '#0b0916' : '#080611';
          tctx.fillRect(tx, ty, cell, cell);
          if (hash % 3 === 0) {
            tctx.fillStyle = '#2e1065';
            tctx.fillRect(tx + (hash % 34), ty + ((hash >> 3) % 34), 3, 3);
          } else if (hash % 5 === 0) {
            tctx.fillStyle = '#38bdf8';
            tctx.fillRect(tx + 20, ty + 14, 2, 2);
          }
        } else {
          tctx.fillStyle = (c + r) % 2 === 0 ? '#141c1a' : '#111817';
          tctx.fillRect(tx, ty, cell, cell);
          if (hash % 3 === 0) {
            tctx.fillStyle = '#1f2e28';
            tctx.fillRect(tx + (hash % 28), ty + ((hash >> 4) % 28), 4, 6);
            tctx.fillRect(tx + (hash % 28) + 4, ty + ((hash >> 4) % 28) + 2, 2, 4);
          } else if (hash % 2 === 0) {
            tctx.fillStyle = '#252a32';
            tctx.fillRect(tx + 12, ty + 18, 6, 4);
          }
        }
      }
    }
    const pat = ctx.createPattern(tile, 'repeat');
    if (abyss) this.abyssPattern = pat;
    else this.terrainPattern = pat;
    return pat;
  }

  private renderTerrain(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    const abyss = this.sceneMode === 'nightlord_arena';
    const pattern = this.ensureTerrainPattern(ctx, abyss);
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(camLeft, camTop, w, h);
    }

    if (abyss) {
      const mid = NIGHTLORD_ARENA_SIZE / 2;
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.3)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(mid, mid, 620, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mid, mid, 280, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    // Subtle regional atmosphere tint
    const reg = getRegionName(this.camX, this.camY);
    if (reg === 'Caelid Scarlet Wastes') {
      ctx.fillStyle = 'rgba(127, 29, 29, 0.14)';
      ctx.fillRect(camLeft, camTop, w, h);
    } else if (reg === 'Carian Mist Lake') {
      ctx.fillStyle = 'rgba(30, 58, 138, 0.14)';
      ctx.fillRect(camLeft, camTop, w, h);
    } else if (reg === 'Consecrated Frostfield') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
      ctx.fillRect(camLeft, camTop, w, h);
    } else if (reg === 'Leyndell Golden Plateau') {
      ctx.fillStyle = 'rgba(161, 98, 7, 0.09)';
      ctx.fillRect(camLeft, camTop, w, h);
    }

    // Sanctuary cobbled stone plaza
    if (Math.hypot(this.camX - SANCTUARY_X, this.camY - SANCTUARY_Y) < 1200) {
      ctx.fillStyle = '#191e27';
      ctx.beginPath();
      ctx.arc(SANCTUARY_X, SANCTUARY_Y, SANCTUARY_RING_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stone King's Roads radiating North/South/East/West from Sanctuary
    ctx.fillStyle = 'rgba(40, 44, 54, 0.45)';
    ctx.fillRect(SANCTUARY_X - 32, 600, 64, WORLD_SIZE - 1200);
    ctx.fillRect(600, SANCTUARY_Y - 32, WORLD_SIZE - 1200, 64);
  }

  private renderSanctuaryAndCamps(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    // Active Night Ring Arena Circle Highlight
    const activeTarget =
      this.dayPhase === 'day1' || this.dayPhase === 'night1' ? this.night1Region : this.night2Region;
    if (Math.abs(activeTarget.x - this.camX) < 1200 && Math.abs(activeTarget.y - this.camY) < 1200) {
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(activeTarget.x, activeTarget.y, SANCTUARY_RING_RADIUS, 0, Math.PI * 2);
      ctx.stroke();
    }

    const nearestCamp = this.camps.find((c) => !c.cleared);
    if (nearestCamp) {
      for (const g of this.graces) {
        if (g.x < camLeft - 140 || g.x > camLeft + w + 140 || g.y < camTop - 140 || g.y > camTop + h + 140) continue;
        const ang = Math.atan2(nearestCamp.y - g.y, nearestCamp.x - g.x);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -this.elapsedSeconds * 24;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x + Math.cos(ang) * 110, g.y + Math.sin(ang) * 110);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const camp of this.camps) {
      if (camp.x + camp.radius < camLeft || camp.x - camp.radius > camLeft + w || camp.y + camp.radius < camTop || camp.y - camp.radius > camTop + h) continue;
      ctx.fillStyle = camp.cleared ? 'rgba(30, 41, 59, 0.45)' : 'rgba(42, 34, 28, 0.55)';
      ctx.beginPath();
      ctx.arc(camp.x, camp.y, camp.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = camp.cleared ? 'rgba(96, 165, 250, 0.28)' : 'rgba(180, 83, 9, 0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  private renderDarkWindowPortal(ctx: CanvasRenderingContext2D) {
    const x = this.nightPortalX;
    const y = this.nightPortalY;
    const pulse = 1 + Math.sin(this.elapsedSeconds * 4.5) * 0.1;

    ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, 74 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Tall dark window / Nightlord rift monolith
    ctx.fillStyle = '#030208';
    ctx.fillRect(Math.round(x - 24), Math.round(y - 44), 48, 84);
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 3;
    ctx.strokeRect(Math.round(x - 24), Math.round(y - 44), 48, 84);

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - 4, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#c4b5fd';
    ctx.font = 'bold 10px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('DARK WINDOW', x, y - 54);
  }

  private renderGracesChestsAndLoot(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    const graceSprite = getGraceSprite();
    for (const g of this.graces) {
      if (g.x < camLeft - 80 || g.x > camLeft + w + 80 || g.y < camTop - 80 || g.y > camTop + h + 80) continue;
      const pulse = 0.7 + Math.sin(this.elapsedSeconds * 4 + g.x) * 0.2;
      ctx.fillStyle = `rgba(250, 204, 21, ${0.15 * pulse})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(graceSprite, Math.round(g.x - 18), Math.round(g.y - 22), 36, 36);
    }

    const hawkTree = getHawkTreeSprite();
    const hawkBird = getSpiritHawkSprite(Math.floor(this.elapsedSeconds * 5) % 2 === 0);
    for (const hp of this.hawkPerches) {
      if (hp.x < camLeft - 80 || hp.x > camLeft + w + 80 || hp.y < camTop - 80 || hp.y > camTop + h + 80) continue;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(hawkTree, Math.round(hp.x - 20), Math.round(hp.y - 28), 40, 40);
      ctx.drawImage(hawkBird, Math.round(hp.x - 14), Math.round(hp.y - 36), 28, 18);
    }

    for (const c of this.camps) {
      if (!c.cleared) continue;
      if (c.x < camLeft - 60 || c.x > camLeft + w + 60 || c.y < camTop - 60 || c.y > camTop + h + 60) continue;
      const chest = getShrineChestSprite(c.boonClaimed);
      if (!c.boonClaimed) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.drawImage(chest, Math.round(c.x - 16), Math.round(c.y - 12), 32, 24);
    }

    const flaskSprite = getFlaskPickupSprite();
    for (const node of this.lootNodes) {
      if (node.collected) continue;
      if (node.x < camLeft - 60 || node.x > camLeft + w + 60 || node.y < camTop - 60 || node.y > camTop + h + 60) continue;
      const bob = Math.round(Math.sin(this.elapsedSeconds * 3.5 + node.x) * 2);
      if (node.kind === 'flask_seed') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
        ctx.beginPath();
        ctx.arc(node.x, node.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(flaskSprite, Math.round(node.x - 14), Math.round(node.y - 14 + bob), 28, 28);
      } else if (node.weaponId) {
        const wep = WEAPONS[node.weaponId];
        const rarityStyle = wep ? RARITY_COLORS[wep.rarity] : RARITY_COLORS.rare;
        const accent = wep ? wep.accentColor : '#60a5fa';
        const ped = getWeaponPedestalSprite(accent);
        const radius = node.kind === 'dropped_weapon' ? 28 : 32;
        ctx.fillStyle = rarityStyle.glow;
        ctx.beginPath();
        ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rarityStyle.border;
        ctx.lineWidth = node.kind === 'dropped_weapon' ? 2 : 1.5;
        ctx.stroke();
        ctx.drawImage(ped, Math.round(node.x - 16), Math.round(node.y - 16 + bob), 32, 32);
      }
    }

    // Render Dropped Boss Dormant Power Orbs
    for (const drop of this.bossRewardDrops) {
      if (drop.x < camLeft - 80 || drop.x > camLeft + w + 80 || drop.y < camTop - 80 || drop.y > camTop + h + 80) continue;
      const pulse = 1 + Math.sin(this.elapsedSeconds * 5) * 0.14;
      const bob = Math.round(Math.sin(this.elapsedSeconds * 4) * 4);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(168, 85, 247, 0.34)';
      ctx.beginPath();
      ctx.arc(drop.x, drop.y - 4 + bob, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(Math.round(drop.x), Math.round(drop.y - 4 + bob));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-10, -10, 20, 20);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }

    if (this.lostRunes) {
      const lr = this.lostRunes;
      if (lr.x >= camLeft - 80 && lr.x <= camLeft + w + 80 && lr.y >= camTop - 120 && lr.y <= camTop + h + 80) {
        const pulse = 1 + Math.sin(this.elapsedSeconds * 5.5) * 0.16;
        const bob = Math.round(Math.sin(this.elapsedSeconds * 4.5) * 3);

        // Tall golden beacon beam
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.fillRect(Math.round(lr.x - 5), Math.round(lr.y - 78), 10, 78);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.48)';
        ctx.fillRect(Math.round(lr.x - 2), Math.round(lr.y - 72), 4, 72);

        // Ground rune ring
        ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
        ctx.beginPath();
        ctx.arc(lr.x, lr.y, 26 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Floating golden Elden Rune diamond
        ctx.save();
        ctx.translate(Math.round(lr.x), Math.round(lr.y - 8 + bob));
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-9, -9, 18, 18);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-6, -6, 12, 12);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();
      }
    }
  }

  private renderGroundWeaponLabels(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    for (const node of this.lootNodes) {
      if (node.collected) continue;
      if (node.x < camLeft - 120 || node.x > camLeft + w + 120 || node.y < camTop - 80 || node.y > camTop + h + 80) continue;
      if (Math.hypot(node.x - this.playerX, node.y - this.playerY) >= 150) continue;

      const bob = Math.round(Math.sin(this.elapsedSeconds * 3.5 + node.x) * 2);
      if (node.kind === 'flask_seed') {
        const tag = node.label;
        ctx.font = 'bold 11px "Cinzel", serif';
        const tw = ctx.measureText(tag).width;
        const bx = Math.round(node.x - tw / 2 - 8);
        const by = Math.round(node.y - 38 + bob);
        ctx.fillStyle = 'rgba(9, 11, 16, 0.94)';
        ctx.fillRect(bx, by, tw + 16, 18);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, tw + 16, 18);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText(tag, Math.round(node.x), by + 13);
        continue;
      }

      if (!node.weaponId) continue;
      const wep = WEAPONS[node.weaponId];
      if (!wep) continue;
      const rarityStyle = RARITY_COLORS[wep.rarity];
      const upg = (node.upgradeLevel ?? 0) > 0 ? ` +${node.upgradeLevel}` : '';
      const tag = `${wep.name}${upg}`;
      ctx.font = 'bold 11px "Cinzel", serif';
      const tw = ctx.measureText(tag).width;
      const bx = Math.round(node.x - tw / 2 - 8);
      const by = Math.round(node.y - 42 + bob);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.94)';
      ctx.fillRect(bx, by, tw + 16, 18);
      ctx.strokeStyle = rarityStyle.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = rarityStyle.text;
      ctx.fillText(tag, Math.round(node.x), by + 13);
    }

    if (this.lostRunes && Math.hypot(this.lostRunes.x - this.playerX, this.lostRunes.y - this.playerY) < 260) {
      const lr = this.lostRunes;
      const bob = Math.round(Math.sin(this.elapsedSeconds * 4.5) * 3);
      const tag = `LOST RUNES (${lr.amount})`;
      ctx.font = 'bold 11px "Cinzel", serif';
      const tw = ctx.measureText(tag).width;
      const bx = Math.round(lr.x - tw / 2 - 8);
      const by = Math.round(lr.y - 44 + bob);
      ctx.fillStyle = 'rgba(9, 11, 16, 0.94)';
      ctx.fillRect(bx, by, tw + 16, 18);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(tag, Math.round(lr.x), by + 13);
    }
  }

  private renderObstacles(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    for (const obs of this.obstacles) {
      if (obs.id === 'hold_table_core' || obs.id.endsWith('_col')) continue;
      if (
        obs.x + obs.radius < camLeft - 40 ||
        obs.x - obs.radius > camLeft + w + 40 ||
        obs.y + obs.radius < camTop - 40 ||
        obs.y - obs.radius > camTop + h + 40
      ) {
        continue;
      }

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(Math.round(obs.x - obs.radius), Math.round(obs.y + obs.radius * 0.35), obs.radius * 2, Math.round(obs.radius * 0.7));

      if (obs.kind === 'crystal') {
        const s = obs.radius;
        ctx.fillStyle = '#312e81';
        ctx.fillRect(Math.round(obs.x - s * 0.7), Math.round(obs.y - s - 10), Math.round(s * 1.4), s * 2);
        ctx.fillStyle = '#6366f1';
        ctx.fillRect(Math.round(obs.x - s * 0.4), Math.round(obs.y - s - 14), Math.round(s * 0.8), s * 1.4);
      } else if (obs.kind === 'pillar' || obs.kind === 'ruin_wall') {
        const s = obs.radius;
        ctx.fillStyle = '#3f4451';
        ctx.fillRect(Math.round(obs.x - s), Math.round(obs.y - s - 8), s * 2, s * 2);
        ctx.fillStyle = '#525969';
        ctx.fillRect(Math.round(obs.x - s + 3), Math.round(obs.y - s - 8), s * 2 - 6, 8);
        ctx.fillStyle = '#272b34';
        ctx.fillRect(Math.round(obs.x - s), Math.round(obs.y + s - 10), s * 2, 6);
      } else if (obs.kind === 'boulder') {
        const s = obs.radius;
        ctx.fillStyle = '#333842';
        ctx.fillRect(Math.round(obs.x - s), Math.round(obs.y - s * 0.7), s * 2, Math.round(s * 1.5));
        ctx.fillStyle = '#474e5c';
        ctx.fillRect(Math.round(obs.x - s + 4), Math.round(obs.y - s * 0.7 + 2), s * 1.4, 8);
      } else {
        ctx.fillStyle = '#2c221e';
        ctx.fillRect(Math.round(obs.x - 5), Math.round(obs.y - 16), 10, 26);
        ctx.fillStyle = '#1b2b24';
        ctx.fillRect(Math.round(obs.x - 18), Math.round(obs.y - 34), 36, 22);
        ctx.fillStyle = '#243a30';
        ctx.fillRect(Math.round(obs.x - 12), Math.round(obs.y - 44), 24, 14);
      }
    }
  }

  private renderHazards(ctx: CanvasRenderingContext2D) {
    for (const h of this.hazards) {
      const progress = 1 - Math.max(0, h.timer / h.maxTimer);
      if (h.kind === 'slam_telegraph' || h.kind === 'nightflame_burst') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * progress, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'frost_nova') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.kind === 'lightning_strike') {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.2)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.kind === 'rot_pool') {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.24)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (h.kind === 'void_meteor') {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.2)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(216, 180, 254, 0.35)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * progress, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === 'whirlwind') {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius * (0.4 + 0.6 * progress), 0, Math.PI * 2);
        ctx.stroke();
      } else if (h.kind === 'soulblood_sigil') {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  }

  private renderEnemies(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    for (const e of this.enemies) {
      if (e.x < camLeft - 110 || e.x > camLeft + w + 110 || e.y < camTop - 110 || e.y > camTop + h + 110) continue;

      const sprite = getEnemySprite(e.kind);
      const scale =
        e.kind === 'heolstor'
          ? 3.8
          : e.kind === 'adel' || e.kind === 'libra'
          ? 3.6
          : e.kind === 'gladius' || e.kind === 'magma_wyrm'
          ? 3.2
          : e.kind === 'training_dummy'
          ? 2.3
          : e.isBoss
          ? 3.0
          : e.isElite
          ? 2.4
          : 2.0;
      const drawW = Math.round(sprite.width * scale);
      const drawH = Math.round(sprite.height * scale);
      const bob = e.state === 'chase' || e.state === 'returning' ? Math.round(Math.sin(e.walkDist * 0.12) * 2) : 0;

      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(Math.round(e.x - e.radius), Math.round(e.y + e.radius * 0.4), e.radius * 2, 8);

      if (e.state === 'windup') {
        const pct = 1 - Math.max(0, e.stateTimer / e.telegraphDuration);
        if (e.telegraphType === 'ranged' || e.telegraphType === 'holy_halo') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.targetX, e.targetY);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (e.telegraphType === 'charge') {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(e.facingAngle) * 165, e.y + Math.sin(e.facingAngle) * 165);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + pct * 0.25})`;
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.arc(e.x, e.y, e.isBoss ? 130 : 62, e.facingAngle - 0.9, e.facingAngle + 0.9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.fillStyle = '#fde047';
        ctx.fillRect(Math.round(e.x - 2), Math.round(e.y - drawH / 2 - 14), 4, 8);
      }

      ctx.save();
      ctx.translate(Math.round(e.x), Math.round(e.y + bob));
      if (e.state === 'dying') {
        ctx.globalAlpha = Math.max(0, e.koTimer / 0.34);
        ctx.rotate(0.6);
      }
      if (Math.cos(e.facingAngle) < 0) ctx.scale(-1, 1);

      ctx.drawImage(sprite, Math.round(-drawW / 2), Math.round(-drawH / 2), drawW, drawH);

      if (e.hitFlashTimer > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.fillRect(Math.round(-drawW / 2), Math.round(-drawH / 2), drawW, drawH);
      } else if (e.rotTimer > 0) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.26)';
        ctx.fillRect(Math.round(-drawW / 2), Math.round(-drawH / 2), drawW, drawH);
      } else if (e.frostTimer > 0) {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.28)';
        ctx.fillRect(Math.round(-drawW / 2), Math.round(-drawH / 2), drawW, drawH);
      }
      ctx.restore();

      if (e.hasShield && e.state !== 'dying' && e.state !== 'staggered') {
        const sx = e.x + Math.cos(e.facingAngle) * (e.radius - 2);
        const sy = e.y + Math.sin(e.facingAngle) * (e.radius - 2);
        ctx.fillStyle = '#d4af37';
        ctx.fillRect(Math.round(sx - 5), Math.round(sy - 8), 10, 16);
      }

      if (e.hp < e.maxHp && e.state !== 'dying') {
        const bw = e.isBoss ? 50 : 34;
        const bh = e.isBoss ? 5 : 4;
        const bx = Math.round(e.x - bw / 2);
        const by = Math.round(e.y - drawH / 2 - 8);
        ctx.fillStyle = e.isBoss ? '#9f8652' : '#090b10';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#090b10';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(bx, by, Math.max(2, Math.round(bw * (e.hp / e.maxHp))), bh);
      }

      const activeMeter = Math.max(e.bleedMeter, e.frostMeter, e.rotMeter);
      if (activeMeter > 0 && e.state !== 'dying') {
        const bw = e.isBoss ? 52 : 34;
        const bx = Math.round(e.x - bw / 2);
        const by = Math.round(e.y - drawH / 2 - 14);
        ctx.fillStyle = '#090b10';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
        ctx.fillStyle =
          e.bleedMeter >= e.frostMeter && e.bleedMeter >= e.rotMeter
            ? '#ef4444'
            : e.frostMeter >= e.rotMeter
            ? '#38bdf8'
            : '#fb7185';
        ctx.fillRect(bx, by, Math.round(bw * Math.min(1, activeMeter / 100)), 2);
      }
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D) {
    const sprite = getPlayerSprite(this.classId, Math.floor(this.walkDist / 20) % 2 === 1);
    const drawW = sprite.width * 2;
    const drawH = sprite.height * 2;
    const wep = this.getActiveWeapon();

    if (this.flight.active) {
      // Ground shadow far below while soaring on the Spectral Hawk!
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(Math.round(this.playerX - 18), Math.round(this.playerY + 46), 36, 10);

      const flap = Math.floor(this.elapsedSeconds * 11) % 2 === 0;
      const hawk = getSpiritHawkSprite(flap);
      ctx.save();
      ctx.translate(Math.round(this.playerX), Math.round(this.playerY - 26));
      if (this.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(hawk, -27, -15, 54, 30);
      ctx.restore();

      ctx.save();
      ctx.translate(Math.round(this.playerX), Math.round(this.playerY - 4));
      if (this.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
      this.renderPlayerLevelBadge(ctx, Math.round(this.playerX), Math.round(this.playerY - 4 - drawH / 2 - 22));
      return;
    }

    for (const ai of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = (ai.life / ai.maxLife) * 0.45;
      ctx.translate(Math.round(ai.x), Math.round(ai.y));
      if (ai.facingLeft) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(Math.round(this.playerX - 13), Math.round(this.playerY + 10), 26, 7);

    const bob = Math.abs(this.playerVx) + Math.abs(this.playerVy) > 20 ? Math.round(Math.sin(this.walkDist * 0.14) * 2) : 0;

    if (this.flaskAnimTimer > 0) {
      const progress = 1 - Math.min(1, this.flaskAnimTimer / 0.55);
      const fade = Math.min(1, this.flaskAnimTimer / 0.25);
      const auraRadius = 15 + progress * 28;
      ctx.save();
      ctx.globalAlpha = 0.45 * fade;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, auraRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.85 * fade;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, auraRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, Math.max(8, auraRadius * 0.65), 0, Math.PI * 2);
      ctx.stroke();

      // Rising golden/crimson heal motes around character
      for (let m = 0; m < 4; m++) {
        const ang = (m / 4) * Math.PI * 2 + progress * 2.4;
        const mx = Math.round(this.playerX + Math.cos(ang) * 14);
        const my = Math.round(this.playerY + 10 - progress * 34 - m * 3);
        ctx.fillStyle = m % 2 === 0 ? '#fde047' : '#f87171';
        ctx.fillRect(mx - 1, my - 3, 2, 6);
        ctx.fillRect(mx - 3, my - 1, 6, 2);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(Math.round(this.playerX), Math.round(this.playerY + bob));
    ctx.scale((this.facingLeft ? -1 : 1) * this.squashX, this.squashY);
    if (this.iframeTimer > 0 && this.rollTimer > 0) {
      ctx.globalAlpha = 0.7;
    }
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);

    if (this.playerHitFlash > 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.65)';
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
    } else if (this.flaskAnimTimer > 0) {
      const fade = Math.min(1, this.flaskAnimTimer / 0.25);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.32 * fade})`;
      ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
    }
    ctx.restore();

    if (this.flaskAnimTimer > 0) {
      const progress = 1 - Math.min(1, this.flaskAnimTimer / 0.55);
      const flaskSprite = getFlaskPickupSprite();
      const fx = Math.round(this.playerX + (this.facingLeft ? -12 : 12));
      const fy = Math.round(this.playerY - 12 - Math.sin(progress * Math.PI) * 6);
      ctx.drawImage(flaskSprite, fx - 7, fy - 7, 14, 14);
    }

    this.renderPlayerLevelBadge(ctx, Math.round(this.playerX), Math.round(this.playerY + bob - drawH / 2 - 11));

    const ax = Math.round(this.playerX + Math.cos(this.aimAngle) * 26);
    const ay = Math.round(this.playerY + Math.sin(this.aimAngle) * 26);
    ctx.fillStyle = wep.accentColor;
    ctx.fillRect(ax - 2, ay - 2, 4, 4);

    const activeRight = this.getActiveRightPair();
    const activeLeft = this.getActiveLeftPair();
    const shieldDef = activeRight?.def.isShield
      ? activeRight.def
      : activeLeft.def.isShield
      ? activeLeft.def
      : null;
    if (shieldDef) {
      const sx = Math.round(this.playerX + Math.cos(this.aimAngle + 0.55) * 18);
      const sy = Math.round(this.playerY + Math.sin(this.aimAngle + 0.55) * 18);
      ctx.fillStyle = RARITY_COLORS[shieldDef.rarity].border;
      ctx.fillRect(sx - 4, sy - 6, 8, 12);
    }

    // Passive Relic Auras & Orbiting Carian Glintstone Swords
    if (this.stats.frostAura) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, 122, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.stats.goldenVow && this.goldenVowCooldown <= 0) {
      const wardPulse = 24 + Math.sin(this.elapsedSeconds * 4) * 2;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.playerX, this.playerY, wardPulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.stats.carianPhalanx) {
      const spawnScale =
        this.phalanxWarmupTimer > 1.0
          ? 0.5 + ((1.25 - this.phalanxWarmupTimer) / 0.25) * 0.5
          : 1;
      for (let i = 0; i < this.phalanxSlots.length; i++) {
        if (!this.phalanxSlots[i]) continue;
        const ang = this.phalanxAngle + (i * Math.PI) / 2;
        const sx = Math.round(this.playerX + Math.cos(ang) * 34);
        const sy = Math.round(this.playerY + Math.sin(ang) * 34);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + Math.PI / 2);
        if (spawnScale < 1) {
          ctx.scale(spawnScale, spawnScale);
        }
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(-2, -10, 4, 16);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(-1, -12, 2, 14);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-4, 2, 8, 2);
        ctx.restore();
      }
    }
  }

  private renderPlayerLevelBadge(ctx: CanvasRenderingContext2D, centerX: number, bottomY: number) {
    const label = `LV ${this.stats.level}`;
    ctx.save();
    ctx.font = 'bold 9px "JetBrains Mono", monospace';
    const tw = ctx.measureText(label).width;
    const bw = Math.round(tw + 8);
    const bh = 12;
    const bx = Math.round(centerX - bw / 2);
    const by = Math.round(bottomY - bh);
    ctx.fillStyle = 'rgba(9, 11, 16, 0.86)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText(label, centerX, by + 9);
    ctx.restore();
  }

  private renderSlashesAndProjectiles(ctx: CanvasRenderingContext2D) {
    for (const s of this.slashes) {
      const alpha = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (s.powerstance) {
        ctx.fillStyle = s.color;
        ctx.globalAlpha = alpha * 0.22;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.arc(s.x, s.y, s.reach * 0.92, s.angle - s.arc / 2, s.angle + s.arc / 2);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = alpha;
      }
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth ?? 6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.reach * 0.78, s.angle - s.arc / 2, s.angle + s.arc / 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = s.powerstance ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.reach * 0.88, s.angle - s.arc / 2.2, s.angle + s.arc / 2.2);
      ctx.stroke();
      ctx.restore();
    }

    for (const arc of this.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.projectiles) {
      if (p.isSword) {
        const ang = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(Math.round(p.x), Math.round(p.y));
        ctx.rotate(ang);
        ctx.fillStyle = p.color;
        ctx.fillRect(-10, -2, 18, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-6, -1, 16, 2);
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(-7, -4, 3, 8);
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.radius), Math.round(p.y - p.radius), p.radius * 2, p.radius * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(p.x - 2), Math.round(p.y - 2), 4, 4);
      }
    }
  }

  private renderParticlesAndTexts(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    for (const f of this.floatingTexts) {
      if (!f.active) continue;
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.font = f.isCrit ? 'bold 15px "JetBrains Mono", monospace' : 'bold 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#090b10';
      ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
  }

  private renderNightflameRing(ctx: CanvasRenderingContext2D, camLeft: number, camTop: number, w: number, h: number) {
    const r = this.ring.currentRadius;
    const maxDistInView = Math.max(
      Math.hypot(camLeft - this.ring.centerX, camTop - this.ring.centerY),
      Math.hypot(camLeft + w - this.ring.centerX, camTop - this.ring.centerY),
      Math.hypot(camLeft - this.ring.centerX, camTop + h - this.ring.centerY),
      Math.hypot(camLeft + w - this.ring.centerX, camTop + h - this.ring.centerY)
    );
    if (maxDistInView < r - 12) return;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 16, 48, 0.56)';
    ctx.beginPath();
    ctx.rect(camLeft - 4, camTop - 4, w + 8, h + 8);
    ctx.arc(this.ring.centerX, this.ring.centerY, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');

    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(this.ring.centerX, this.ring.centerY, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -this.elapsedSeconds * 36;
    ctx.beginPath();
    ctx.arc(this.ring.centerX, this.ring.centerY, r - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private renderVignette(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const hpRatio = this.stats.hp / Math.max(1, this.stats.maxHp);
    const outRing = !isPointInsideSafeRing(this.playerX, this.playerY, this.ring);
    if (hpRatio > 0.35 && !outRing) return;

    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, outRing ? 'rgba(67, 56, 202, 0.42)' : 'rgba(153, 27, 27, 0.38)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private renderMinimap() {
    const mm = this.minimapCanvas;
    if (!mm) return;
    const mctx = mm.getContext('2d');
    if (!mctx) return;
    const s = mm.width;
    const worldSize = this.getActiveWorldSize();
    const scale = s / worldSize;

    mctx.fillStyle = this.sceneMode === 'nightlord_arena' ? '#0b0817' : '#0c0f16';
    mctx.fillRect(0, 0, s, s);

    if (this.sceneMode === 'roundtable_hold') {
      mctx.fillStyle = '#20242e';
      mctx.beginPath();
      mctx.arc(700 * scale, 520 * scale, 264 * scale, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillRect(350 * scale, 454 * scale, 175 * scale, 132 * scale);
      mctx.fillRect(875 * scale, 454 * scale, 175 * scale, 132 * scale);
      mctx.fillRect(620 * scale, 274 * scale, 160 * scale, 120 * scale);
      mctx.fillRect(620 * scale, 690 * scale, 160 * scale, 125 * scale);
      mctx.fillStyle = '#2b241d';
      mctx.fillRect(445 * scale, 795 * scale, 510 * scale, 355 * scale);

      for (const st of this.hubStations) {
        mctx.fillStyle =
          st.kind === 'expedition_table'
            ? '#fde047'
            : st.kind === 'class_select'
            ? '#38bdf8'
            : st.kind === 'relic_altar'
            ? '#818cf8'
            : st.kind === 'sparring_arsenal'
            ? '#fb923c'
            : '#cbd5e1';
        mctx.fillRect(Math.round(st.x * scale - 2), Math.round(st.y * scale - 2), 5, 5);
      }
      for (const g of this.graces) {
        mctx.fillStyle = '#fde047';
        mctx.fillRect(Math.round(g.x * scale - 2), Math.round(g.y * scale - 2), 4, 4);
      }
      for (const e of this.enemies) {
        mctx.fillStyle = '#ef4444';
        mctx.fillRect(Math.round(e.x * scale - 2), Math.round(e.y * scale - 2), 4, 4);
      }
      mctx.fillStyle = '#ffffff';
      mctx.fillRect(Math.round(this.playerX * scale - 2), Math.round(this.playerY * scale - 2), 5, 5);
      return;
    }

    if (this.sceneMode === 'limveld') {
      mctx.fillStyle = '#1b202b';
      mctx.fillRect(Math.round(SANCTUARY_X * scale - 1), 4, 2, s - 8);
      mctx.fillRect(4, Math.round(SANCTUARY_Y * scale - 1), s - 8, 2);
    }

    mctx.strokeStyle = 'rgba(212, 175, 55, 0.5)';
    mctx.lineWidth = 1;
    mctx.beginPath();
    mctx.arc(this.ring.centerX * scale, this.ring.centerY * scale, this.ring.targetRadius * scale, 0, Math.PI * 2);
    mctx.stroke();

    mctx.strokeStyle = '#6366f1';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc(this.ring.centerX * scale, this.ring.centerY * scale, Math.min(s, this.ring.currentRadius * scale), 0, Math.PI * 2);
    mctx.stroke();

    // Nearby / All enemies on minimap (mobs faint orange, bosses crimson)
    mctx.fillStyle = 'rgba(251, 146, 60, 0.42)';
    for (const e of this.enemies) {
      if (e.isBoss || e.state === 'dying') continue;
      mctx.fillRect(Math.round(e.x * scale), Math.round(e.y * scale), 1, 1);
    }

    for (const c of this.camps) {
      mctx.fillStyle = c.cleared ? (c.boonClaimed ? '#475569' : '#38bdf8') : '#d97706';
      mctx.fillRect(Math.round(c.x * scale - 1), Math.round(c.y * scale - 1), 3, 3);
    }

    for (const hp of this.hawkPerches) {
      mctx.fillStyle = '#38bdf8';
      mctx.fillRect(Math.round(hp.x * scale - 1), Math.round(hp.y * scale - 1), 3, 3);
    }

    for (const g of this.graces) {
      mctx.fillStyle = g.discovered ? '#fde047' : '#a16207';
      mctx.fillRect(Math.round(g.x * scale - 1), Math.round(g.y * scale - 1), 3, 3);
    }

    mctx.fillStyle = '#ef4444';
    for (const e of this.enemies) {
      if (e.isBoss && e.state !== 'dying') {
        mctx.fillRect(Math.round(e.x * scale - 1), Math.round(e.y * scale - 1), 3, 3);
      }
    }

    if (this.nightPortalActive) {
      mctx.fillStyle = '#c084fc';
      mctx.fillRect(Math.round(this.nightPortalX * scale - 3), Math.round(this.nightPortalY * scale - 3), 6, 6);
    }

    for (const drop of this.bossRewardDrops) {
      mctx.fillStyle = '#fde047';
      mctx.fillRect(Math.round(drop.x * scale - 2), Math.round(drop.y * scale - 2), 4, 4);
    }

    if (this.lostRunes) {
      mctx.fillStyle = '#f97316';
      mctx.fillRect(Math.round(this.lostRunes.x * scale - 3), Math.round(this.lostRunes.y * scale - 3), 6, 6);
      mctx.fillStyle = '#fde047';
      mctx.fillRect(Math.round(this.lostRunes.x * scale - 2), Math.round(this.lostRunes.y * scale - 2), 4, 4);
    }

    mctx.fillStyle = '#ffffff';
    mctx.fillRect(Math.round(this.playerX * scale - 2), Math.round(this.playerY * scale - 2), 5, 5);
  }

  private getNearbyInteract(): {
    prompt: string | null;
    kind: HudSnapshot['nearbyInteractKind'];
    groundWeapon: GroundWeaponPreview | null;
  } {
    if (this.sceneMode === 'roundtable_hold') {
      for (const st of this.hubStations) {
        if (Math.hypot(st.x - this.playerX, st.y - this.playerY) <= st.radius + 58) {
          if (st.kind === 'expedition_table') {
            return { prompt: '[F] Expedition Table · Embark on Run', kind: 'expedition_table', groundWeapon: null };
          }
          if (st.kind === 'class_select') {
            return { prompt: '[F] Nightfarer Mirror · Switch Class', kind: 'class_select', groundWeapon: null };
          }
          if (st.kind === 'relic_altar') {
            return {
              prompt: `[F] Relic Altar · Manage Relics (${this.equippedRelicIds.length}/${MAX_EQUIPPED_RELICS})`,
              kind: 'relic_altar',
              groundWeapon: null,
            };
          }
          if (st.kind === 'sparring_arsenal') {
            return { prompt: '[F] Sparring Arsenal · Equip Test Weapons', kind: 'sparring_arsenal', groundWeapon: null };
          }
          if (st.kind === 'hub_duchess') {
            return { prompt: '[F] Speak · Priestess of the Hold', kind: 'hub_npc', groundWeapon: null };
          }
          if (st.kind === 'hub_smith') {
            return { prompt: '[F] Speak · Smithing Master (Gear & Anvil)', kind: 'hub_npc', groundWeapon: null };
          }
        }
      }
      for (const g of this.graces) {
        if (Math.hypot(g.x - this.playerX, g.y - this.playerY) < 105) {
          return { prompt: '[F] Rest at Hearth · Restore Vitals & Arts', kind: 'grace', groundWeapon: null };
        }
      }
      return { prompt: null, kind: null, groundWeapon: null };
    }

    if (this.nightPortalActive && Math.hypot(this.nightPortalX - this.playerX, this.nightPortalY - this.playerY) < 110) {
      return { prompt: '[F] Enter Dark Window · Confront Nightlord', kind: 'portal', groundWeapon: null };
    }
    for (const drop of this.bossRewardDrops) {
      if (Math.hypot(drop.x - this.playerX, drop.y - this.playerY) < 95) {
        return { prompt: `[F] Claim Dormant Power · ${drop.bossName}`, kind: 'boss_drop', groundWeapon: null };
      }
    }
    if (this.lostRunes && Math.hypot(this.lostRunes.x - this.playerX, this.lostRunes.y - this.playerY) < 95) {
      return {
        prompt: `[F] Recover Lost Runes (${this.lostRunes.amount} Runes)`,
        kind: 'lost_runes',
        groundWeapon: null,
      };
    }

    let nearestLoot: WorldLootNode | null = null;
    let nearestDist = 96;
    for (const node of this.lootNodes) {
      if (node.collected) continue;
      if (node.kind !== 'weapon_pedestal' && node.kind !== 'dropped_weapon' && node.kind !== 'flask_seed') continue;
      const d = Math.hypot(node.x - this.playerX, node.y - this.playerY);
      if (d < nearestDist) {
        nearestDist = d;
        nearestLoot = node;
      }
    }
    if (nearestLoot) {
      if (nearestLoot.kind === 'flask_seed') {
        return {
          prompt: `[F] Pick Up ${nearestLoot.label}`,
          kind: 'loot',
          groundWeapon: null,
        };
      }
      if (nearestLoot.weaponId) {
        const wep = WEAPONS[nearestLoot.weaponId];
        if (wep) {
          const upg = nearestLoot.upgradeLevel ?? 0;
          const upgText = upg > 0 ? ` +${upg}` : '';
          const effAtk = computeWeaponEffectiveAttack(this.stats.baseDamage, wep, upg);
          const preview: GroundWeaponPreview = {
            nodeId: nearestLoot.id,
            name: wep.name,
            weaponType: wep.weaponType,
            rarity: wep.rarity,
            upgradeLevel: upg,
            effectiveAttack: effAtk,
            statusKind: wep.statusKind,
            statusBuildup: wep.statusBuildup,
            passiveBonus: wep.passiveBonus,
            accentColor: wep.accentColor,
            isShield: Boolean(wep.isShield),
            guardBonusPct: Math.round((wep.guardBonus ?? 0) * 100),
          };
          return {
            prompt: `[F] Pick Up ${wep.name}${upgText} · ${RARITY_COLORS[wep.rarity].label}`,
            kind: 'loot',
            groundWeapon: preview,
          };
        }
      }
    }

    for (const c of this.camps) {
      if (c.cleared && !c.boonClaimed && Math.hypot(c.x - this.playerX, c.y - this.playerY) < 95) {
        return { prompt: `[F] Claim Relic Boon · ${c.name}`, kind: 'boon', groundWeapon: null };
      }
    }
    for (const hp of this.hawkPerches) {
      if (Math.hypot(hp.x - this.playerX, hp.y - this.playerY) < 105) {
        return { prompt: `[F] Summon Spirit Hawk · ${hp.name}`, kind: 'hawk', groundWeapon: null };
      }
    }
    for (const g of this.graces) {
      if (Math.hypot(g.x - this.playerX, g.y - this.playerY) < 110) {
        return { prompt: `[F] Open Grace · ${g.name}`, kind: 'grace', groundWeapon: null };
      }
    }
    return { prompt: null, kind: null, groundWeapon: null };
  }

  private buildMapMarkers(): MapMarkerSummary[] {
    const markers: MapMarkerSummary[] = [];
    for (const g of this.graces) {
      markers.push({ id: g.id, x: g.x, y: g.y, kind: 'grace', label: g.name, discovered: g.discovered, region: g.region });
    }
    for (const hp of this.hawkPerches) {
      markers.push({ id: hp.id, x: hp.x, y: hp.y, kind: 'hawk', label: hp.name, region: hp.region });
    }
    for (const c of this.camps) {
      markers.push({ x: c.x, y: c.y, kind: c.cleared ? 'camp_cleared' : 'camp_active', label: c.name });
    }
    for (const n of this.lootNodes) {
      if (n.collected) continue;
      markers.push({ x: n.x, y: n.y, kind: n.kind === 'flask_seed' ? 'flask' : 'weapon', label: n.label });
    }
    for (const d of this.bossRewardDrops) {
      markers.push({ x: d.x, y: d.y, kind: 'reward_orb', label: `Dormant Power · ${d.bossName}` });
    }
    for (const e of this.enemies) {
      if (e.state === 'dying') continue;
      if (e.isBoss) {
        markers.push({ x: e.x, y: e.y, kind: 'boss', label: e.name });
      } else {
        markers.push({ x: e.x, y: e.y, kind: 'mob', label: e.name });
      }
    }
    if (this.nightPortalActive) {
      markers.push({ x: this.nightPortalX, y: this.nightPortalY, kind: 'portal', label: 'Dark Window (Nightlord Portal)' });
    }
    if (this.lostRunes) {
      markers.push({
        x: this.lostRunes.x,
        y: this.lostRunes.y,
        kind: 'lost_runes',
        label: `Lost Runes (${this.lostRunes.amount})`,
      });
    }
    return markers;
  }

  private buildFastTravelTargets(): FastTravelTarget[] {
    if (this.sceneMode !== 'limveld') return [];
    const list: FastTravelTarget[] = [];
    for (const hp of this.hawkPerches) {
      list.push({ id: hp.id, name: hp.name, region: hp.region, x: hp.x, y: hp.y, kind: 'hawk' });
    }
    for (const g of this.graces) {
      if (g.discovered) {
        list.push({ id: g.id, name: g.name, region: g.region, x: g.x, y: g.y, kind: 'grace' });
      }
    }
    return list;
  }

  private emitHud() {
    const cfg = NIGHTFARERS[this.classId];
    const engagedBosses = this.enemies
      .filter(
        (e) =>
          e.isBoss &&
          e.state !== 'dying' &&
          (e.isNightBoss || (e.state !== 'idle' && e.state !== 'returning' && Math.hypot(e.x - this.playerX, e.y - this.playerY) < 920))
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerX, a.y - this.playerY) -
          Math.hypot(b.x - this.playerX, b.y - this.playerY)
      )
      .slice(0, 4);

    const activeBosses: ActiveBossHud[] = engagedBosses.map((b) => ({
      id: b.id,
      name: b.name,
      subtitle: b.subtitle || 'Guardian of Limveld',
      hp: Math.max(0, Math.round(b.hp)),
      maxHp: Math.round(b.maxHp),
      phase2: !!b.phase2Triggered,
    }));

    const interact = this.getNearbyInteract();

    const hp = Math.round(this.stats.hp);
    const ghostHp = Math.round(this.stats.ghostHp);
    const fp = Math.round(this.stats.fp);
    const stamina = Math.round(this.stats.stamina);
    const skillCd = Number(this.skillCooldown.toFixed(1));
    const ult = Math.round(this.ultimateCharge);
    const timeLeft = Math.ceil(this.ring.phaseTimeLeft);
    const outRing = !isPointInsideSafeRing(this.playerX, this.playerY, this.ring);
    const bossesSig = activeBosses.map((b) => `${b.id}:${b.hp}`).join(',');

    let totalMobsAlive = 0;
    for (const e of this.enemies) {
      if (!e.isBoss && e.state !== 'dying') totalMobsAlive++;
    }

    const rightViewSlots: (WeaponViewItem | null)[] = this.rightHandSlots.map((inst) =>
      inst ? buildWeaponViewItem(inst, this.stats.baseDamage) : null
    );
    const leftViewSlots: (WeaponViewItem | null)[] = this.leftHandSlots.map((inst) =>
      inst ? buildWeaponViewItem(inst, this.stats.baseDamage) : null
    );
    const slotSig = [...this.rightHandSlots, ...this.leftHandSlots]
      .map((s) => (s ? `${s.uid}:${s.defId}+${s.upgradeLevel}` : '_'))
      .join(',');
    const isPowerstancing = this.isPowerstancingNow();
    const isSameClassPowerstance = this.isSameClassPowerstanceNow();
    const totalGuardPct = Math.round(this.getTotalGuardReductionPct() * 100);

    const lostRunesSig = this.lostRunes ? `${Math.round(this.lostRunes.x)},${Math.round(this.lostRunes.y)}:${this.lostRunes.amount}` : '';
    const relicsSig = this.equippedRelicIds.join(',');
    const hudKey = `${this.screenState}|${this.sceneMode}|${this.classId}|${this.selectedNightlordId}|${relicsSig}|${this.stats.level}|${this.stats.runes}|${hp}|${ghostHp}|${fp}|${stamina}|${this.stats.flasks}/${this.stats.maxFlasks}|${slotSig}|${this.activeRightIndex}/${this.activeLeftIndex}|${this.isRunning}|${isSameClassPowerstance}|${this.smithingStones}|${totalGuardPct}|${skillCd}|${ult}|${this.ring.phase}|${timeLeft}|${outRing}|${this.kills}|${this.bossesSlain}|${interact.prompt ?? ''}|${interact.groundWeapon?.nodeId ?? ''}|${lostRunesSig}|${this.nearGraceRestored}|${this.flight.active}|${this.nightPortalActive}|${bossesSig}|${this.bannerText ?? ''}|${soundEngine.isMuted()}`;
    if (hudKey === this.lastHudKey && this.screenState !== 'map_overlay') return;
    this.lastHudKey = hudKey;

    const worldSize = this.getActiveWorldSize();
    const regionName =
      this.sceneMode === 'roundtable_hold'
        ? this.playerY > 760
          ? 'Sparring Grounds'
          : this.playerY < 410 && this.playerX >= 600 && this.playerX <= 800
          ? 'Hearth of the Hold'
          : this.playerX < 540
          ? 'West Armory Wing'
          : this.playerX > 860
          ? 'Sacred Relic Wing'
          : 'Roundtable Hall'
        : this.sceneMode === 'nightlord_arena'
        ? 'Astral Abyss'
        : getRegionName(this.playerX, this.playerY);

    this.onHudUpdate({
      screenState: this.screenState,
      sceneMode: this.sceneMode,
      classId: this.classId,
      level: this.stats.level,
      runes: this.stats.runes,
      nextLevelCost: computeLevelUpCost(this.stats.level),
      hp,
      maxHp: Math.round(this.stats.maxHp),
      ghostHp,
      fp,
      maxFp: Math.round(this.stats.maxFp),
      stamina,
      maxStamina: Math.round(this.stats.maxStamina),
      flasks: this.stats.flasks,
      maxFlasks: this.stats.maxFlasks,
      rightHandSlots: rightViewSlots,
      leftHandSlots: leftViewSlots,
      activeRightIndex: this.activeRightIndex,
      activeLeftIndex: this.activeLeftIndex,
      isPowerstancing,
      isSameClassPowerstance,
      isRunning: this.isRunning,
      totalGuardReductionPct: totalGuardPct,
      smithingStones: this.smithingStones,
      skillCooldown: skillCd,
      skillMaxCooldown: Number((cfg.skillCooldown * this.stats.skillCooldownMult).toFixed(1)),
      skillFpCost: cfg.skillFpCost,
      ultimateCharge: ult,
      phase: this.ring.phase,
      phaseLabel: this.ring.phaseLabel,
      phaseTimeLeft: timeLeft,
      isOutsideRing: this.sceneMode === 'roundtable_hold' ? false : outRing,
      ringRadius: Math.round(this.ring.currentRadius),
      ringCenterX: this.ring.centerX,
      ringCenterY: this.ring.centerY,
      ringTargetX: this.ring.centerX,
      ringTargetY: this.ring.centerY,
      worldSize,
      playerX: Math.round(this.playerX),
      playerY: Math.round(this.playerY),
      playerFacingAngle: this.aimAngle,
      regionName,
      kills: this.kills,
      bossesSlain: this.bossesSlain,
      totalBosses: this.totalWorldBosses,
      totalMobsAlive,
      campsCleared: this.camps.filter((c) => c.cleared).length,
      totalCamps: this.camps.length,
      elapsedSeconds: Math.round(this.elapsedSeconds),
      ownedBoons: this.ownedBoons,
      boonChoices: this.boonChoices,
      bossRewardChoices: this.bossRewardChoices,
      bossRewardSourceName: this.bossRewardSourceName,
      nearbyInteractPrompt: interact.prompt,
      nearbyInteractKind: interact.kind,
      nearbyGroundWeapon: interact.groundWeapon,
      lostRunes: this.lostRunes,
      selectedNightlordId: this.selectedNightlordId,
      equippedRelicIds: this.equippedRelicIds,
      nearGraceRestored: this.nearGraceRestored,
      isFlyingHawk: this.flight.active,
      flightDestName: this.flight.active ? this.flight.destName : null,
      nightPortalActive: this.nightPortalActive,
      nightPortalX: this.nightPortalX,
      nightPortalY: this.nightPortalY,
      activeBoss: activeBosses[0] ?? null,
      activeBosses,
      bannerText: this.bannerText,
      bannerSubtext: this.bannerSubtext,
      muted: soundEngine.isMuted(),
      mapMarkers: this.screenState === 'map_overlay' ? this.buildMapMarkers() : [],
      fastTravelTargets: this.screenState === 'map_overlay' ? this.buildFastTravelTargets() : [],
      runSnapshot: this.runSnapshot,
    });
  }
}
