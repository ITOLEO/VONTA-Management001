import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHeroVideoUnlockScrollY,
  stepNavbarScrollOffset,
} from './navScrollVisibility';

test('computeHeroVideoUnlockScrollY keeps navbar locked until visual bottom of rounded hero video reaches navbar', () => {
  const viewportWidth = 1440;
  const viewportHeight = 900;
  const stageHeight = 2025; // 225vh
  const navHeightPx = 56;

  // At top of page: morph insetBottom = 0 -> video bottom docY = 2025 -> unlock = 1969
  assert.equal(
    computeHeroVideoUnlockScrollY({
      scrollY: 0,
      stageTop: 0,
      stageHeight,
      viewportWidth,
      viewportHeight,
      navHeightPx,
    }),
    1969,
  );

  // At end of sticky morph (scrollY = 1125): insetBottom = 150 -> video bottom docY = 1875 -> unlock = 1819
  assert.equal(
    computeHeroVideoUnlockScrollY({
      scrollY: 1125,
      stageTop: -1125,
      stageHeight,
      viewportWidth,
      viewportHeight,
      navHeightPx,
    }),
    1819,
  );

  // As video scrolls off top (scrollY = 1819): unlock remains 1819, video exits completely at 1875
  assert.equal(
    computeHeroVideoUnlockScrollY({
      scrollY: 1819,
      stageTop: -1819,
      stageHeight,
      viewportWidth,
      viewportHeight,
      navHeightPx,
    }),
    1819,
  );
});

test('computeHeroVideoUnlockScrollY supports reduced-motion 100dvh hero stage', () => {
  const unlock = computeHeroVideoUnlockScrollY({
    scrollY: 0,
    stageTop: 0,
    stageHeight: 900,
    viewportWidth: 1440,
    viewportHeight: 900,
    navHeightPx: 56,
    reducedMotion: true,
  });
  assert.equal(unlock, 844);
});

test('navbar stays open throughout the entire hero video and closes 1:1 across its bottom exit', () => {
  const navHeightPx = 56;
  const unlockScrollY = 1819; // video bottom exits viewport at 1875

  // Scrolling inside hero morph (e.g. 0 -> 1500) keeps navbar at 0px
  let state = stepNavbarScrollOffset({
    scrollY: 1500,
    prevScrollY: 0,
    prevOffsetPx: 0,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, 0);
  assert.equal(state.fullyHidden, false);

  // Just before video bottom reaches navbar (1819): still 0px
  state = stepNavbarScrollOffset({
    scrollY: 1819,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, 0);
  assert.equal(state.fullyHidden, false);

  // Scroll 20px down into bottom exit (1839): navbar moves exactly -20px (1:1)
  state = stepNavbarScrollOffset({
    scrollY: 1839,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -20);
  assert.equal(state.fullyHidden, false);

  // Scroll remaining 36px to pass bottom edge of hero video (1875): navbar hits -56px (fully closed)
  state = stepNavbarScrollOffset({
    scrollY: 1875,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -56);
  assert.equal(state.fullyHidden, true);
});

test('navbar opens and closes strictly 1:1 with scroll up and down anywhere below the hero video', () => {
  const navHeightPx = 56;
  const unlockScrollY = 1819;

  // Closed down at scrollY = 3400
  let state: { offsetPx: number; prevScrollY: number; fullyHidden: boolean } = {
    offsetPx: -56,
    prevScrollY: 3400,
    fullyHidden: true,
  };

  // Scroll up 14px -> navbar opens exactly 14px (-42px)
  state = stepNavbarScrollOffset({
    scrollY: 3386,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -42);
  assert.equal(state.fullyHidden, false);

  // Scroll up another 42px -> navbar reaches 0px (fully open)
  state = stepNavbarScrollOffset({
    scrollY: 3344,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, 0);
  assert.equal(state.fullyHidden, false);

  // Scroll up more (to 3200) -> stays clamped at 0px
  state = stepNavbarScrollOffset({
    scrollY: 3200,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, 0);

  // Now scroll down 19px (to 3219) -> navbar closes exactly 19px (-19px)
  state = stepNavbarScrollOffset({
    scrollY: 3219,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -19);
  assert.equal(state.fullyHidden, false);

  // Scroll down another 37px (to 3256) -> navbar hits -56px (fully closed)
  state = stepNavbarScrollOffset({
    scrollY: 3256,
    prevScrollY: state.prevScrollY,
    prevOffsetPx: state.offsetPx,
    navHeightPx,
    unlockScrollY,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -56);
  assert.equal(state.fullyHidden, true);
});

test('crossing unlock boundary in one step only counts distance past unlockScrollY', () => {
  const state = stepNavbarScrollOffset({
    scrollY: 1834, // 15px past unlockScrollY=1819, even though prevScrollY was 1800
    prevScrollY: 1800,
    prevOffsetPx: 0,
    navHeightPx: 56,
    unlockScrollY: 1819,
    menuOpen: false,
  });
  assert.equal(state.offsetPx, -15);
  assert.equal(state.fullyHidden, false);
});

test('menuOpen or forceShow snaps navbar immediately open to 0px', () => {
  const state = stepNavbarScrollOffset({
    scrollY: 2800,
    prevScrollY: 2780,
    prevOffsetPx: -56,
    navHeightPx: 56,
    unlockScrollY: 1819,
    menuOpen: true,
  });
  assert.equal(state.offsetPx, 0);
  assert.equal(state.fullyHidden, false);
});
