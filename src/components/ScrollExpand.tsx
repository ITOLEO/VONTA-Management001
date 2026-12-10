import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import {
  clamp,
  computeScrollExpandProgress,
  computeScrollExpandState,
} from '../utils/scrollExpandMath';
import { type PixelTransitionConfig } from '../utils/pixelTransition03';
import PixelTransitionLayer from './PixelTransitionLayer';
import './ScrollExpand.css';

export interface ScrollExpandProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  src?: string;
  fallbackSrc?: string;
  mediaType?: 'image' | 'video';
  poster?: string;
  alt?: string;
  title?: string;
  titleLeading?: ReactNode;
  scrollHint?: string;
  startWidth?: number;
  startHeight?: number;
  startRadius?: number;
  endRadius?: number;
  mediaZoom?: number;
  scrollDistance?: number;
  holdDistance?: number;
  smoothing?: number;
  overlayScrim?: number;
  useWindowScroll?: boolean;
  enabled?: boolean;
  topBand?: ReactNode;
  bottomBand?: ReactNode;
  pixelExitTransition?: boolean | PixelTransitionConfig;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export default function ScrollExpand({
  src = '',
  fallbackSrc = '',
  mediaType = 'image',
  poster = '',
  alt = '',
  title = '',
  titleLeading,
  scrollHint = '',
  startWidth = 42,
  startHeight = 58,
  startRadius = 24,
  endRadius = 0,
  mediaZoom = 1.35,
  scrollDistance = 1.2,
  holdDistance = 0.35,
  smoothing = 0.1,
  overlayScrim = 0.45,
  useWindowScroll = false,
  enabled = true,
  topBand,
  bottomBand,
  pixelExitTransition = false,
  children,
  className = '',
  style,
  ...rest
}: ScrollExpandProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const posterImgRef = useRef<HTMLImageElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const outerTitleRef = useRef<HTMLDivElement | null>(null);
  const innerTitleRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLDivElement | null>(null);
  const hintRef = useRef<HTMLDivElement | null>(null);
  const topBandRef = useRef<HTMLDivElement | null>(null);
  const bottomBandRef = useRef<HTMLDivElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [activePoster, setActivePoster] = useState(poster || '/media/hero.webp');

  useEffect(() => {
    setActivePoster(poster || '/media/hero.webp');
  }, [poster]);

  const propsRef = useRef({
    startWidth,
    startHeight,
    startRadius,
    endRadius,
    mediaZoom,
    scrollDistance,
    holdDistance,
    smoothing,
    overlayScrim,
    useWindowScroll,
    enabled,
  });
  propsRef.current = {
    startWidth,
    startHeight,
    startRadius,
    endRadius,
    mediaZoom,
    scrollDistance,
    holdDistance,
    smoothing,
    overlayScrim,
    useWindowScroll,
    enabled,
  };

  // Ensure muted video plays continuously even before expansion (p = 0)
  useEffect(() => {
    if (mediaType !== 'video') return;
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;

    const markReadyIfDecoded = () => {
      if (video.readyState >= 2 && video.videoWidth > 0) {
        setVideoReady(true);
      }
    };

    const tryPlay = () => {
      if (video.paused) {
        void video.play().catch(() => {
          // Retry on next readiness or scroll event if browser defers autoplay
        });
      }
    };

    markReadyIfDecoded();
    tryPlay();

    const handleReady = () => {
      markReadyIfDecoded();
      tryPlay();
    };
    const handlePlaying = () => {
      setVideoReady(true);
    };
    const handleTimeUpdate = () => {
      if (video.currentTime > 0 && video.videoWidth > 0) {
        setVideoReady(true);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay();
    };
    const handleFirstInteraction = () => {
      tryPlay();
    };

    video.addEventListener('loadedmetadata', handleReady);
    video.addEventListener('loadeddata', handleReady);
    video.addEventListener('canplay', handleReady);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('timeupdate', handleTimeUpdate);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('scroll', handleFirstInteraction, { passive: true, once: true });
    window.addEventListener('pointerdown', handleFirstInteraction, { passive: true, once: true });

    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            tryPlay();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(video);
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleReady);
      video.removeEventListener('loadeddata', handleReady);
      video.removeEventListener('canplay', handleReady);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('scroll', handleFirstInteraction);
      window.removeEventListener('pointerdown', handleFirstInteraction);
      io?.disconnect();
    };
  }, [mediaType, src]);

  const applyProgress = useCallback((p: number) => {
    const frame = frameRef.current;
    const media = videoRef.current ?? imgRef.current;
    if (!frame || !media) return;
    const c = propsRef.current;

    const state = computeScrollExpandState(p, {
      startWidth: c.startWidth,
      startHeight: c.startHeight,
      startRadius: c.startRadius,
      endRadius: c.endRadius,
      mediaZoom: c.mediaZoom,
      overlayScrim: c.overlayScrim,
    });

    frame.style.clipPath = state.clipPath;
    frame.style.setProperty('-webkit-clip-path', state.clipPath);
    const mediaTransform = `scale(${state.mediaScale.toFixed(4)})`;
    media.style.transform = mediaTransform;
    if (posterImgRef.current) {
      posterImgRef.current.style.transform = mediaTransform;
    }

    if (rootRef.current) {
      rootRef.current.dataset.expandProgress = state.progress.toFixed(3);
    }

    if (scrimRef.current) {
      scrimRef.current.style.opacity = state.scrimOpacity.toFixed(3);
    }

    const titleTransform = `translate3d(0, ${state.titleTranslateYPx.toFixed(2)}px, 0) scale(${state.titleScale.toFixed(4)})`;
    const titleOpacity = state.titleOpacity.toFixed(3);
    if (outerTitleRef.current) {
      outerTitleRef.current.style.opacity = titleOpacity;
      outerTitleRef.current.style.transform = titleTransform;
    }
    if (innerTitleRef.current) {
      innerTitleRef.current.style.opacity = titleOpacity;
      innerTitleRef.current.style.transform = titleTransform;
    }

    if (hintRef.current) {
      hintRef.current.style.opacity = state.hintOpacity.toFixed(3);
      hintRef.current.style.transform = `translate3d(-50%, ${state.hintTranslateYPx.toFixed(2)}px, 0)`;
    }

    if (overlayRef.current) {
      overlayRef.current.style.opacity = state.overlayOpacity.toFixed(3);
      overlayRef.current.style.transform = `translate3d(0, ${state.overlayTranslateYPx.toFixed(2)}px, 0)`;
    }

    if (topBandRef.current) {
      topBandRef.current.style.opacity = state.marqueeOpacity.toFixed(3);
    }

    if (bottomBandRef.current) {
      bottomBandRef.current.style.opacity = state.marqueeOpacity.toFixed(3);
    }
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const stage = stageRef.current;
    if (!root || !track || !stage) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let current = 0;
    let target = 0;
    let stageH = 0;
    let running = false;

    const measure = () => {
      const c = propsRef.current;
      stageH = c.useWindowScroll ? window.innerHeight : root.clientHeight;
      if (stageH <= 0) return;
      stage.style.height = `${stageH}px`;
      track.style.height = `${stageH * (1 + Math.max(0, c.scrollDistance) + Math.max(0, c.holdDistance))}px`;

      const w = root.clientWidth || stageH;
      stage.style.setProperty('--se-title-size', `${clamp(w * 0.047, 16, 68)}px`);
      stage.style.setProperty('--se-start-height', `${c.startHeight}%`);
    };

    const readProgress = () => {
      const c = propsRef.current;
      if (!c.enabled) return 1;
      if (c.useWindowScroll) {
        const top = track.getBoundingClientRect().top;
        return computeScrollExpandProgress(top, stageH, c.scrollDistance, c.enabled);
      }
      return computeScrollExpandProgress(-root.scrollTop, stageH, c.scrollDistance, c.enabled);
    };

    const tick = () => {
      const c = propsRef.current;
      const k = c.smoothing <= 0 ? 1 : 1 - Math.exp(-1 / (60 * c.smoothing));
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.0004) {
        current = target;
        running = false;
      }
      applyProgress(current);
      raf = running ? window.requestAnimationFrame(tick) : 0;
    };

    const kick = () => {
      if (running) return;
      running = true;
      if (!raf) raf = window.requestAnimationFrame(tick);
    };

    const onScroll = () => {
      target = readProgress();
      if (propsRef.current.smoothing <= 0 || reduceMotion) {
        current = target;
        applyProgress(current);
        return;
      }
      kick();
    };

    const onResize = () => {
      measure();
      target = readProgress();
      current = target;
      applyProgress(current);
    };

    measure();
    target = readProgress();
    current = target;
    applyProgress(current);

    const scroller: Window | HTMLDivElement = useWindowScroll ? window : root;
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const ro = new ResizeObserver(onResize);
    ro.observe(root);

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      ro.disconnect();
    };
  }, [applyProgress, useWindowScroll]);

  const media =
    mediaType === 'video' ? (
      <>
        {activePoster ? (
          <img
            ref={posterImgRef}
            className="scroll-expand__media scroll-expand__poster"
            src={activePoster}
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => {
              if (activePoster !== '/media/hero.webp') {
                setActivePoster('/media/hero.webp');
              }
            }}
          />
        ) : null}
        <video
          ref={videoRef}
          data-testid="scroll-expand-video"
          className="scroll-expand__media"
          src={src || fallbackSrc || undefined}
          poster={activePoster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          onLoadedData={(e) => {
            if (e.currentTarget.videoWidth > 0) setVideoReady(true);
          }}
          onPlaying={() => setVideoReady(true)}
          style={{
            opacity: videoReady ? 1 : 0,
            transition: 'opacity 260ms ease',
          }}
        />
      </>
    ) : (
      <img ref={imgRef} className="scroll-expand__media" src={src} alt={alt} draggable={false} />
    );

  return (
    <div
      ref={rootRef}
      data-testid="scroll-expand-section"
      data-expand-progress="0.000"
      className={`scroll-expand ${useWindowScroll ? '' : 'scroll-expand--scroller'} ${className}`.trim()}
      style={style}
      {...rest}
    >
      <div ref={trackRef} className="scroll-expand__track">
        <div ref={stageRef} className="scroll-expand__stage">
          {topBand ? (
            <div ref={topBandRef} className="scroll-expand__band scroll-expand__band--top">
              {topBand}
            </div>
          ) : null}

          {title ? (
            <div className="scroll-expand__title-layer scroll-expand__title-layer--outer">
              <div
                ref={outerTitleRef}
                data-testid="scroll-expand-title"
                className="scroll-expand__title scroll-expand__title--outer"
              >
                {titleLeading}
                <span className="scroll-expand__title-text">{title}</span>
              </div>
            </div>
          ) : null}

          <div ref={frameRef} data-testid="scroll-expand-frame" className="scroll-expand__frame">
            {media}
            <div className="scroll-expand__base-veil" aria-hidden="true" />
            <div ref={scrimRef} className="scroll-expand__scrim" />
            {title ? (
              <div
                aria-hidden="true"
                className="scroll-expand__title-layer scroll-expand__title-layer--inner"
              >
                <div
                  ref={innerTitleRef}
                  className="scroll-expand__title scroll-expand__title--inner"
                >
                  {titleLeading}
                  <span className="scroll-expand__title-text">{title}</span>
                </div>
              </div>
            ) : null}
            {children ? (
              <div
                ref={overlayRef}
                data-testid="scroll-expand-overlay"
                className="scroll-expand__overlay"
              >
                {children}
              </div>
            ) : null}
            {pixelExitTransition ? (
              <PixelTransitionLayer
                triggerRef={trackRef}
                config={typeof pixelExitTransition === 'object' ? pixelExitTransition : undefined}
              />
            ) : null}
          </div>

          {scrollHint ? (
            <div ref={hintRef} data-testid="scroll-expand-hint" className="scroll-expand__hint">
              {scrollHint}
            </div>
          ) : null}

          {bottomBand ? (
            <div ref={bottomBandRef} className="scroll-expand__band scroll-expand__band--bottom">
              {bottomBand}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
