import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBoonToStats,
  applyEquippedRelics,
  applyLevelUp,
  applyStatusBuildup,
  buildWeaponViewItem,
  canClaimAttackToken,
  canSpendStamina,
  checkArcHit,
  checkCircleOverlap,
  computeBleedBurst,
  computeDamage,
  computeLevelUpCost,
  computeRingState,
  computeWeaponEffectiveAttack,
  computeWeaponUpgradeCost,
  createInitialPlayerStats,
  findSafeRespawnNearDeath,
  isPermadeathPhase,
  isPointInsideSafeRing,
  isSameClassWeaponPair,
  pickDistinctBossRegions,
  rollBoonChoices,
  rollBossRewardCards,
  shouldEnemyAggro,
  shouldEnemyLeash,
} from './rules';
import { DAY1_DURATION, DAY2_DURATION, NIGHTLORD_ARENA_SIZE, WEAPONS } from './constants';
import { generateLimveldWorld, generateRoundtableHold } from './worldGen';

test('level 1 starts low and leveling up grows HP, FP, and damage significantly', () => {
  const c1 = computeLevelUpCost(1);
  const c2 = computeLevelUpCost(2);
  assert.ok(c2 > c1);

  const stats = createInitialPlayerStats('wylder');
  assert.ok(stats.maxHp <= 70);
  assert.ok(stats.maxFp <= 30);
  assert.equal(applyLevelUp(stats), null);

  stats.runes = c1 + 50;
  const leveled = applyLevelUp(stats);
  assert.ok(leveled !== null);
  assert.equal(leveled.level, 2);
  assert.equal(leveled.runes, 50);
  assert.ok(leveled.maxHp >= stats.maxHp + 20);
  assert.ok(leveled.maxFp >= stats.maxFp + 10);
  assert.ok(leveled.baseDamage > stats.baseDamage);
});

test('boons modify stats and avoid duplicate choices when pool allows', () => {
  const stats = createInitialPlayerStats('guardian');
  const upgraded = applyBoonToStats(stats, 'erdtree_blessing');
  assert.equal(upgraded.maxHp, stats.maxHp + 35);
  assert.ok(upgraded.damageReduction > 0);

  const phalanx = applyBoonToStats(stats, 'carian_phalanx');
  assert.equal(phalanx.carianPhalanx, true);

  const storm = applyBoonToStats(stats, 'storm_tempest');
  assert.equal(storm.lightningAura, true);

  const rot = applyBoonToStats(stats, 'rot_bloom');
  assert.equal(rot.rotBuild, 26);
  assert.equal(rot.rotExplosionOnKill, true);

  const blackflame = applyBoonToStats(stats, 'black_flame_blade');
  assert.equal(blackflame.blackflameBurn, true);

  const frost = applyBoonToStats(stats, 'frost_aura');
  assert.equal(frost.frostAura, true);

  const thorns = applyBoonToStats(stats, 'thorns_retaliation');
  assert.equal(thorns.thornsOnHit, true);
  assert.ok(thorns.damageReduction >= 0.1);

  const vow = applyBoonToStats(stats, 'golden_vow');
  assert.equal(vow.goldenVow, true);
  assert.ok(vow.baseDamage > stats.baseDamage);

  const swift = applyBoonToStats(stats, 'bloodhound_step');
  assert.equal(swift.astralRollSlash, true);
  assert.ok(swift.skillCooldownMult < 1);
  assert.ok(swift.moveSpeed > stats.moveSpeed);

  const choices = rollBoonChoices(['erdtree_blessing', 'carian_echo']);
  assert.equal(choices.length, 3);
  assert.ok(choices.every((c) => c.id !== 'erdtree_blessing' && c.id !== 'carian_echo'));
});

test('Nightflame ring targets distinct regions and Nightlord locks to Astral Abyss arena', () => {
  assert.ok(DAY1_DURATION >= 540);
  assert.ok(DAY2_DURATION >= 540);
  const early = computeRingState('day1', 0, 3400, 3400);
  const late = computeRingState('day1', 480, 3400, 3400);
  assert.equal(early.phaseTimeLeft, DAY1_DURATION);
  assert.ok(late.currentRadius < early.currentRadius);
  assert.equal(late.centerX, 3400);
  assert.equal(late.isShrinking, true);

  const { night1Region, night2Region } = pickDistinctBossRegions();
  assert.notEqual(night1Region.id, night2Region.id);

  const bossRing = computeRingState('nightlord', 30);
  const arenaMid = NIGHTLORD_ARENA_SIZE / 2;
  assert.equal(bossRing.centerX, arenaMid);
  assert.equal(isPointInsideSafeRing(arenaMid, arenaMid, bossRing), true);
  assert.equal(isPointInsideSafeRing(arenaMid + 1050, arenaMid, bossRing), false);
});

test('status buildup triggers cleanly at threshold and bleed deals scaled burst', () => {
  const step1 = applyStatusBuildup(40, 38, 100);
  assert.equal(step1.triggered, false);
  assert.equal(step1.newMeter, 78);

  const step2 = applyStatusBuildup(step1.newMeter, 38, 100);
  assert.equal(step2.triggered, true);
  assert.equal(step2.newMeter, 0);

  assert.ok(computeBleedBurst(500, false) > computeBleedBurst(500, true));
});

test('territory aggro and leash keep distant enemies idle until approached', () => {
  assert.equal(shouldEnemyAggro(400, 245), false);
  assert.equal(shouldEnemyAggro(220, 245), true);
  assert.equal(shouldEnemyLeash(500, 650), false);
  assert.equal(shouldEnemyLeash(700, 650), true);
});

test('melee arc hit detection and shield damage mitigation', () => {
  assert.equal(checkArcHit(100, 100, 0, 64, 1.2, 150, 105, 16), true);
  assert.equal(checkArcHit(100, 100, 0, 64, 0.8, 50, 100, 16), false);
  assert.equal(checkCircleOverlap(0, 0, 10, 15, 0, 6), true);

  const normal = computeDamage(30, 1, false, false);
  const crit = computeDamage(30, 1, true, false);
  const blocked = computeDamage(30, 1, false, true);
  assert.ok(crit > normal);
  assert.ok(blocked < normal);
});

test('stamina gate and enemy attack token pool enforce fairness', () => {
  assert.equal(canSpendStamina(20, 18), true);
  assert.equal(canSpendStamina(0, 18), false);

  const mobs = [
    { isBoss: false, state: 'windup' as const, hasAttackToken: true },
    { isBoss: false, state: 'attack' as const, hasAttackToken: true },
    { isBoss: false, state: 'chase' as const, hasAttackToken: false },
  ];
  assert.equal(canClaimAttackToken(mobs, 3), true);
  mobs[2].hasAttackToken = true;
  assert.equal(canClaimAttackToken(mobs, 3), false);
});

test('weapon rarity scaling, upgrade costs, and Strengthen Armament view items', () => {
  const common = WEAPONS.wylder_longsword;
  const rare = WEAPONS.reduvia;
  const epic = WEAPONS.moonveil;
  const legendary = WEAPONS.maliketh_black_blade;

  const atkCommon = computeWeaponEffectiveAttack(14, common, 0);
  const atkRare = computeWeaponEffectiveAttack(14, rare, 0);
  const atkEpic = computeWeaponEffectiveAttack(14, epic, 0);
  const atkLeg0 = computeWeaponEffectiveAttack(14, legendary, 0);
  const atkLeg3 = computeWeaponEffectiveAttack(14, legendary, 3);

  assert.ok(atkEpic > atkCommon);
  assert.ok(atkLeg0 > atkEpic);
  assert.ok(atkLeg0 > atkRare);
  assert.ok(atkLeg3 > atkLeg0 * 1.6);

  assert.ok(computeWeaponUpgradeCost('legendary', 0) > computeWeaponUpgradeCost('common', 0));
  assert.ok(computeWeaponUpgradeCost('rare', 2) > computeWeaponUpgradeCost('rare', 0));

  const view = buildWeaponViewItem({ uid: 'test_1', defId: 'blasphemous_blade', upgradeLevel: 2 }, 18);
  assert.ok(view !== null);
  assert.equal(view.def.rarity, 'legendary');
  assert.equal(view.upgradeLevel, 2);
  assert.ok(view.effectiveAttack > 100);
});

test('Limveld world spawns 119+ bosses, 500+ mobs, Spirit Hawks, and distinct boss regions', () => {
  const world = generateLimveldWorld(12345);
  const bosses = world.enemies.filter((e) => e.isBoss);
  const mobs = world.enemies.filter((e) => !e.isBoss);
  assert.ok(bosses.length >= 119, `Expected >= 119 bosses, got ${bosses.length}`);
  assert.ok(mobs.length >= 500, `Expected >= 500 mobs, got ${mobs.length}`);
  assert.ok(world.hawkPerches.length >= 8);
  assert.ok(world.graces.length >= 15);
  assert.notEqual(world.night1Region.id, world.night2Region.id);
  // Ensure enemies start idle until approached
  assert.ok(world.enemies.every((e) => e.state === 'idle'));
});

test('same-class dual wielding activates Powerstance and boss drop rolls 3 diverse reward cards', () => {
  assert.equal(isSameClassWeaponPair(WEAPONS.reduvia, WEAPONS.misericorde), true);
  assert.equal(isSameClassWeaponPair(WEAPONS.maliketh_black_blade, WEAPONS.ruins_greatsword), true);
  assert.equal(isSameClassWeaponPair(WEAPONS.moonveil, WEAPONS.uchigatana), true);
  assert.equal(isSameClassWeaponPair(WEAPONS.reduvia, WEAPONS.moonveil), false);
  assert.equal(isSameClassWeaponPair(WEAPONS.wylder_longsword, WEAPONS.heater_shield), false);

  const cards = rollBossRewardCards([], ['wylder_longsword'], 'maliketh_black_blade');
  assert.equal(cards.length, 3);
  assert.equal(cards[0].kind, 'weapon');
  assert.equal(cards[0].weaponId, 'maliketh_black_blade');
  assert.equal(cards[1].kind, 'boon');
  assert.ok(cards[2].kind === 'weapon' || cards[2].kind === 'blessing');

  const cardsWithBlessing = rollBossRewardCards([], ['wylder_longsword'], 'maliketh_black_blade', () => 0.9);
  assert.equal(cardsWithBlessing[2].kind, 'blessing');
});

test('permadeath only triggers on Night 1, Night 2, and Nightlord boss phases; daytime respawns safely nearby', () => {
  assert.equal(isPermadeathPhase('day1'), false);
  assert.equal(isPermadeathPhase('day2'), false);
  assert.equal(isPermadeathPhase('nightlord_gate'), false);
  assert.equal(isPermadeathPhase('night1'), true);
  assert.equal(isPermadeathPhase('night2'), true);
  assert.equal(isPermadeathPhase('nightlord'), true);

  const ring = computeRingState('day1', 0, 6400, 6400);
  const spawn = findSafeRespawnNearDeath(6400, 6400, ring, [{ x: 6400, y: 6140, radius: 40 }], 12800);
  const dist = Math.hypot(spawn.x - 6400, spawn.y - 6400);
  assert.ok(dist >= 160 && dist <= 520, `Expected nearby respawn, got dist=${dist}`);
  assert.equal(isPointInsideSafeRing(spawn.x, spawn.y, ring), true);
  assert.equal(checkCircleOverlap(spawn.x, spawn.y, 24, 6400, 6140, 40), false);

  // If dying outside the ring, respawn pulls safely inside the ring
  const outsideSpawn = findSafeRespawnNearDeath(12500, 12500, ring, [], 12800);
  assert.equal(isPointInsideSafeRing(outsideSpawn.x, outsideSpawn.y, ring), true);
});

test('equipped relics cap at 3 unique modifiers and Roundtable Hold provides all stations and sparring dummies', () => {
  const base = createInitialPlayerStats('wylder');
  const applied = applyEquippedRelics(base, [
    'erdtree_blessing',
    'erdtree_blessing',
    'carian_phalanx',
    'storm_tempest',
    'golden_vow',
  ]);
  assert.deepEqual(applied.equippedIds, ['erdtree_blessing', 'carian_phalanx', 'storm_tempest']);
  assert.equal(applied.boons.length, 3);
  assert.equal(applied.stats.maxHp, base.maxHp + 35);
  assert.equal(applied.stats.carianPhalanx, true);
  assert.equal(applied.stats.lightningAura, true);
  assert.equal(applied.stats.goldenVow, false);

  const hold = generateRoundtableHold();
  const kinds = new Set(hold.stations.map((s) => s.kind));
  assert.ok(kinds.has('expedition_table'));
  assert.ok(kinds.has('class_select'));
  assert.ok(kinds.has('relic_altar'));
  assert.ok(kinds.has('sparring_arsenal'));
  assert.ok(hold.dummies.length >= 2);
  assert.ok(hold.dummies.every((d) => d.kind === 'training_dummy'));
});




