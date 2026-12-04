import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBridgeGeometryState,
  computeBridgePinY,
  computeVontaCollapseProgress,
  MANAGEMENT_WORD,
} from './vontaAiBridgeMath';

test('computeBridgePinY keeps pinned logo comfortably below fixed navbar across viewports', () => {
  assert.equal(computeBridgePinY(900), 216);
  assert.equal(computeBridgePinY(640), 154);
  assert.equal(computeBridgePinY(480), 120);
});

test('logo stays in home blue box and renders 100% white before reaching pin threshold', () => {
  const state = computeBridgeGeometryState({
    bridgeTopPx: 400,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: 420,
    panelBottomPx: 780,
    targetLogoHeightPx: 44,
    slideFactor: 0,
  });

  assert.equal(state.phase, 'home');
  assert.equal(state.logoCenterYInBridge, 140);
  assert.equal(state.logoCenterXInBridge, 720);
  assert.equal(state.logoScale, 0.65);
  assert.equal(state.copyExitOpacity, 1);
  assert.equal(state.arrivedAtAiArea, false);
  assert.equal(state.blueFraction, 0);
  assert.equal(state.whiteClipPath, 'inset(0.00% -250% 0.00% -250%)');
});

test('logo stays pinned in viewport while blue panel scrolls up and wipes color from white to blue', () => {
  const state = computeBridgeGeometryState({
    bridgeTopPx: -150,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: -80,
    panelBottomPx: 200,
    targetLogoHeightPx: 44,
    slideFactor: 0,
  });

  assert.equal(state.phase, 'pinned');
  assert.equal(state.logoCenterYInBridge, 350);
  assert.equal(state.logoCenterXInBridge, 720);
  assert.ok(state.logoScale > 0.9 && state.logoScale < 1.2);
  assert.ok(state.blueFraction > 0.4 && state.blueFraction < 0.6);
  assert.equal(state.arrivedAtAiArea, false);
});

test('logo turns 100% navy blue once blue panel clears above it, while staying centered before reaching Vonta AI', () => {
  const state = computeBridgeGeometryState({
    bridgeTopPx: -300,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: -260,
    panelBottomPx: 90,
    targetLogoHeightPx: 44,
    slideFactor: 0,
  });

  assert.equal(state.phase, 'pinned');
  assert.equal(state.logoCenterYInBridge, 500);
  assert.equal(state.logoCenterXInBridge, 720);
  assert.equal(state.blueFraction, 1);
  assert.equal(state.whiteClipPath, 'inset(0% -250% 100% -250%)');
  assert.equal(state.arrivedAtAiArea, false);
});

test('logo docks at Vonta AI heading and slides left toward target slot when arrived', () => {
  const midSlide = computeBridgeGeometryState({
    bridgeTopPx: -430,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: -400,
    panelBottomPx: 40,
    targetLogoHeightPx: 44,
    slideFactor: 0.5,
  });

  assert.equal(midSlide.arrivedAtAiArea, true);
  assert.equal(midSlide.logoCenterXInBridge, 450);
  assert.equal(midSlide.logoScale, 1);

  const endSlide = computeBridgeGeometryState({
    bridgeTopPx: -430,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: -400,
    panelBottomPx: 40,
    targetLogoHeightPx: 44,
    slideFactor: 1,
  });

  assert.equal(endSlide.phase, 'docked');
  assert.equal(endSlide.logoCenterXInBridge, 180);
  assert.equal(endSlide.logoCenterYInBridge, 620);
  assert.equal(endSlide.logoScale, 1);
  assert.equal(endSlide.blueFraction, 1);
});

test('reducedMotion jumps directly to docked left-aligned state', () => {
  const state = computeBridgeGeometryState({
    bridgeTopPx: 0,
    pinYPx: 200,
    homeCenterYInBridge: 140,
    targetCenterYInBridge: 620,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 180,
    bandLogoScale: 0.65,
    panelTopPx: 100,
    panelBottomPx: 400,
    targetLogoHeightPx: 44,
    slideFactor: 0,
    reducedMotion: true,
  });

  assert.equal(state.phase, 'docked');
  assert.equal(state.logoCenterXInBridge, 180);
  assert.equal(state.logoCenterYInBridge, 620);
  assert.equal(state.arrivedAtAiArea, true);
  assert.equal(state.managementOpacity, 0);
});

test('stickyProgress moderately grows & widens VONTA, shifts left, types MANAGEMENT, then collapses with ONLY VONTA dropping & shrinking to Vonta AI', () => {
  const common = {
    bridgeTopPx: -400,
    pinYPx: 330,
    homeCenterYInBridge: 700,
    bandCenterYInBridge: 760,
    targetCenterYInBridge: 920,
    homeCenterXInBridge: 720,
    targetCenterXInBridge: 240,
    leftShiftPx: 210,
    bandLogoScale: 0.65,
    peakLogoScale: 1.05,
    maxLetterSpreadPx: 15,
    panelTopPx: 120,
    panelBottomPx: 540,
    targetLogoHeightPx: 44,
    slideFactor: 0,
  };

  // Beat 1: Moderate scale + spread centered inside stationary blue block
  const atGrowPeak = computeBridgeGeometryState({ ...common, stickyProgress: 0.24 });
  assert.equal(atGrowPeak.logoScale, 1.05);
  assert.equal(atGrowPeak.letterSpreadPx, 15);
  assert.equal(atGrowPeak.logoCenterXInBridge, 720);
  assert.equal(atGrowPeak.managementTypedChars, 0);
  assert.equal(atGrowPeak.managementOpacity, 0);
  assert.equal(computeVontaCollapseProgress(0.24), 0);

  // Beat 2: Shifted smoothly left to create space for MANAGEMENT
  const atShiftDone = computeBridgeGeometryState({ ...common, stickyProgress: 0.4 });
  assert.equal(atShiftDone.logoCenterXInBridge, 510);
  assert.equal(atShiftDone.logoScale, 1.05);
  assert.equal(atShiftDone.letterSpreadPx, 15);
  assert.equal(atShiftDone.managementTypedChars, 0);

  // Beat 3: MANAGEMENT types progressively letter-by-letter to the right of VONTA
  const midType = computeBridgeGeometryState({ ...common, stickyProgress: 0.52 });
  assert.equal(midType.logoCenterXInBridge, 510);
  assert.equal(midType.managementOpacity, 1);
  assert.equal(midType.managementTypedChars, 5);

  const fullTyped = computeBridgeGeometryState({ ...common, stickyProgress: 0.66 });
  assert.equal(fullTyped.managementTypedChars, MANAGEMENT_WORD.length);
  assert.equal(fullTyped.managementOpacity, 1);

  // Beat 4: MANAGEMENT fades out cleanly while ONLY VONTA shrinks & reunites with collapsing block
  const midCollapse = computeBridgeGeometryState({ ...common, stickyProgress: 0.84 });
  assert.ok(midCollapse.managementOpacity < 0.05);
  assert.ok(midCollapse.logoScale > 1.0 && midCollapse.logoScale < 1.05);
  assert.ok(midCollapse.letterSpreadPx > 0 && midCollapse.letterSpreadPx < 15);
  assert.ok(computeVontaCollapseProgress(0.84) > 0.45 && computeVontaCollapseProgress(0.84) < 0.55);

  // Beat 5: Immediately on block close (0.96), ONLY VONTA drops & glides into VONTA AI slot
  const justClosed = computeBridgeGeometryState({ ...common, stickyProgress: 0.96, slideFactor: 0.5 });
  assert.equal(justClosed.arrivedAtAiArea, true);
  assert.equal(justClosed.letterSpreadPx, 0);
  assert.equal(justClosed.logoScale, 1);
  assert.equal(justClosed.managementOpacity, 0);
  assert.ok(justClosed.logoCenterXInBridge < 510 && justClosed.logoCenterXInBridge > 240);
  assert.ok(justClosed.logoCenterYInBridge > 760 && justClosed.logoCenterYInBridge < 920);
});
