import { AllySpiritKind, EnemyKind, NightfarerId } from './types';

type PixelGrid = string[];
type Palette = Record<string, string>;

const spriteCache = new Map<string, HTMLCanvasElement>();

function bakeGrid(key: string, grid: PixelGrid, palette: Palette): HTMLCanvasElement {
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  spriteCache.set(key, canvas);
  return canvas;
}

const WYLDER_IDLE: PixelGrid = [
  '.....oooooo.....',
  '....oSSSSSSo....',
  '....oSHHHSSo....',
  '....oSBBBBSo....',
  '....oSoooSSo....',
  '...ooSSSSSSoo...',
  '..oCCSSSSSSCCo..',
  '..oCCSMMMMSCCo..',
  '..oCCSMGGMSCCo..',
  '..oCCSSSSSSCCo..',
  '...oCCSSSoCCo...',
  '...oCCSSSoCCo...',
  '....oSSSSSSo....',
  '....oSSooSSo....',
  '....oSS..SSo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const WYLDER_STEP: PixelGrid = [
  '.....oooooo.....',
  '....oSSSSSSo....',
  '....oSHHHSSo....',
  '....oSBBBBSo....',
  '....oSoooSSo....',
  '...ooSSSSSSoo...',
  '..oCCSSSSSSCCo..',
  '..oCCSMMMMSCCo..',
  '..oCCSMGGMSCCo..',
  '..oCCSSSSSSCCo..',
  '...oCCSSSoCCo...',
  '....oCSSSoCCo...',
  '....oSSSSSSo....',
  '...oSSo..oSSo...',
  '...oBo....oBo...',
  '...ooo....ooo...',
  '................',
];

const GUARDIAN_IDLE: PixelGrid = [
  '....ooGGGGoo....',
  '...oGYYYYYYGo...',
  '....oGGGGGGoo...',
  '....oGBBBBGGo...',
  '....oGooooGGo...',
  '..ooGGGGGGGGoo..',
  '.oWWGGGGGGGGWWo.',
  '.oWWGGMMMMGGWWo.',
  '.oWWGGMYYMGGWWo.',
  '.oWWGGGGGGGGWWo.',
  '..oWWGGGGGGWWo..',
  '...oGGGGGGGGo...',
  '...oGGBBBBGG....',
  '....oGGooGGo....',
  '....oGG..GGo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const RECLUSE_IDLE: PixelGrid = [
  '......oooo......',
  '.....oPPPoo.....',
  '....oPPPPPPo....',
  '..ooPPPPPPPPoo..',
  '.oPPPPYYYYPPPPo.',
  '..oooSSSSSSooo..',
  '....oSBBBBSo....',
  '...ooPPPPPoo....',
  '..oPPPMMMMPPPo..',
  '..oPPPCCCCPPPo..',
  '...oPPPPPPPPo...',
  '...oPPPPPPPPo...',
  '...oPPPPPPPPo...',
  '....oPPooPPo....',
  '....oPP..PPo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const IRONEYE_IDLE: PixelGrid = [
  '.....oooooo.....',
  '....oCCCCoGo....',
  '...oCCCCCCCo....',
  '...oCCWWWWCo....',
  '....oCBBBBCo....',
  '...ooSSSSSSoo...',
  '..oCCSSSSSSCCo..',
  '..oCCSMYYMSCCo..',
  '..oCCSSSSSSCCo..',
  '...oCCSSSoCCo...',
  '...oSSSSSSSo....',
  '....oSSSSSSo....',
  '....oSSooSSo....',
  '....oSS..SSo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
];

const DUCHESS_IDLE: PixelGrid = [
  '.....oooooo.....',
  '....oWWWWWWo....',
  '...oWWCCCCWWo...',
  '...oWCBBBBCCo...',
  '....oSSSSSSo....',
  '...ooCCCCCCoo...',
  '..oCCCSSSSCCCo..',
  '..oCCGGGGGGCCo..',
  '..oCCCCCCCCCCo..',
  '...oCCCCCCCCo...',
  '...oCCBBBBCCo...',
  '....oCCCCCCo....',
  '....oCC..CCo....',
  '....oSS..SSo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
];

const RAIDER_IDLE: PixelGrid = [
  '..oo........oo..',
  '..oYYooooooYYo..',
  '...oHHHHHHHHo...',
  '...oHBBBBBBHo...',
  '..ooHHHHHHHHoo..',
  '.oFFHHHHHHHHFFo.',
  'oFFFHHMMMMHHFFFo',
  'oFFFHHRYYRRHFFFo',
  '.oFFHHHHHHHHFFo.',
  '..oFFHHHHHHFFo..',
  '...oHHHHHHHHo...',
  '...oHHBBBBHHo...',
  '...oHHHo.oHHHo..',
  '...oHBo...oBHo..',
  '...ooo.....ooo..',
  '................',
  '................',
];

const EXECUTOR_IDLE: PixelGrid = [
  '...oo......oo...',
  '..oYYo....oYYo..',
  '...oYYooooYYo...',
  '...oGGGGGGGGo...',
  '....oGBBBBGGo...',
  '...ooSSSSSSoo...',
  '..oYYSSSSSSYYo..',
  '..oGGSMRRMSGGoo.',
  '..oGGSSSSSSGGo..',
  '...oGSSSSSSGo...',
  '...oSSSSSSSSo...',
  '....oSSooSSo....',
  '....oSS..SSo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
  '................',
];

const REVENANT_IDLE: PixelGrid = [
  '.....ooYYoo.....',
  '....oWWWWWWo....',
  '...oWCCCCCCWo...',
  '...oWCWWWWCWo...',
  '....oCCCCCCo....',
  '...ooCCCCCCoo...',
  '..oWWCCCCCCWWo..',
  '..oWWCCYYCCWWo..',
  '..oWWCCCCCCWWo..',
  '...oCCCCCCCCo...',
  '...oCCCCCCCCo...',
  '...oCCCCCCCCo...',
  '....oCCooCCo....',
  '....oCC..CCo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
];

const SCHOLAR_CLASS_IDLE: PixelGrid = [
  '.....oooooo.....',
  '...ooCCCCCCoo...',
  '..oCCCCCCCCCCo..',
  '....oCYYYYCo....',
  '....oCBBBBCo....',
  '...ooSSSSSSoo...',
  '..oCCSSYYSSCCo..',
  '..oCCSSSSSSCCo..',
  '..oCCSSSSSSCCo..',
  '...oCSSSSSSCo...',
  '...oSSSSSSSSo...',
  '....oSSooSSo....',
  '....oSS..SSo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
  '................',
];

const UNDERTAKER_IDLE: PixelGrid = [
  '.....oooooo.....',
  '....oPPPPPPo....',
  '...oPPPPPPPPo...',
  '...oPPWWWWPPo...',
  '....oPBBBBPo....',
  '...ooPPPPPPoo...',
  '..oGGPPPPPPGGoo.',
  '..oGGPPYYPPGGGo.',
  '..oPPPPPPPPPPo..',
  '...oPPPPPPPPo...',
  '...oPPBBBBPPo...',
  '....oPPPPPPo....',
  '....oPPooPPo....',
  '....oPP..PPo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
  '................',
];

const CRUCIBLE_BEAST_GRID: PixelGrid = [
  '..oo..........oo..',
  '.oYYoo..oo..ooYYo.',
  '..oYYYoYYYYoYYYo..',
  '..oYYYYGGGGYYYYo..',
  '.ooGGGRRWWWRGGoo..',
  'oGGGGGGGGGGGGGGGGo',
  'oGYYGGRRRRRRGGYYGo',
  'oGGGGGGGGGGGGGGGGo',
  '.oGGGGYYYYYYGGGGo.',
  '..oGGGGGGGGGGGGo..',
  '..oGGGGooooGGGGo..',
  '..oGGGo....oGGGo..',
  '..oYYo......oYYo..',
  '..ooo........ooo..',
];

const SPIRIT_HELEN_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oCCWWWWCCo...',
  '....oCWWWWCo....',
  '...ooCCCCCCoo...',
  '..oWWCCCCCCWWo..',
  '...oCCCCCCCCo...',
  '...oCCWWWWCCo...',
  '....oCCooCCo....',
  '....oCC..CCo....',
  '....ooo..ooo....',
];

const SPIRIT_FREDERICK_GRID: PixelGrid = [
  '....oooooooo....',
  '...oYYYYYYYYo...',
  '..oYYBBBBBBYYo..',
  '..oYYYYYYYYYYo..',
  '.ooCCCCCCCCCCoo.',
  'oWWCCCCCCCCCCWWo',
  'oWWCCWWWWWWCCWWo',
  '.oCCCCCCCCCCCCo.',
  '..oCCCooooCCCo..',
  '..oCCo....oCCo..',
  '..ooo......ooo..',
];

const SPIRIT_SEBASTIAN_GRID: PixelGrid = [
  '...oo..oo..oo...',
  '..oWWooWWooWWo..',
  '...oWWWWWWWWo...',
  '...oWBBWWBBWo...',
  '....oWWWWWWo....',
  '.oooCCCCCCCCooo.',
  'oWWCCWWWWWWCCWWo',
  'oWWCCCCCCCCCCWWo',
  '.ooCCWWWWWWCCoo.',
  '...oCCCCCCCCo...',
  '...oCCo..oCCo...',
  '...ooo....ooo...',
];

const SPIRIT_GHOST_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oCCWWWWCCo...',
  '....oCCCCCCo....',
  '...ooCCCCCCoo...',
  '..oCCWWWWWWCCo..',
  '..oCCCCCCCCCCo..',
  '...oCCCCCCCCo...',
  '...oCCo..oCCo...',
  '....oo....oo....',
];

const FOOTMAN_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oMMMMMMo....',
  '....oMDDDDMo....',
  '....oDRRRDDo....',
  '...ooDDDDDDo....',
  '..oTTDDDDDDTTo..',
  '..oTTDMMMMDTTo..',
  '..oTTDDDDDDTTo..',
  '...oDDDDDDDDo...',
  '....oDDDDDDo....',
  '....oDDoDDDo....',
  '....oDD..DDo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const SCHOLAR_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oCCCCCCo....',
  '...oCCCCCCCCo...',
  '...oCCBBBBCCo...',
  '....oCBBBBCo....',
  '...ooBBBBBBoo...',
  '..oBBCWWWWCBBo..',
  '..oBBCCCCCCBBo..',
  '..oBBBBBBBBBBoo.',
  '...oBBBBBBBBo...',
  '...oBBBBBBBBo...',
  '....oBBooBBo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const RAIDER_GRID: PixelGrid = [
  '....oooooooo....',
  '...oHHHHHHHHo...',
  '..oHHBBBBBBHHo..',
  '..oHBBRRRRBBHo..',
  '..ooBBBBBBBBoo..',
  '.oFFBBBBBBBBFFo.',
  '.oFFBBMMMMBBFFo.',
  '.oFFBBRRRRBBFFo.',
  '..oFFBBBBBBFFo..',
  '...oBBBBBBBBo...',
  '...oBBBBBBBBo...',
  '...oBBBo.oBBBo..',
  '...oBBo...oBBo..',
  '...ooo.....ooo..',
];

const CRUCIBLE_GRID: PixelGrid = [
  '...oooooooooo...',
  '..oGGGGGGGGGGoo.',
  '..oGGYYYYYYGGGo.',
  '..oGGGBBBBGGGGo.',
  '..oGGGooooGGGGo.',
  '.ooGGGGGGGGGGoo.',
  'oCCGGGGMMMMGGGGo',
  'oCCGGGMYRYMGGGGo',
  'oCCGGGGMMMMGGGGo',
  '.oCGGGGGGGGGGGo.',
  '..oGGGGGGGGGGoo.',
  '..oGGGGBBBBGGGo.',
  '...oGGGo.oGGGo..',
  '...oGGGo.oGGGo..',
  '...oBBo...oBBo..',
  '...ooo.....ooo..',
];

const WOLF_GRID: PixelGrid = [
  '................',
  '..oo.......oo...',
  '.oSSo.....oSSo..',
  '.oSSSooooSSSSo..',
  '..oSSCCCCSSSo...',
  '..oCCWWSSCCCo...',
  '..oSSSSSSSSSo...',
  '...oSSSSSSSo....',
  '..ooSSSSSSSoo...',
  '.oSSo.oo..oSSo..',
  '.oBo.......oBo..',
  '.ooo.......ooo..',
];

const TREE_SENTINEL_GRID: PixelGrid = [
  '.....ooYYoo.....',
  '....oGGGGGGoo...',
  '...oGGYYYYGGGo..',
  '...oGGBBBBGGo...',
  '..ooGGGGGGGGoo..',
  '.oYYGGGGGGGGYYo.',
  'oGGGGGGGGGGGGGG.',
  'oGGMMMMYYMMMMGGo',
  'oGGMMGGGGGGMMGGo',
  '.oGGGGGGGGGGGGo.',
  '..oGGGo..oGGGo..',
  '..oGGo....oGGo..',
  '..oBBo....oBBo..',
  '..ooo......ooo..',
];

const BLOODHOUND_GRID: PixelGrid = [
  '....oooooooo....',
  '...oSSSSSSSSo...',
  '..oSSSRRRRSSSo..',
  '..ooSSSSSSSSoo..',
  '.oCCSSSSSSSSCCo.',
  '.oCCSSMMMMSSCCo.',
  '..oCCSSSSSSCCo..',
  '..oCCSSRRSSCCo..',
  '...oSSSSSSSSo...',
  '...oSSSo.oSSSo..',
  '..oSSo.....oSSo.',
  '..ooo.......ooo.',
];

const LORETTA_GRID: PixelGrid = [
  '....ooCCCCoo....',
  '...oCWWWWWWCo...',
  '...oCCBBBBCCo...',
  '..ooCCCCCCCCoo..',
  '.oBBCCCCCCCCBBo.',
  'oBBBCCWWWWCCBBBo',
  'oBBBCCCCCCCCBBBo',
  '.oBBCCCCCCCCBBo.',
  '..oBBBBBBBBBBo..',
  '..oBBo.oo.oBBo..',
  '..ooo......ooo..',
];

const MAGMA_WYRM_GRID: PixelGrid = [
  '.oo..........oo.',
  'oFFoo..oooo..oo.',
  'oFRFFooFFFFooFFo',
  '.oFFFFFFFFFFFFo.',
  '..oFFRRRRRRFFo..',
  '.ooFFRYYYYRFFoo.',
  'oFFFFRRRRRRFFFFo',
  'oFFFFFFFFFFFFFFo',
  '.oFFFooFFooFFFo.',
  '..oFFo.oo.oFFo..',
  '..oRRo....oRRo..',
  '..ooo......ooo..',
];

const ERDTREE_AVATAR_GRID: PixelGrid = [
  '...ooYYYYYYoo...',
  '..oYYGGGGGGYYo..',
  '.oGGGGWWWWGGGGo.',
  '.oGGGBBBBBBGGBo.',
  'oGGGGGGGGGGGGGGo',
  'oGYYGMMMMMMGYYGo',
  'oGGGGMYYYYMGGGGo',
  'oGGGGMMMMMMGGGGo',
  '.oGGGGGGGGGGGGo.',
  '..oGGGooooGGGo..',
  '..oGGGo..oGGGo..',
  '..oBBo....oBBo..',
  '..ooo......ooo..',
];

const DEATH_BIRD_GRID: PixelGrid = [
  '.oo..........oo.',
  'oCCo..oooo..oCCo',
  'oCCCoCCCCCCoCCCo',
  '.oCCCWWCCWWCCCo.',
  '..oCCCCCCCCCCo..',
  '.ooCCBBBBBBCCoo.',
  'oCCCCBBWWBBCCCCo',
  'oCCCCBBBBBBCCCCo',
  '.oCCCooCCooCCCo.',
  '..oCCo....oCCo..',
  '..oBBo....oBBo..',
  '..ooo......ooo..',
];

const GODSKIN_GRID: PixelGrid = [
  '.....ooWWoo.....',
  '....oWWWWWWo....',
  '....oWBBBBWo....',
  '...ooWWWWWWoo...',
  '..oPPWWWWWWPPo..',
  '..oPPWGGGGWPPo..',
  '..oPPWWWWWWPPo..',
  '...oPPPPPPPPo...',
  '...oPPWWWWPPo...',
  '...oPPWWWWPPo...',
  '....oPPooPPo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const MARGIT_GRID: PixelGrid = [
  '...oo......oo...',
  '..oYYo....oYYo..',
  '...oYYooooYYo...',
  '...oHHHHHHHHo...',
  '..oHHHRRRRHHHo..',
  '..oHHHHHHHHHHo..',
  '.ooTTTTTTTTTToo.',
  'oTTTGGGGGGGGTTTo',
  'oTTTGGMMMMGGTTTo',
  'oTTTGGGGGGGGTTTo',
  '.oTTTTTTTTTTTTo.',
  '..oTTTTTTTTTTo..',
  '..oTTTToTTTTo...',
  '...oTTo..oTTo...',
  '...oBBo..oBBo...',
  '...ooo....ooo...',
];

const GLADIUS_GRID: PixelGrid = [
  '.oo......oooo......oo...',
  'oVVoo...oVVVVo...ooVVo..',
  'oVRVVo.oVVRRVVo.oVVRVo..',
  '.oVVVVooVVVVVVooVVVVo...',
  '..oVVVFFVVFFVVFFVVVo....',
  '...oVVFFFFFFFFFVVVo.....',
  '..ooVVFFRRRRRRFFVVoo....',
  '.oVVVVFRRRRRRRRFVVVVo...',
  '.oVVVFFRRRRRRRRFFVVVo...',
  '..oVVVVFFFFFFFFVVVVo....',
  '...oVVVVVVVVVVVVVVo.....',
  '...oVVVooVVVVooVVVo.....',
  '..oVVVo..oVVo..oVVVo....',
  '..oRRo...oRRo...oRRo....',
  '..ooo....ooo....ooo.....',
];

const HEOLSTOR_GRID: PixelGrid = [
  '..oo...oooo...oo....oo..',
  '.oCCo.oCCCCo.oCCo..oCCo.',
  '.oCVVoCVVVVCoCVVo.oCVVo.',
  '..oVVVVWWWWVVVVooVVVVo..',
  '...oVVVCCCCVVVVVVVVVo...',
  '..ooVVCCCCCCVVVVCCVVo...',
  '.oCCVVCWWWWCVVVVWWVCo...',
  'oCCCVVCCCCCCVVVVCCVVCoo.',
  '.oCCVVVVVVVVVVVVVVVVCCo.',
  '..oVVVVCCCCVVVVCCCCVVo..',
  '...oVVVo..oVVVo..oVVVo..',
  '..oCCCo...oCCCo...oCCCo.',
  '..oooo....oooo....oooo..',
];

const GRACE_GRID: PixelGrid = [
  '.......yy.......',
  '......yYYy......',
  '.....yYWWYy.....',
  '.....yYYYYy.....',
  '......yYYy......',
  '.......GG.......',
  '......GGGG......',
  '.....GGYYGG.....',
  '....oSSSSSSo....',
  '...oSSDDDDSSo...',
  '..oSSDDDDDDSSo..',
  '..oooooooooooo..',
];

const HAWK_TREE_GRID: PixelGrid = [
  '.....ooCCoo.....',
  '....oCCWWCCo....',
  '..ooCCCCCCCCoo..',
  '.oCCWWCCCCWWCCo.',
  '..oCCCCCCCCCCo..',
  '....ooCCCCoo....',
  '......oBBo......',
  '.....oBBBBoo....',
  '....oBBSSBBBo...',
  '....oSSSSSSSo...',
  '...ooSDDDDSSoo..',
  '...ooooooooooo..',
];

const SPIRIT_HAWK_UP: PixelGrid = [
  '.oo............oo.',
  'oCCo..........oCCo',
  'oCWWo...oo...oWWCo',
  '.oCCCooCCCCooCCCo.',
  '..oCCCCWWWWCCCCo..',
  '...ooCCCCCCCCoo...',
  '.....oCCYYCCo.....',
  '......oCCCCo......',
  '.....oCC..CCo.....',
  '.....oo....oo.....',
];

const SPIRIT_HAWK_DOWN: PixelGrid = [
  '.......oooo.......',
  '......oWWWWo......',
  '....ooCCCCCCoo....',
  '..ooCCYYYYYYCCoo..',
  '.oCCCooCCCCooCCCo.',
  'oCCCo..oCCo..oCCCo',
  'oCCo...oCCo...oCCo',
  '.oo....oCCo....oo.',
  '.......oCCo.......',
  '........oo........',
];

const SHRINE_CHEST_GRID: PixelGrid = [
  '....oooooooo....',
  '...oGGGGGGGGo...',
  '..oGGYYYYYYGGo..',
  '..oGGCCCCCCGGoo.',
  '..oGGGGGGGGGGGo.',
  '..oDDDDDDDDDDDo.',
  '..oDDGGGGGGDDDo.',
  '..oDDDDDDDDDDDo.',
  '..ooooooooooooo.',
];

const FLASK_PICKUP_GRID: PixelGrid = [
  '.....oooo.....',
  '....oGGGGoo...',
  '....oYYYYGo...',
  '.....oGGo.....',
  '...ooRRRRoo...',
  '..oRRRRRRRRo..',
  '..oRRRWWWRRo..',
  '..oRRRRRRRRo..',
  '...oRRRRRRo...',
  '...oooooooo...',
];

const WEAPON_PEDESTAL_GRID: PixelGrid = [
  '......oo......',
  '.....oCCo.....',
  '.....oWWo.....',
  '.....oCCo.....',
  '....oGGGGoo...',
  '.....oCCo.....',
  '...ooSSSSoo...',
  '..oSSDDDDSSo..',
  '..oooooooooo..',
];

const TRAINING_DUMMY_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oSSSSSSo....',
  '....oSMMMMSo....',
  '....oSSSSSSo....',
  '.....ooBBoo.....',
  '.oooBBBBBBBBooo.',
  '.oWWBTTTTTTBWWo.',
  '.oooBTTTTTTBooo.',
  '....oTTGGTTTo...',
  '....oTTTTTTTo...',
  '.....oBBBBoo....',
  '......oBBo......',
  '......oBBo......',
  '....ooBBBBo.....',
  '...oBBBBBBBoo...',
  '...oooooooooo...',
];

const LIBRA_GRID: PixelGrid = [
  '..oo..............oo..',
  '.oYYo...oooooo...oYYo.',
  '..oYYooYYYYYYYYooYYo..',
  '...oYYoYGGGGGGYoYYo...',
  '....ooGVVVVVVVVGoo....',
  '...ooGVVYYYYYYVVGoo...',
  '..oGGVVVWWWWWWVVVGGo..',
  '..oGGVVVVVVVVVVVVGGo..',
  '.oYYGGVVVRRRRVVVGGYYo.',
  '.oYYGGVVVVVVVVVVGGYYo.',
  '..ooGGVVVVGGVVVVGGoo..',
  '....oGVVVVVVVVVVGo....',
  '...oGGVVVVVVVVVVGGo...',
  '...oGVVVVVVVVVVVVGo...',
  '....oVVVVVVVVVVVVo....',
  '....oVVVoo..ooVVVo....',
  '....oYYo......oYYo....',
  '....ooo........ooo....',
];

const HUB_DUCHESS_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oWWWWWWo....',
  '...oWWCCCCWWo...',
  '...oWCBBBBCCo...',
  '....oSSSSSSo....',
  '...ooCCCCCCoo...',
  '..oCCCSSSSCCCo..',
  '..oCCGGGGGGCCo..',
  '..oCCCCCCCCCCo..',
  '...oCCCCCCCCo...',
  '...oCCBBBBCCo...',
  '....oCCCCCCo....',
  '....oCC..CCo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const HUB_SMITH_GRID: PixelGrid = [
  '.....oooooo.....',
  '....oHHHHHHo....',
  '...oHDDDDDDHo...',
  '...oHDRRRRDHo...',
  '....oBBBBBBoo...',
  '..ooDDDDDDDDoo..',
  '.oMMDDDDDDDDMMo.',
  '.oMMDDRRRRMMDMo.',
  '..oMDDDDDDDDMo..',
  '...oDDDDDDDDo...',
  '...oDDGGGGDDo...',
  '....oDD..DDo....',
  '....oBo..oBo....',
  '....ooo..ooo....',
];

const NIGHTFARER_MIRROR_GRID: PixelGrid = [
  '.....oooooooo.....',
  '....oGGGGGGGGoo...',
  '...oGGYYYYYYGGo...',
  '...oGYCCCCCCYGo...',
  '..oGGYCCWWCCYGGo..',
  '..oGYCCCCCCCCYGo..',
  '..oGYCCWWWWCCYGo..',
  '..oGYCCCCCCCCYGo..',
  '..oGYCCSSSSCCYGo..',
  '..oGGYCCCCCCYGGo..',
  '...oGGYYYYYYGGo...',
  '....oGGGGGGGGo....',
  '....oDDDDDDDDo....',
  '...oDDDGGGGDDDo...',
  '...oooooooooooo...',
];

const RELIC_ALTAR_GRID: PixelGrid = [
  '......oooooo......',
  '....ooCCCCCCoo....',
  '...oCCWWWWWWCCo...',
  '...oCCGGGGGGCCo...',
  '....ooGGGGGGoo....',
  '.....oDDDDDDo.....',
  '...ooDDDDDDDDoo...',
  '..oDDGGGGGGGGDDo..',
  '..oDDDDDDDDDDDDo..',
  '..oDDSSSSSSSSDDoo.',
  '..oDDDDDDDDDDDDDo.',
  '..ooooooooooooooo.',
];

const WEAPON_RACK_GRID: PixelGrid = [
  '.oooooooooooooooo.',
  '.oBBBBBBBBBBBBBBo.',
  '..oBoSSoCCoYYoBo..',
  '..oBoSSoCCoYYoBo..',
  '..oBoGGooooGGoBo..',
  '..oBoSSoSSoSSoBo..',
  '..oBoSSoSSoSSoBo..',
  '..oBBBBBBBBBBBBo..',
  '.oBo..........oBo.',
  '.ooo..........ooo.',
];

const NIGHTFARER_PALETTES: Record<NightfarerId, Palette> = {
  wylder: {
    o: '#0c0e14',
    S: '#9aa4b8',
    H: '#cbd5e1',
    B: '#1e293b',
    C: '#334155',
    M: '#475569',
    G: '#d4af37',
  },
  guardian: {
    o: '#0c0e14',
    G: '#b8863b',
    Y: '#f3d078',
    B: '#1c1917',
    W: '#e2e8f0',
    M: '#78350f',
  },
  recluse: {
    o: '#0c0e14',
    P: '#312e81',
    Y: '#d4af37',
    S: '#cbd5e1',
    B: '#1e1b4b',
    M: '#4f46e5',
    C: '#60a5fa',
  },
  ironeye: {
    o: '#0c0e14',
    C: '#166534',
    G: '#fde047',
    W: '#dcfce7',
    B: '#052e16',
    S: '#334155',
    M: '#1e293b',
    Y: '#eab308',
  },
  duchess: {
    o: '#0c0e14',
    W: '#e2e8f0',
    C: '#4f46e5',
    B: '#1e1b4b',
    S: '#c7d2fe',
    G: '#d4af37',
  },
  raider: {
    o: '#0c0e14',
    Y: '#f59e0b',
    H: '#78716c',
    B: '#1c1917',
    F: '#a8a29e',
    M: '#44403c',
    R: '#b91c1c',
  },
  executor: {
    o: '#0c0e14',
    Y: '#fde047',
    G: '#b45309',
    B: '#1c1917',
    S: '#334155',
    M: '#64748b',
    R: '#dc2626',
  },
  revenant: {
    o: '#0c0e14',
    Y: '#fde047',
    W: '#f1f5f9',
    C: '#38bdf8',
    B: '#0f172a',
  },
  scholar: {
    o: '#0c0e14',
    C: '#0f766e',
    Y: '#facc15',
    B: '#042f2e',
    S: '#1e293b',
  },
  undertaker: {
    o: '#0c0e14',
    P: '#4c1d95',
    W: '#f3e8ff',
    B: '#1e1b4b',
    G: '#d4af37',
    Y: '#fde047',
  },
};

const ENEMY_PALETTES: Record<EnemyKind, Palette> = {
  footman: { o: '#0a0b0e', M: '#64748b', D: '#3f3f46', R: '#dc2626', T: '#57534e', B: '#18181b' },
  scholar: { o: '#0a0b0e', C: '#38bdf8', B: '#1e3a8a', W: '#e0f2fe' },
  raider: { o: '#0a0b0e', H: '#71717a', B: '#3f2e26', R: '#ef4444', F: '#a8a29e', M: '#27272a' },
  crucible: { o: '#0a0b0e', G: '#92400e', Y: '#f59e0b', B: '#1c1917', C: '#b45309', M: '#451a03', R: '#ef4444' },
  cleanrot: { o: '#0a0b0e', G: '#ca8a04', Y: '#fef08a', B: '#451a03', C: '#fb7185', M: '#9f1239', R: '#e11d48' },
  banished_knight: { o: '#0a0b0e', H: '#94a3b8', B: '#1e293b', R: '#b91c1c', F: '#64748b', M: '#334155' },
  fire_monk: { o: '#0a0b0e', M: '#7c2d12', D: '#431407', R: '#fb923c', T: '#c2410c', B: '#1c1917' },
  frost_wolf: { o: '#0a0b0e', S: '#94a3b8', C: '#7dd3fc', W: '#e0f2fe', B: '#1e293b' },
  albinauric: { o: '#0a0b0e', C: '#a5f3fc', B: '#334155', W: '#f8fafc' },
  omen_brute: { o: '#0a0b0e', H: '#57534e', B: '#292524', R: '#f59e0b', F: '#78716c', M: '#1c1917' },
  misbegotten: { o: '#0a0b0e', H: '#991b1b', B: '#450a0a', R: '#fbbf24', F: '#dc2626', M: '#292524' },
  tree_sentinel: { o: '#0a0b0e', G: '#ca8a04', Y: '#fef08a', B: '#422006', M: '#78350f' },
  draconic_sentinel: { o: '#0a0b0e', G: '#a16207', Y: '#facc15', B: '#451a03', M: '#dc2626' },
  bloodhound: { o: '#0a0b0e', S: '#64748b', R: '#ef4444', C: '#334155', M: '#1e293b' },
  loretta: { o: '#0a0b0e', C: '#60a5fa', W: '#e0f2fe', B: '#1e3a8a' },
  magma_wyrm: { o: '#0a0b0e', F: '#7c2d12', R: '#ef4444', Y: '#facc15' },
  black_knife: { o: '#07060b', S: '#312e81', R: '#ef4444', C: '#6366f1', M: '#1e1b4b' },
  bell_hunter: { o: '#0a0b0e', S: '#44403c', R: '#dc2626', C: '#991b1b', M: '#1c1917' },
  erdtree_avatar: { o: '#0a0b0e', Y: '#fde047', G: '#78350f', W: '#fef9c3', B: '#451a03', M: '#ca8a04' },
  fallingstar: { o: '#07060b', F: '#3b0764', R: '#c084fc', Y: '#f5d0fe' },
  death_bird: { o: '#07060b', C: '#cbd5e1', W: '#93c5fd', B: '#0f172a' },
  nights_cavalry: { o: '#050508', G: '#1e293b', Y: '#94a3b8', B: '#090b10', M: '#334155' },
  godskin: { o: '#0a0b0e', W: '#e7e5e4', B: '#1c1917', P: '#581c87', G: '#f59e0b' },
  margit: { o: '#0a0b0e', Y: '#fde047', H: '#78716c', R: '#f59e0b', T: '#44403c', G: '#656058', M: '#b45309', B: '#1c1917' },
  morgott: { o: '#0a0b0e', Y: '#fef08a', H: '#a8a29e', R: '#ef4444', T: '#581c87', G: '#ca8a04', M: '#f97316', B: '#1c1917' },
  gladius: { o: '#07060b', V: '#4c1d95', R: '#f97316', F: '#1e1b4b' },
  gladius_echo: { o: '#07060b', V: '#3b82f6', R: '#93c5fd', F: '#172554' },
  heolstor: { o: '#05040a', C: '#38bdf8', V: '#312e81', W: '#f8fafc' },
  adel: { o: '#07060b', V: '#7f1d1d', R: '#facc15', F: '#1e1b4b', Y: '#fef08a' },
  libra: { o: '#07060b', Y: '#fde047', G: '#a16207', V: '#4c1d95', W: '#fef9c3', R: '#f43f5e' },
  training_dummy: { o: '#0c0e14', S: '#94a3b8', M: '#475569', B: '#78350f', T: '#ca8a04', W: '#e2e8f0', G: '#d4af37' },
};

export function getPlayerSprite(classId: NightfarerId, stepFrame: boolean): HTMLCanvasElement {
  const pal = NIGHTFARER_PALETTES[classId];
  let grid: PixelGrid;
  switch (classId) {
    case 'wylder':
      grid = stepFrame ? WYLDER_STEP : WYLDER_IDLE;
      break;
    case 'guardian':
      grid = GUARDIAN_IDLE;
      break;
    case 'recluse':
      grid = RECLUSE_IDLE;
      break;
    case 'ironeye':
      grid = IRONEYE_IDLE;
      break;
    case 'duchess':
      grid = DUCHESS_IDLE;
      break;
    case 'raider':
      grid = RAIDER_IDLE;
      break;
    case 'executor':
      grid = EXECUTOR_IDLE;
      break;
    case 'revenant':
      grid = REVENANT_IDLE;
      break;
    case 'scholar':
      grid = SCHOLAR_CLASS_IDLE;
      break;
    case 'undertaker':
      grid = UNDERTAKER_IDLE;
      break;
    default:
      grid = WYLDER_IDLE;
      break;
  }
  return bakeGrid(`player_${classId}_${stepFrame ? 1 : 0}`, grid, pal);
}

export function getBeastFormSprite(): HTMLCanvasElement {
  return bakeGrid('executor_crucible_beast', CRUCIBLE_BEAST_GRID, {
    o: '#0a0806',
    Y: '#fde047',
    G: '#b45309',
    R: '#ef4444',
    W: '#fef9c3',
  });
}

export function getSpiritSprite(kind: AllySpiritKind): HTMLCanvasElement {
  const pal: Palette =
    kind === 'frederick'
      ? { o: '#090d16', Y: '#fde047', B: '#1e293b', C: '#7dd3fc', W: '#e0f2fe' }
      : { o: '#090d16', C: '#67e8f9', W: '#ecfeff', B: '#0f172a' };
  const grid =
    kind === 'helen'
      ? SPIRIT_HELEN_GRID
      : kind === 'frederick'
        ? SPIRIT_FREDERICK_GRID
        : kind === 'sebastian'
          ? SPIRIT_SEBASTIAN_GRID
          : SPIRIT_GHOST_GRID;
  return bakeGrid(`ally_spirit_${kind}`, grid, pal);
}

export function getEnemySprite(kind: EnemyKind): HTMLCanvasElement {
  const pal = ENEMY_PALETTES[kind];
  let grid: PixelGrid;
  switch (kind) {
    case 'footman':
    case 'fire_monk':
      grid = FOOTMAN_GRID;
      break;
    case 'scholar':
    case 'albinauric':
      grid = SCHOLAR_GRID;
      break;
    case 'raider':
    case 'banished_knight':
    case 'omen_brute':
    case 'misbegotten':
      grid = RAIDER_GRID;
      break;
    case 'crucible':
    case 'cleanrot':
      grid = CRUCIBLE_GRID;
      break;
    case 'frost_wolf':
      grid = WOLF_GRID;
      break;
    case 'tree_sentinel':
    case 'draconic_sentinel':
    case 'nights_cavalry':
      grid = TREE_SENTINEL_GRID;
      break;
    case 'bloodhound':
    case 'black_knife':
    case 'bell_hunter':
      grid = BLOODHOUND_GRID;
      break;
    case 'loretta':
      grid = LORETTA_GRID;
      break;
    case 'magma_wyrm':
    case 'fallingstar':
      grid = MAGMA_WYRM_GRID;
      break;
    case 'erdtree_avatar':
      grid = ERDTREE_AVATAR_GRID;
      break;
    case 'death_bird':
      grid = DEATH_BIRD_GRID;
      break;
    case 'godskin':
      grid = GODSKIN_GRID;
      break;
    case 'margit':
    case 'morgott':
      grid = MARGIT_GRID;
      break;
    case 'heolstor':
      grid = HEOLSTOR_GRID;
      break;
    case 'libra':
      grid = LIBRA_GRID;
      break;
    case 'training_dummy':
      grid = TRAINING_DUMMY_GRID;
      break;
    default:
      grid = GLADIUS_GRID;
      break;
  }
  return bakeGrid(`enemy_${kind}`, grid, pal);
}

export function getGraceSprite(): HTMLCanvasElement {
  return bakeGrid('prop_grace', GRACE_GRID, {
    o: '#0c0e14',
    y: '#fbbf24',
    Y: '#fde047',
    W: '#fef9c3',
    G: '#d4af37',
    S: '#57534e',
    D: '#292524',
  });
}

export function getHawkTreeSprite(): HTMLCanvasElement {
  return bakeGrid('prop_hawk_tree', HAWK_TREE_GRID, {
    o: '#0c0e14',
    C: '#38bdf8',
    W: '#e0f2fe',
    B: '#78350f',
    S: '#64748b',
    D: '#334155',
  });
}

export function getSpiritHawkSprite(flapUp: boolean): HTMLCanvasElement {
  return bakeGrid(`prop_spirit_hawk_${flapUp ? 1 : 0}`, flapUp ? SPIRIT_HAWK_UP : SPIRIT_HAWK_DOWN, {
    o: '#070b14',
    C: '#38bdf8',
    W: '#e0f2fe',
    Y: '#fde047',
  });
}

export function getShrineChestSprite(claimed: boolean): HTMLCanvasElement {
  return bakeGrid(`prop_chest_${claimed ? 1 : 0}`, SHRINE_CHEST_GRID, {
    o: '#0c0e14',
    G: claimed ? '#475569' : '#b45309',
    Y: claimed ? '#64748b' : '#fbbf24',
    C: claimed ? '#334155' : '#38bdf8',
    D: '#27272a',
  });
}

export function getFlaskPickupSprite(): HTMLCanvasElement {
  return bakeGrid('prop_flask', FLASK_PICKUP_GRID, {
    o: '#0c0e14',
    G: '#d4af37',
    Y: '#fde047',
    R: '#dc2626',
    W: '#fca5a5',
  });
}

export function getWeaponPedestalSprite(accentHex: string): HTMLCanvasElement {
  return bakeGrid(`prop_weapon_${accentHex}`, WEAPON_PEDESTAL_GRID, {
    o: '#0c0e14',
    C: accentHex,
    W: '#f8fafc',
    G: '#d4af37',
    S: '#64748b',
    D: '#334155',
  });
}

export function getHubStationSprite(
  kind: 'mirror' | 'altar' | 'rack' | 'duchess' | 'smith'
): HTMLCanvasElement {
  switch (kind) {
    case 'mirror':
      return bakeGrid('hub_mirror', NIGHTFARER_MIRROR_GRID, {
        o: '#090b10',
        G: '#b48a3e',
        Y: '#fde047',
        C: '#38bdf8',
        W: '#e0f2fe',
        S: '#94a3b8',
        D: '#334155',
      });
    case 'altar':
      return bakeGrid('hub_altar', RELIC_ALTAR_GRID, {
        o: '#090b10',
        C: '#818cf8',
        W: '#e0e7ff',
        G: '#d4af37',
        D: '#2b303d',
        S: '#64748b',
      });
    case 'rack':
      return bakeGrid('hub_rack', WEAPON_RACK_GRID, {
        o: '#090b10',
        B: '#78350f',
        S: '#cbd5e1',
        C: '#38bdf8',
        Y: '#fde047',
        G: '#d4af37',
      });
    case 'duchess':
      return bakeGrid('hub_duchess', HUB_DUCHESS_GRID, {
        o: '#090b10',
        W: '#e2e8f0',
        C: '#6366f1',
        B: '#1e1b4b',
        S: '#f1f5f9',
        G: '#d4af37',
      });
    case 'smith':
      return bakeGrid('hub_smith', HUB_SMITH_GRID, {
        o: '#090b10',
        H: '#78716c',
        D: '#44403c',
        R: '#f97316',
        B: '#1c1917',
        M: '#64748b',
        G: '#d4af37',
      });
  }
}
