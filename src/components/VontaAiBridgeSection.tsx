import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  computeBridgeGeometryState,
  computeVontaCollapseProgress,
  MANAGEMENT_WORD,
  VONTA_BRIDGE_TIMING,
} from '../utils/vontaAiBridgeMath';
import {
  computeClampedWheelScrollTarget,
  computeVontaAiHoldScrollY,
  resolveVontaAiScrollHoldPhase,
  type VontaAiScrollHoldPhase,
} from '../utils/vontaAiScrollHold';
import {
  computeVontaBandProgress,
  computeVontaBandState,
} from '../utils/vontaRevealBandMath';
import PixelRevealOverlay, { type PixelRevealPhase } from './PixelRevealOverlay';
import VontaAiChatPanel from './VontaAiChatPanel';
import { VONTA_LETTER_SLICES, VontaSplitWordmark } from './VontaWordmark';

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SLIDE_DURATION_MS = 440;
const SLIDE_REVERSE_DURATION_MS = 260;
const AI_WORD_RISE_DURATION_S = 0.38;
const AGENT_WORD = 'Agent';
const AGENT_TYPE_START_DELAY_MS = 260;
const AGENT_CHAR_INTERVAL_MS = 72;
const PIXEL_REVEAL_DURATION_MS = 820;
const REVEAL_SETTLE_HOLD_MS = 260;
const HOLD_FAILSAFE_MS = 3000;

function easeOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(1 - t, 3);
}

export default function VontaAiBridgeSection() {
  const prefersReducedMotion = Boolean(useReducedMotion());

  const bridgeRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const bandSectionRef = useRef<HTMLElement | null>(null);
  const bluePanelRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);
  const managementWrapRef = useRef<HTMLDivElement | null>(null);
  const managementTextRef = useRef<HTMLSpanElement | null>(null);
  const managementCursorRef = useRef<HTMLSpanElement | null>(null);
  const managementMeasureRef = useRef<HTMLSpanElement | null>(null);
  const aiHeadRef = useRef<HTMLDivElement | null>(null);
  const targetSlotRef = useRef<HTMLSpanElement | null>(null);
  const floatingLogoRef = useRef<HTMLDivElement | null>(null);
  const whiteClipRef = useRef<HTMLDivElement | null>(null);
  const navyLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const whiteLetterRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const arrivedRef = useRef<boolean>(prefersReducedMotion);
  const slideFactorRef = useRef<number>(prefersReducedMotion ? 1 : 0);
  const slideTweenRafRef = useRef<number>(0);

  const revealCompletedRef = useRef<boolean>(prefersReducedMotion);
  const holdPhaseRef = useRef<VontaAiScrollHoldPhase>(
    prefersReducedMotion ? 'released' : 'idle'
  );
  const bypassedFromBelowRef = useRef<boolean>(false);
  const holdScrollYRef = useRef<number>(0);
  const clampingScrollRef = useRef<boolean>(false);
  const settleTimerRef = useRef<number>(0);
  const safetyTimerRef = useRef<number>(0);
  const applyGeometryRef = useRef<(() => void) | null>(null);

  const [aiVisible, setAiVisible] = useState<boolean>(prefersReducedMotion);
  const [typedAgentChars, setTypedAgentChars] = useState<number>(
    prefersReducedMotion ? AGENT_WORD.length : 0
  );
  const [dashboardRevealActive, setDashboardRevealActive] =
    useState<boolean>(prefersReducedMotion);
  const aiVisibleRef = useRef<boolean>(prefersReducedMotion);
  aiVisibleRef.current = aiVisible;

  const handleRevealPhaseChange = useCallback(
    (phase: PixelRevealPhase) => {
      if (prefersReducedMotion) {
        revealCompletedRef.current = true;
        return;
      }

      if (settleTimerRef.current) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = 0;
      }

      if (phase === 'hidden') {
        revealCompletedRef.current = false;
        if (safetyTimerRef.current) {
          window.clearTimeout(safetyTimerRef.current);
          safetyTimerRef.current = 0;
        }
        applyGeometryRef.current?.();
        return;
      }

      if (phase === 'revealed') {
        settleTimerRef.current = window.setTimeout(() => {
          settleTimerRef.current = 0;
          if (safetyTimerRef.current) {
            window.clearTimeout(safetyTimerRef.current);
            safetyTimerRef.current = 0;
          }
          revealCompletedRef.current = true;
          applyGeometryRef.current?.();
        }, REVEAL_SETTLE_HOLD_MS);
      }
    },
    [prefersReducedMotion]
  );

  // Type "Agent" sequentially right after "AI" rises, then trigger right-to-left pixel reveal
  useEffect(() => {
    if (prefersReducedMotion) {
      setTypedAgentChars(AGENT_WORD.length);
      setDashboardRevealActive(true);
      return;
    }
    if (!aiVisible) {
      setTypedAgentChars(0);
      setDashboardRevealActive(false);
      return;
    }

    const timers: number[] = [];
    for (let i = 1; i <= AGENT_WORD.length; i++) {
      const t = window.setTimeout(() => {
        if (!aiVisibleRef.current) return;
        setTypedAgentChars(i);
      }, AGENT_TYPE_START_DELAY_MS + (i - 1) * AGENT_CHAR_INTERVAL_MS);
      timers.push(t);
    }

    const revealDelay =
      AGENT_TYPE_START_DELAY_MS + AGENT_WORD.length * AGENT_CHAR_INTERVAL_MS + 90;
    const revealTimer = window.setTimeout(() => {
      if (aiVisibleRef.current) {
        setDashboardRevealActive(true);
      }
    }, revealDelay);
    timers.push(revealTimer);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [aiVisible, prefersReducedMotion]);

  useEffect(() => {
    const bridge = bridgeRef.current;
    const track = trackRef.current;
    const bandSection = bandSectionRef.current;
    const panel = bluePanelRef.current;
    const copy = copyRef.current;
    const mgmtWrap = managementWrapRef.current;
    const mgmtText = managementTextRef.current;
    const mgmtCursor = managementCursorRef.current;
    const mgmtMeasure = managementMeasureRef.current;
    const aiHead = aiHeadRef.current;
    const targetSlot = targetSlotRef.current;
    const floatingLogo = floatingLogoRef.current;
    const whiteClip = whiteClipRef.current;

    if (
      !bridge ||
      !track ||
      !bandSection ||
      !panel ||
      !aiHead ||
      !targetSlot ||
      !floatingLogo ||
      !whiteClip
    ) {
      return;
    }

    if (prefersReducedMotion) {
      arrivedRef.current = true;
      slideFactorRef.current = 1;
      revealCompletedRef.current = true;
      holdPhaseRef.current = 'released';
      setAiVisible(true);
      setTypedAgentChars(AGENT_WORD.length);
      setDashboardRevealActive(true);
    } else {
      const initialWidth = bandSection.getBoundingClientRect().width || window.innerWidth || 1440;
      const initialHoldY = computeVontaAiHoldScrollY({
        scrollY: window.scrollY,
        headTopPx: aiHead.getBoundingClientRect().top,
        viewportHeightPx: window.innerHeight || 900,
        isCompact: initialWidth <= 640,
      });
      holdScrollYRef.current = initialHoldY;
      if (window.scrollY > initialHoldY + 350) {
        bypassedFromBelowRef.current = true;
        holdPhaseRef.current = 'released';
      }
    }

    let rafPending = 0;

    const applyGeometry = () => {
      rafPending = 0;

      let bridgeRect = bridge.getBoundingClientRect();
      let trackRect = track.getBoundingClientRect();
      let bandRect = bandSection.getBoundingClientRect();
      let slotRect = targetSlot.getBoundingClientRect();
      let headRect = aiHead.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 900;

      const bandWidth = bandRect.width || bandSection.clientWidth || 1440;
      const bandHeight = bandRect.height || bandSection.clientHeight || 420;
      const isCompact = bandWidth <= 640;
      const stickyTopPx = Math.round(
        Math.max(isCompact ? 76 : 88, Math.min(132, viewportHeight * 0.13))
      );
      bandSection.style.top = prefersReducedMotion ? '0px' : `${stickyTopPx}px`;

      holdScrollYRef.current = computeVontaAiHoldScrollY({
        scrollY: window.scrollY,
        headTopPx: headRect.top,
        viewportHeightPx: viewportHeight,
        isCompact,
      });

      const startBoxSizePx = isCompact ? 128 : 156;
      const baseWordmarkWidth = isCompact ? 84 : 112;
      const logoEndTranslateYPx = isCompact ? -58 : -64;
      const copyBaseOffsetPx = isCompact ? 32 : 36;
      const endInsetXPx = isCompact ? 16 : 36;
      const endInsetYPx = isCompact ? 10 : 14;
      const endRadiusPx = isCompact ? 20 : 26;

      // Track entry expansion from center square -> wide rounded blue block
      const bandProgress = computeVontaBandProgress(trackRect.top, viewportHeight, {
        startTopRatio: 0.68,
        endTopRatio: 0.24,
      });

      // Sticky travel while the blue block stays completely stationary on screen
      const maxStickyTravel = Math.max(1, trackRect.height - bandHeight);
      const traveled = Math.max(0, Math.min(maxStickyTravel, stickyTopPx - trackRect.top));
      let stickyProgress = prefersReducedMotion
        ? 0
        : Math.max(0, Math.min(1, traveled / maxStickyTravel));

      // Evaluate scroll hold before positioning traveling wordmark so overshoot clamps cleanly
      const arrivedNow =
        prefersReducedMotion || stickyProgress >= VONTA_BRIDGE_TIMING.COLLAPSE_END;
      const nextHold = resolveVontaAiScrollHoldPhase({
        currentPhase: holdPhaseRef.current,
        arrivedAtAiArea: arrivedNow,
        stickyProgress,
        revealCompleted: revealCompletedRef.current,
        reducedMotion: prefersReducedMotion,
        bypassedFromBelow: bypassedFromBelowRef.current,
      });

      const prevHoldPhase = holdPhaseRef.current;
      holdPhaseRef.current = nextHold.phase;
      bypassedFromBelowRef.current = nextHold.bypassedFromBelow;

      if (!prefersReducedMotion && nextHold.phase === 'holding') {
        if (prevHoldPhase !== 'holding') {
          if (safetyTimerRef.current) {
            window.clearTimeout(safetyTimerRef.current);
          }
          safetyTimerRef.current = window.setTimeout(() => {
            safetyTimerRef.current = 0;
            revealCompletedRef.current = true;
            applyGeometryRef.current?.();
          }, HOLD_FAILSAFE_MS);
        }

        if (!clampingScrollRef.current && window.scrollY > holdScrollYRef.current + 1) {
          clampingScrollRef.current = true;
          window.scrollTo({ top: holdScrollYRef.current, behavior: 'instant' });
          clampingScrollRef.current = false;

          bridgeRect = bridge.getBoundingClientRect();
          trackRect = track.getBoundingClientRect();
          bandRect = bandSection.getBoundingClientRect();
          slotRect = targetSlot.getBoundingClientRect();
          headRect = aiHead.getBoundingClientRect();

          const clampedTraveled = Math.max(
            0,
            Math.min(maxStickyTravel, stickyTopPx - trackRect.top)
          );
          stickyProgress = Math.max(0, Math.min(1, clampedTraveled / maxStickyTravel));
        }
      } else if (nextHold.phase === 'idle') {
        revealCompletedRef.current = false;
        if (safetyTimerRef.current) {
          window.clearTimeout(safetyTimerRef.current);
          safetyTimerRef.current = 0;
        }
        if (settleTimerRef.current) {
          window.clearTimeout(settleTimerRef.current);
          settleTimerRef.current = 0;
        }
      }

      // Collapse the blue background's height cleanly after MANAGEMENT finishes typing
      const collapseProgress = computeVontaCollapseProgress(stickyProgress);

      const bandState = computeVontaBandState(bandProgress, bandWidth, bandHeight, {
        startBoxSizePx,
        startRadiusPx: 30,
        endRadiusPx,
        endInsetXPx,
        endInsetYPx,
        logoStartScale: 1,
        logoEndScale: 1.12,
        logoEndTranslateYPx,
        collapseProgress,
        reducedMotion: prefersReducedMotion,
      });

      panel.style.clipPath = bandState.clipPath;
      panel.style.setProperty('-webkit-clip-path', bandState.clipPath);
      panel.style.opacity = String(bandState.panelOpacity);
      bandSection.dataset.expandProgress = bandState.progress.toFixed(3);
      bandSection.dataset.collapseProgress = bandState.collapseProgress.toFixed(3);
      bandSection.dataset.boxWidth = String(Math.round(bandState.boxWidthPx));
      bandSection.dataset.boxHeight = String(Math.round(bandState.boxHeightPx));
      bandSection.dataset.endRadius = String(Math.round(bandState.radiusPx));
      bandSection.dataset.copyOpacity = bandState.copyOpacity.toFixed(3);

      // Sync traveling wordmark natural dimensions cleanly with target <h2> slot
      const targetWidth = Math.max(96, slotRect.width || 180);
      const targetHeight = Math.max(22, slotRect.height || 42);
      floatingLogo.style.width = `${targetWidth.toFixed(2)}px`;
      floatingLogo.style.height = `${targetHeight.toFixed(2)}px`;

      const bandLogoScaleRatio = (baseWordmarkWidth * bandState.logoScale) / targetWidth;
      const bandTopInBridge = bandRect.top - bridgeRect.top;
      const bandCenterYInBridge = bandTopInBridge + bandHeight / 2;
      const homeCenterYInBridge = bandCenterYInBridge + bandState.logoTranslateYPx;
      const homeCenterXInBridge = bandWidth / 2;

      const targetCenterYInBridge = slotRect.top - bridgeRect.top + targetHeight / 2;
      const targetCenterXInBridge = slotRect.left - bridgeRect.left + targetWidth / 2;

      // Optical cap-height & letter-spacing parity between V O N T A (inkY=0.882) and M A N A G E M E N T (cap=0.725)
      const desiredPeakScale = isCompact ? 0.94 : 1.05;
      const desiredMaxSpread = isCompact ? 7 : 15;
      const availableLockupWidth = Math.max(
        260,
        bandWidth - endInsetXPx * 2 - (isCompact ? 28 : 80)
      );

      const computeLockupMetrics = (peakScale: number, spreadPx: number) => {
        const vontaVisHeight = targetHeight * peakScale * 0.882;
        const mgmtFontPx = vontaVisHeight / 0.725;
        const mgmtLetterGapPx = spreadPx * peakScale + vontaVisHeight * 0.12;
        const wordGap = Math.max(
          isCompact ? 16 : 42,
          Math.round(mgmtLetterGapPx * 2.35)
        );
        if (mgmtMeasure) {
          mgmtMeasure.style.fontSize = `${mgmtFontPx.toFixed(2)}px`;
          mgmtMeasure.style.letterSpacing = `${mgmtLetterGapPx.toFixed(2)}px`;
        }
        const vontaWidth = (targetWidth + 4 * spreadPx) * peakScale;
        const mgmtWidth = mgmtMeasure?.offsetWidth || (isCompact ? 175 : 530);
        return {
          peakScale,
          spreadPx,
          mgmtFontPx,
          mgmtLetterGapPx,
          wordGap,
          vontaWidth,
          mgmtWidth,
          totalWidth: vontaWidth + wordGap + mgmtWidth,
        };
      };

      let metrics = computeLockupMetrics(desiredPeakScale, desiredMaxSpread);
      if (metrics.totalWidth > availableLockupWidth) {
        const fitRatio = Math.max(0.54, availableLockupWidth / metrics.totalWidth);
        metrics = computeLockupMetrics(
          desiredPeakScale * fitRatio,
          desiredMaxSpread * fitRatio
        );
      }

      const peakLogoScale = metrics.peakScale;
      const maxLetterSpreadPx = metrics.spreadPx;
      const lockupLeftX = Math.max(
        endInsetXPx + (isCompact ? 14 : 40),
        (bandWidth - metrics.totalWidth) / 2
      );
      const shiftedVontaCenterX = lockupLeftX + metrics.vontaWidth / 2;
      const leftShiftPx = Math.max(
        isCompact ? 42 : 160,
        homeCenterXInBridge - shiftedVontaCenterX
      );
      const mgmtLeftPx =
        homeCenterXInBridge - leftShiftPx + metrics.vontaWidth / 2 + metrics.wordGap;

      const pinYPx = stickyTopPx + bandHeight / 2;
      const panelTopPx = bandRect.top + bandState.insetYPx;
      const panelBottomPx = bandRect.bottom - bandState.bottomInsetPx;

      const bridgeState = computeBridgeGeometryState({
        bridgeTopPx: bridgeRect.top,
        pinYPx,
        homeCenterYInBridge,
        bandCenterYInBridge,
        targetCenterYInBridge,
        homeCenterXInBridge,
        targetCenterXInBridge,
        leftShiftPx,
        bandLogoScale: bandLogoScaleRatio,
        peakLogoScale,
        maxLetterSpreadPx,
        stickyProgress,
        panelTopPx,
        panelBottomPx,
        targetLogoHeightPx: targetHeight,
        slideFactor: slideFactorRef.current,
        reducedMotion: prefersReducedMotion,
      });

      if (mgmtWrap && mgmtText) {
        mgmtWrap.style.left = `${mgmtLeftPx.toFixed(2)}px`;
        mgmtWrap.style.opacity = bridgeState.managementOpacity.toFixed(3);
        mgmtText.style.fontSize = `${metrics.mgmtFontPx.toFixed(2)}px`;
        mgmtText.style.letterSpacing = `${metrics.mgmtLetterGapPx.toFixed(2)}px`;
        const visibleMgmt = MANAGEMENT_WORD.slice(0, bridgeState.managementTypedChars);
        if (mgmtText.textContent !== visibleMgmt) {
          mgmtText.textContent = visibleMgmt;
        }
        if (mgmtCursor) {
          mgmtCursor.style.height = `${(metrics.mgmtFontPx * 0.72).toFixed(2)}px`;
          const typingActive =
            bridgeState.managementTypedChars > 0 &&
            bridgeState.managementTypedChars < MANAGEMENT_WORD.length &&
            bridgeState.managementOpacity > 0.2;
          mgmtCursor.style.opacity = typingActive ? '1' : '0';
        }
      }

      // Trigger or reset the 2-beat choreography:
      // 1) Slide left to top-left above Image 5 macOS dots
      // 2) Rise "AI" up from below once slide finishes
      if (!prefersReducedMotion && bridgeState.arrivedAtAiArea !== arrivedRef.current) {
        arrivedRef.current = bridgeState.arrivedAtAiArea;

        if (slideTweenRafRef.current) {
          window.cancelAnimationFrame(slideTweenRafRef.current);
          slideTweenRafRef.current = 0;
        }

        if (bridgeState.arrivedAtAiArea) {
          const from = slideFactorRef.current;
          const startTs = performance.now();

          const stepSlide = (now: number) => {
            const rawT = Math.min(1, (now - startTs) / SLIDE_DURATION_MS);
            const eased = easeOutExpo(rawT);
            slideFactorRef.current = from + (1 - from) * eased;
            applyGeometry();

            if (rawT < 1 && arrivedRef.current) {
              slideTweenRafRef.current = window.requestAnimationFrame(stepSlide);
            } else {
              slideTweenRafRef.current = 0;
              if (arrivedRef.current) {
                slideFactorRef.current = 1;
                applyGeometry();
                setAiVisible(true);
              }
            }
          };

          slideTweenRafRef.current = window.requestAnimationFrame(stepSlide);
        } else {
          setAiVisible(false);
          setTypedAgentChars(0);
          setDashboardRevealActive(false);
          const from = slideFactorRef.current;
          const startTs = performance.now();

          const stepReturn = (now: number) => {
            const rawT = Math.min(1, (now - startTs) / SLIDE_REVERSE_DURATION_MS);
            const eased = easeOutExpo(rawT);
            slideFactorRef.current = from * (1 - eased);
            applyGeometry();

            if (rawT < 1 && !arrivedRef.current) {
              slideTweenRafRef.current = window.requestAnimationFrame(stepReturn);
            } else {
              slideTweenRafRef.current = 0;
              if (!arrivedRef.current) {
                slideFactorRef.current = 0;
                applyGeometry();
              }
            }
          };

          slideTweenRafRef.current = window.requestAnimationFrame(stepReturn);
        }
      }

      if (copy) {
        const effectiveCopyOpacity = bandState.copyOpacity * bridgeState.copyExitOpacity;
        copy.style.opacity = effectiveCopyOpacity.toFixed(3);
        copy.style.transform = `translate3d(-50%, calc(-50% + ${(
          copyBaseOffsetPx + bandState.copyTranslateYPx
        ).toFixed(2)}px), 0)`;
      }

      // Use position: fixed while pinned in the stationary blue block or gliding to VONTA AI
      // so compositor scroll never introduces 1-frame vibration ("bergetar")
      if (bridgeState.phase === 'pinned' && !prefersReducedMotion) {
        floatingLogo.style.position = 'fixed';
        const isInStickyBlock =
          stickyProgress > 0 && stickyProgress < VONTA_BRIDGE_TIMING.COLLAPSE_END;
        const xViewport =
          (isInStickyBlock ? bandRect.left : bridgeRect.left) +
          (bridgeState.logoCenterXInBridge - targetWidth / 2);
        const yViewport = isInStickyBlock
          ? stickyTopPx +
            bandHeight / 2 +
            (bridgeState.logoCenterYInBridge - bandCenterYInBridge) -
            targetHeight / 2
          : bridgeRect.top + (bridgeState.logoCenterYInBridge - targetHeight / 2);

        floatingLogo.style.transform = `translate3d(${xViewport.toFixed(
          2
        )}px, ${yViewport.toFixed(2)}px, 0) scale(${bridgeState.logoScale.toFixed(4)})`;
      } else {
        floatingLogo.style.position = 'absolute';
        const xPos = bridgeState.logoCenterXInBridge - targetWidth / 2;
        const yPos = bridgeState.logoCenterYInBridge - targetHeight / 2;
        floatingLogo.style.transform = `translate3d(${xPos.toFixed(2)}px, ${yPos.toFixed(
          2
        )}px, 0) scale(${bridgeState.logoScale.toFixed(4)})`;
      }

      for (let i = 0; i < VONTA_LETTER_SLICES.length; i++) {
        const shiftPx = (VONTA_LETTER_SLICES[i].multiplier * bridgeState.letterSpreadPx).toFixed(2);
        const tf = `translate3d(${shiftPx}px, 0, 0)`;
        const navyEl = navyLetterRefs.current[i];
        const whiteEl = whiteLetterRefs.current[i];
        if (navyEl) navyEl.style.transform = tf;
        if (whiteEl) whiteEl.style.transform = tf;
      }

      whiteClip.style.clipPath = bridgeState.whiteClipPath;
      whiteClip.style.setProperty('-webkit-clip-path', bridgeState.whiteClipPath);

      bridge.dataset.bridgePhase = bridgeState.phase;
      bridge.dataset.logoPosition = floatingLogo.style.position;
      bridge.dataset.travelProgress = bridgeState.travelProgress.toFixed(3);
      bridge.dataset.stickyProgress = stickyProgress.toFixed(3);
      bridge.dataset.logoScale = bridgeState.logoScale.toFixed(3);
      bridge.dataset.letterSpread = bridgeState.letterSpreadPx.toFixed(2);
      bridge.dataset.mgmtChars = String(bridgeState.managementTypedChars);
      bridge.dataset.mgmtOpacity = bridgeState.managementOpacity.toFixed(3);
      bridge.dataset.mgmtFontPx = metrics.mgmtFontPx.toFixed(1);
      bridge.dataset.mgmtLetterGapPx = metrics.mgmtLetterGapPx.toFixed(1);
      bridge.dataset.blueFraction = bridgeState.blueFraction.toFixed(3);
      bridge.dataset.slideFactor = slideFactorRef.current.toFixed(3);
      bridge.dataset.arrived = bridgeState.arrivedAtAiArea ? 'true' : 'false';
      bridge.dataset.scrollHold = holdPhaseRef.current;
      bridge.dataset.holdScrollY = String(Math.round(holdScrollYRef.current));
    };

    applyGeometryRef.current = applyGeometry;

    const handleScroll = () => {
      if (clampingScrollRef.current) return;
      // Apply synchronously on scroll so the pinned wordmark and scroll hold never trail by 1 frame
      applyGeometry();
    };

    const handleWheel = (e: WheelEvent) => {
      if (prefersReducedMotion || holdPhaseRef.current !== 'holding') return;
      const deltaYPx =
        e.deltaMode === 1
          ? e.deltaY * 40
          : e.deltaMode === 2
            ? e.deltaY * (window.innerHeight || 900)
            : e.deltaY;

      const clampedTarget = computeClampedWheelScrollTarget(
        window.scrollY,
        deltaYPx,
        holdScrollYRef.current,
        true
      );
      if (clampedTarget !== null) {
        e.preventDefault();
        if (Math.abs(window.scrollY - clampedTarget) > 0.5) {
          clampingScrollRef.current = true;
          window.scrollTo({ top: clampedTarget, behavior: 'instant' });
          clampingScrollRef.current = false;
          applyGeometry();
        }
      }
    };

    let lastTouchY: number | null = null;
    const handleTouchStart = (e: TouchEvent) => {
      lastTouchY = e.touches[0]?.clientY ?? null;
    };
    const handleTouchMove = (e: TouchEvent) => {
      const currentY = e.touches[0]?.clientY ?? null;
      if (currentY === null || lastTouchY === null) {
        lastTouchY = currentY;
        return;
      }
      const deltaYPx = lastTouchY - currentY;
      lastTouchY = currentY;

      if (prefersReducedMotion || holdPhaseRef.current !== 'holding') return;
      const clampedTarget = computeClampedWheelScrollTarget(
        window.scrollY,
        deltaYPx,
        holdScrollYRef.current,
        true
      );
      if (clampedTarget !== null) {
        e.preventDefault();
        if (Math.abs(window.scrollY - clampedTarget) > 0.5) {
          clampingScrollRef.current = true;
          window.scrollTo({ top: clampedTarget, behavior: 'instant' });
          clampingScrollRef.current = false;
          applyGeometry();
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (prefersReducedMotion || holdPhaseRef.current !== 'holding') return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }

      const isDownScrollKey =
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === 'End' ||
        (e.key === ' ' && !e.shiftKey);

      if (isDownScrollKey && window.scrollY >= holdScrollYRef.current - 1) {
        e.preventDefault();
      }
    };

    const handleHashChange = () => {
      bypassedFromBelowRef.current = true;
      revealCompletedRef.current = true;
      holdPhaseRef.current = 'released';
      if (safetyTimerRef.current) {
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = 0;
      }
      if (settleTimerRef.current) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = 0;
      }
      applyGeometry();
    };

    const scheduleResize = () => {
      if (rafPending === 0) {
        rafPending = window.requestAnimationFrame(applyGeometry);
      }
    };

    applyGeometry();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('resize', scheduleResize, { passive: true });
    const ro = new ResizeObserver(scheduleResize);
    ro.observe(bridge);
    ro.observe(track);
    ro.observe(bandSection);
    ro.observe(targetSlot);

    return () => {
      applyGeometryRef.current = null;
      if (rafPending !== 0) window.cancelAnimationFrame(rafPending);
      if (slideTweenRafRef.current !== 0) {
        window.cancelAnimationFrame(slideTweenRafRef.current);
      }
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current);
      if (safetyTimerRef.current) window.clearTimeout(safetyTimerRef.current);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('resize', scheduleResize);
      ro.disconnect();
    };
  }, [prefersReducedMotion]);

  return (
    <div
      ref={bridgeRef}
      data-testid="vonta-ai-bridge"
      data-bridge-phase="home"
      data-travel-progress="0.000"
      data-blue-fraction="0.000"
      data-slide-factor={prefersReducedMotion ? '1.000' : '0.000'}
      data-arrived={prefersReducedMotion ? 'true' : 'false'}
      data-ai-visible={aiVisible ? 'true' : 'false'}
      data-agent-chars={String(typedAgentChars)}
      data-scroll-hold={prefersReducedMotion ? 'released' : 'idle'}
      className="vt-vonta-ai-bridge relative"
    >
      {/* Unified traveling VONTA wordmark: white inside navy panel, navy blue on white */}
      <div
        ref={floatingLogoRef}
        data-testid="vonta-white-wordmark"
        aria-hidden="true"
        className="vt-vonta-bridge-wordmark"
      >
        <VontaSplitWordmark letterRefs={navyLetterRefs} />
        <div ref={whiteClipRef} className="vt-vonta-bridge-white-layer">
          <VontaSplitWordmark letterRefs={whiteLetterRefs} className="vt-vonta-wordmark-white" />
        </div>
      </div>

      {/* Sticky track keeps blue block completely stationary while VONTA enlarges and panel height collapses */}
      <div
        ref={trackRef}
        data-testid="vonta-brand-band-track"
        className={`vt-vonta-band-track ${prefersReducedMotion ? 'vt-vonta-band-track-reduced' : ''}`}
      >
        {/* Expanding & collapsing navy VONTA band */}
        <section
          ref={bandSectionRef}
          id="field-pin-qc"
          data-testid="vonta-brand-expand-band"
          data-expand-progress="0.000"
          data-collapse-progress="0.000"
          aria-label="VONTA platform precision showcase"
          className="vt-band vt-vonta-expand-band"
        >
          <div
            ref={bluePanelRef}
            data-testid="vonta-brand-expand-panel"
            className="vt-vonta-expand-panel"
          >
            <div
              ref={managementWrapRef}
              data-testid="vonta-expand-management"
              aria-hidden="true"
              className="vt-vonta-management-wrap"
            >
              <span ref={managementTextRef} className="vt-vonta-management-word" />
              <span ref={managementCursorRef} className="vt-vonta-management-cursor" />
              <span ref={managementMeasureRef} className="vt-vonta-management-word vt-vonta-management-measure">
                {MANAGEMENT_WORD}
              </span>
            </div>
            <div
              ref={copyRef}
              data-testid="vonta-expand-copy"
              className="vt-vonta-expand-copy"
            >
              <h2 className="vt-vonta-expand-heading">Precision at every Pin.</h2>
              <p className="vt-vonta-expand-sub">
                Every calibrated drawing, 3D room, field photo, and site budget opens into one
                connected workspace built for live construction.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Vonta AI Showcase Section: receives pinned VONTA wordmark left-aligned above window */}
      <section id="vonta-ai" className="vt-how vt-vonta-ai-section" aria-label="VONTA AI Agent">
        <div className="vt-vonta-ai-grid-bg" aria-hidden="true" />
        <div className="vt-inner">
          <div ref={aiHeadRef} className="vt-vonta-ai-head mx-auto w-full max-w-[1320px]">
            <h2 className="vt-vonta-ai-heading" aria-label="VONTA AI Agent">
              <span className="sr-only">VONTA </span>
              <span
                ref={targetSlotRef}
                data-testid="vonta-ai-wordmark-slot"
                aria-hidden="true"
                className="vt-vonta-ai-wordmark-slot"
              />
              <span className="vt-vonta-ai-word-clip">
                <motion.span
                  data-testid="vonta-ai-word-ai"
                  className="vt-vonta-ai-word-ai"
                  initial={false}
                  animate={
                    aiVisible
                      ? { y: '0%', opacity: 1 }
                      : { y: '115%', opacity: 0 }
                  }
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: AI_WORD_RISE_DURATION_S, ease: EASE_OUT_EXPO }
                  }
                >
                  AI
                </motion.span>
              </span>
              {aiVisible && (
                <span
                  data-testid="vonta-ai-word-agent"
                  className="vt-vonta-ai-word-agent"
                >
                  <span>{AGENT_WORD.slice(0, typedAgentChars)}</span>
                  {!prefersReducedMotion && typedAgentChars < AGENT_WORD.length && (
                    <span
                      aria-hidden="true"
                      className="vt-vonta-ai-agent-cursor"
                    />
                  )}
                </span>
              )}
            </h2>
          </div>

          <PixelRevealOverlay
            active={dashboardRevealActive}
            reducedMotion={prefersReducedMotion}
            durationMs={PIXEL_REVEAL_DURATION_MS}
            onPhaseChange={handleRevealPhaseChange}
          >
            <VontaAiChatPanel />
          </PixelRevealOverlay>
        </div>
      </section>
    </div>
  );
}
