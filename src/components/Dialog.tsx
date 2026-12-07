import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react';
import { X } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import styles from './dialog.module.css';

const OpenContext = createContext<boolean | null>(null);

export function Dialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: ComponentPropsWithoutRef<typeof DialogPrimitive.Root>) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const open = openProp ?? uncontrolled;
  const setOpen = useCallback(
    (next: boolean) => {
      if (openProp === undefined) setUncontrolled(next);
      onOpenChange?.(next);
    },
    [openProp, onOpenChange],
  );
  return (
    <OpenContext.Provider value={open}>
      <DialogPrimitive.Root {...props} open={open} onOpenChange={setOpen} />
    </OpenContext.Provider>
  );
}

export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl';

export interface DialogContentProps
  extends Omit<ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, 'title'> {
  title: string;
  description?: string;
  children?: ReactNode;
  size?: DialogSize;
  preventClose?: boolean;
  hideHeader?: boolean;
  bodyClassName?: string;
  testId?: string;
}

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
  xl: styles.sizeXl,
};

function SwapText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const prevRef = useRef(text);
  const changed = prevRef.current !== text;
  useLayoutEffect(() => {
    prevRef.current = text;
  });

  if (reduced) {
    return <span className={className}>{text}</span>;
  }

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={text}
        className={className}
        style={{ display: 'inline-block' }}
        initial={changed ? { opacity: 0, y: 3, filter: `blur(${motionTokens.blur.subtle}px)` } : false}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -3, filter: `blur(${motionTokens.blur.subtle}px)` }}
        transition={{
          duration: motionTokens.duration.fast,
          ease: motionTokens.ease.standard,
        }}
      >
        {text}
      </motion.span>
    </AnimatePresence>
  );
}

export function DialogContent({
  title,
  description,
  children,
  size = 'md',
  preventClose = false,
  hideHeader = false,
  className,
  bodyClassName,
  testId,
  onEscapeKeyDown,
  onPointerDownOutside,
  onInteractOutside,
  ...rest
}: DialogContentProps) {
  const open = useContext(OpenContext) ?? true;
  const reduced = useReducedMotion();

  const enterTransition: Transition = reduced
    ? { duration: 0.01 }
    : {
        ...motionTokens.spring.morph,
        filter: { duration: motionTokens.duration.standard, ease: motionTokens.ease.enter },
        opacity: { duration: motionTokens.duration.fast, ease: motionTokens.ease.enter },
      };
  const exitTransition: Transition = reduced
    ? { duration: 0.01 }
    : { duration: motionTokens.duration.exit, ease: motionTokens.ease.standard };

  const backdropTransition: Transition = reduced
    ? { duration: 0.01 }
    : { duration: motionTokens.duration.fast, ease: motionTokens.ease.enter };

  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal forceMount>
          <DialogPrimitive.Overlay asChild forceMount>
            <motion.div
              className={styles.overlay}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: backdropTransition }}
              exit={{ opacity: 0, transition: exitTransition }}
            />
          </DialogPrimitive.Overlay>

          <div className={styles.viewport}>
            <DialogPrimitive.Content
              asChild
              forceMount
              data-testid={testId}
              onEscapeKeyDown={(event) => {
                if (preventClose) event.preventDefault();
                onEscapeKeyDown?.(event);
              }}
              onPointerDownOutside={(event) => {
                if (preventClose) event.preventDefault();
                onPointerDownOutside?.(event);
              }}
              onInteractOutside={(event) => {
                if (preventClose) event.preventDefault();
                onInteractOutside?.(event);
              }}
              {...rest}
            >
              <motion.div
                className={[styles.content, SIZE_CLASSES[size], className ?? ''].filter(Boolean).join(' ')}
                initial={
                  reduced
                    ? { opacity: 0 }
                    : {
                        opacity: 0,
                        scale: 0.96,
                        y: 10,
                        filter: `blur(${motionTokens.blur.subtle}px)`,
                      }
                }
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  filter: 'blur(0px)',
                  transition: enterTransition,
                }}
                exit={
                  reduced
                    ? { opacity: 0, transition: exitTransition }
                    : {
                        opacity: 0,
                        scale: 0.97,
                        y: 6,
                        filter: `blur(${motionTokens.blur.subtle}px)`,
                        transition: exitTransition,
                      }
                }
              >
                {hideHeader ? (
                  <>
                    <DialogPrimitive.Title className={styles.srOnly}>{title}</DialogPrimitive.Title>
                    {description ? (
                      <DialogPrimitive.Description className={styles.srOnly}>
                        {description}
                      </DialogPrimitive.Description>
                    ) : null}
                    <div className={bodyClassName}>{children}</div>
                  </>
                ) : (
                  <div className={styles.inner}>
                    <div className={styles.header}>
                      <div className={styles.titleGroup}>
                        <DialogPrimitive.Title className={styles.title}>
                          <SwapText text={title} />
                        </DialogPrimitive.Title>
                        {description ? (
                          <DialogPrimitive.Description className={styles.description}>
                            <SwapText text={description} />
                          </DialogPrimitive.Description>
                        ) : null}
                      </div>
                      <DialogPrimitive.Close
                        className={styles.closeBtn}
                        aria-label={`Close ${title}`}
                        disabled={preventClose}
                      >
                        <X size={16} strokeWidth={2.1} aria-hidden="true" />
                      </DialogPrimitive.Close>
                    </div>
                    {children ? (
                      <div className={[styles.body, bodyClassName ?? ''].filter(Boolean).join(' ')}>
                        {children}
                      </div>
                    ) : null}
                  </div>
                )}
              </motion.div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

export function DialogFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={[styles.footer, className ?? ''].filter(Boolean).join(' ')}>{children}</div>;
}
