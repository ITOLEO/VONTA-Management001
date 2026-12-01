import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HERO_NAVBAR_HEIGHT_PX,
  computeHeroVideoMorph,
  pickHeroPhraseIndex,
} from './heroVideoMorph';

test('computeHeroVideoMorph starts full-bleed behind transparent navbar at scroll 0', () => {
  const state = computeHeroVideoMorph(0, 1440);
  assert.equal(state.navbarSolid, false);
  assert.equal(state.insetTopPx, 0);
  assert.equal(state.insetXPx, 0);
  assert.equal(state.insetBottomPx, 0);
  assert.equal(state.borderRadiusPx, 0);
  assert.equal(state.topScrimOpacity, 1);
  assert.equal(state.videoScale, 1);
  assert.equal(state.videoTranslateYPct, 0);
});

test('computeHeroVideoMorph never exposes a top gap while navbar is transparent', () => {
  for (let step = 0; step <= 25; step += 1) {
    const p = step / 100;
    const state = computeHeroVideoMorph(p, 1440);
    if (!state.navbarSolid) {
      assert.equal(state.insetTopPx, 0, `expected 0 top inset while transparent at progress=${p}`);
    }
  }
});

test('computeHeroVideoMorph switches navbar to solid and drops top edge under navbar by mid-scroll', () => {
  const state = computeHeroVideoMorph(0.36, 1440);
  assert.equal(state.navbarSolid, true);
  assert.equal(state.insetTopPx, HERO_NAVBAR_HEIGHT_PX, 'top inset should sit flush under 56px navbar');
  assert.equal(state.insetXPx, 0, 'sides should still be full-bleed at flush stage');
  assert.equal(state.borderRadiusPx, 0, 'corners should still be sharp at flush stage');
  assert.equal(state.topScrimOpacity, 0, 'top scrim fades out once navbar is solid');
});

test('computeHeroVideoMorph forms rounded block then compacts height with extra parallax while keeping wide width', () => {
  const wideBlock = computeHeroVideoMorph(0.66, 1440);
  const midCompact = computeHeroVideoMorph(0.8, 1440);
  const finalBlock = computeHeroVideoMorph(1, 1440);

  assert.equal(wideBlock.navbarSolid, true);
  assert.equal(wideBlock.insetXPx, 36, 'initial rounded block horizontal inset is 36px');
  assert.equal(midCompact.insetXPx, 36, 'horizontal width stays wide during height compaction');
  assert.equal(finalBlock.insetXPx, 36, 'final block keeps wide 36px horizontal inset');

  assert.ok(
    midCompact.insetBottomPx > wideBlock.insetBottomPx &&
      midCompact.insetBottomPx < finalBlock.insetBottomPx,
    'bottom inset smoothly increases to compact height',
  );
  assert.ok(
    midCompact.insetTopPx > wideBlock.insetTopPx && midCompact.insetTopPx < finalBlock.insetTopPx,
    'top inset increases slightly during height compaction',
  );
  assert.ok(midCompact.videoScale > wideBlock.videoScale && midCompact.videoScale < finalBlock.videoScale);
  assert.ok(
    midCompact.videoTranslateYPct < wideBlock.videoTranslateYPct &&
      midCompact.videoTranslateYPct > finalBlock.videoTranslateYPct,
  );

  assert.equal(finalBlock.insetBottomPx, 150);
  assert.equal(finalBlock.insetTopPx, HERO_NAVBAR_HEIGHT_PX + 32);
  assert.equal(finalBlock.borderRadiusPx, 32);
  assert.match(finalBlock.clipPath, /^inset\(88px 36px 150px 36px round 32px\)$/);
});

test('computeHeroVideoMorph honors reducedMotion by disabling scale/clip morph', () => {
  const state = computeHeroVideoMorph(0.75, 1440, true);
  assert.equal(state.navbarSolid, true);
  assert.equal(state.borderRadiusPx, 0);
  assert.equal(state.videoScale, 1);
  assert.equal(state.videoTranslateYPct, 0);
});

test('pickHeroPhraseIndex distributes across full 47.6s video duration without cutting early', () => {
  assert.equal(pickHeroPhraseIndex(0, 47.6), 0);
  assert.equal(pickHeroPhraseIndex(10, 47.6), 0);
  assert.equal(pickHeroPhraseIndex(20, 47.6), 1);
  assert.equal(pickHeroPhraseIndex(42, 47.6), 2);
  assert.equal(pickHeroPhraseIndex(47.5, 47.6), 2);
});
