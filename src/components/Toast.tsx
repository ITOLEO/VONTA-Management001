import { useEffect, useState, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from 'motion/react';
import { AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import {
  shouldSwipeDismissToast,
  type ToastItem,
  type ToastTone,
} from '../utils/feedbackPrimitives';
import styles from './toast.module.css';

function ToneIcon({ tone }: { tone: ToastTone }) {
  const reduced = useReducedMotion();

  if (tone === 'success') {
    return (
      <span className={styles.badge} aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <motion.path
            d="M3.5 8.5L6.5 11.5L12.5 4.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduced ? false : { pathLength: 0, opacity: 0.2 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={
              reduced
                ? { duration: 0.01 }
                : { duration: 0.28, ease: motionTokens.ease.enter, delay: 0.06 }
            }
          />
        </svg>
      </span>
    );
  }

  if (tone === 'warning') {
    return (
      <span className={`${styles.badge} ${styles.badgeWarning}`} aria-hidden="true">
        <AlertTriangle size={14} strokeWidth={2.2} />
      </span>
    );
  }

  if (tone === 'danger') {
    return (
      <span className={`${styles.badge} ${styles.badgeDanger}`} aria-hidden="true">
        <AlertCircle size={14} strokeWidth={2.2} />
      </span>
    );
  }

  return (
    <span className={`${styles.badge} ${styles.badgeInfo}`} aria-hidden="true">
      <Info size={14} strokeWidth={2.2} />
    </span>
  );
}

function Swap({ value, children }: { value: string; children: ReactNode }) {
  const reduced = useReducedMotion();
  if (reduced) return <>{children}</>;

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div
        key={value}
        initial={{ opacity: 0, y: 4, filter: `blur(${motionTokens.blur.subtle}px)` }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -4, filter: `blur(${motionTokens.blur.subtle}px)` }}
        transition={{ duration: motionTokens.duration.fast, ease: motionTokens.ease.standard }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (toast.durationMs <= 0 || paused) return;
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.durationMs, toast.createdAt, paused, onDismiss]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (
      shouldSwipeDismissToast({
        offsetX: info.offset.x,
        offsetY: info.offset.y,
        velocityX: info.velocity.x,
        velocityY: info.velocity.y,
      })
    ) {
      onDismiss(toast.id);
    }
  };

  return (
    <motion.li
      layout={!reduced}
      className={styles.itemFrame}
      initial={
        reduced
          ? { opacity: 0 }
          : {
              opacity: 0,
              y: 16,
              scale: 0.94,
              height: 0,
              filter: `blur(${motionTokens.blur.subtle}px)`,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        height: 'auto',
        filter: 'blur(0px)',
        transition: reduced
          ? { duration: 0.01 }
          : {
              ...motionTokens.spring.snappy,
              filter: { duration: motionTokens.duration.standard, ease: motionTokens.ease.enter },
              opacity: { duration: motionTokens.duration.fast, ease: motionTokens.ease.enter },
            },
      }}
      exit={
        reduced
          ? { opacity: 0, transition: { duration: 0.01 } }
          : {
              opacity: 0,
              y: 12,
              scale: 0.95,
              height: 0,
              filter: `blur(${motionTokens.blur.subtle}px)`,
              transition: { duration: motionTokens.duration.exit, ease: motionTokens.ease.standard },
            }
      }
    >
      <div className={styles.itemSlot}>
        <motion.div
          role={toast.tone === 'danger' ? 'alert' : 'status'}
          aria-live={toast.tone === 'danger' ? 'assertive' : 'polite'}
          data-testid="vonta-toast"
          className={styles.toast}
          drag={reduced ? false : true}
          dragConstraints={{ top: 0, bottom: 80, left: -120, right: 120 }}
          dragElastic={{ top: 0.12, bottom: 0.55, left: 0.45, right: 0.45 }}
          dragSnapToOrigin
          onDragEnd={handleDragEnd}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <ToneIcon tone={toast.tone} />
          <div className={styles.copy}>
            <Swap value={`${toast.title}::${toast.description ?? ''}`}>
              <p className={styles.title}>{toast.title}</p>
              {toast.description ? (
                <p className={styles.description}>{toast.description}</p>
              ) : null}
            </Swap>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
          >
            <X size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </motion.div>
      </div>
    </motion.li>
  );
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <ol className={styles.viewport} aria-label="Notifications" data-testid="vonta-toast-viewport">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </ol>
  );
}
