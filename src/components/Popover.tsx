import * as PopoverPrimitive from '@radix-ui/react-popover';
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion, useReducedMotion, type Transition } from 'motion/react';
import { HelpCircle } from 'lucide-react';
import { motionTokens } from '../lib/motion-tokens';
import { Button } from './Button';
import styles from './popover.module.css';

const OpenContext = createContext<boolean | null>(null);

export function Popover({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: ComponentPropsWithoutRef<typeof PopoverPrimitive.Root>) {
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
      <PopoverPrimitive.Root {...props} open={open} onOpenChange={setOpen} />
    </OpenContext.Provider>
  );
}

export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverAnchor = PopoverPrimitive.Anchor;
export const PopoverClose = PopoverPrimitive.Close;

export interface PopoverContentProps
  extends Omit<ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>, 'title'> {
  title?: string;
  description?: string;
  children?: ReactNode;
  testId?: string;
}

function getDirectionalOffset(side: 'top' | 'right' | 'bottom' | 'left') {
  if (side === 'top') return { x: 0, y: 6 };
  if (side === 'bottom') return { x: 0, y: -6 };
  if (side === 'left') return { x: 6, y: 0 };
  return { x: -6, y: 0 };
}

export function PopoverContent({
  title,
  description,
  children,
  side = 'bottom',
  align = 'center',
  sideOffset = 8,
  collisionPadding = 12,
  className,
  testId,
  ...rest
}: PopoverContentProps) {
  const open = useContext(OpenContext) ?? true;
  const reduced = useReducedMotion();
  const offset = getDirectionalOffset(side);

  const enterTransition: Transition = reduced
    ? { duration: 0.01 }
    : {
        ...motionTokens.spring.snappy,
        filter: { duration: motionTokens.duration.standard, ease: motionTokens.ease.enter },
        opacity: { duration: motionTokens.duration.fast, ease: motionTokens.ease.enter },
      };
  const exitTransition: Transition = reduced
    ? { duration: 0.01 }
    : { duration: motionTokens.duration.exit, ease: motionTokens.ease.standard };

  return (
    <AnimatePresence>
      {open && (
        <PopoverPrimitive.Portal forceMount>
          <PopoverPrimitive.Content
            asChild
            forceMount
            side={side}
            align={align}
            sideOffset={sideOffset}
            collisionPadding={collisionPadding}
            data-testid={testId}
            {...rest}
          >
            <motion.div
              className={[styles.surface, className ?? ''].filter(Boolean).join(' ')}
              style={{
                transformOrigin: 'var(--radix-popover-content-transform-origin)',
              }}
              initial={
                reduced
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      scale: 0.96,
                      x: offset.x,
                      y: offset.y,
                      filter: `blur(${motionTokens.blur.subtle}px)`,
                    }
              }
              animate={{
                opacity: 1,
                scale: 1,
                x: 0,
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
                      x: offset.x * 0.6,
                      y: offset.y * 0.6,
                      filter: `blur(${motionTokens.blur.subtle}px)`,
                      transition: exitTransition,
                    }
              }
            >
              {(title || description) && (
                <div className={styles.header}>
                  {title ? <p className={styles.title}>{title}</p> : null}
                  {description ? <p className={styles.description}>{description}</p> : null}
                </div>
              )}
              {children}
            </motion.div>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      )}
    </AnimatePresence>
  );
}

export interface StatusExplanationPopoverProps {
  triggerLabel?: string;
  title: string;
  description: string;
  actionLabel?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  testId?: string;
  triggerTestId?: string;
}

export function StatusExplanationPopover({
  triggerLabel = 'Why this status?',
  title,
  description,
  actionLabel = 'Got it',
  side = 'bottom',
  align = 'start',
  testId,
  triggerTestId,
}: StatusExplanationPopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          size="sm"
          className="text-xs"
          data-testid={triggerTestId}
        >
          <HelpCircle size={14} strokeWidth={2} aria-hidden="true" />
          {triggerLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        title={title}
        description={description}
        side={side}
        align={align}
        testId={testId}
      >
        <div className={styles.actions}>
          <PopoverClose asChild>
            <Button variant="secondary" size="sm" className="w-full">
              {actionLabel}
            </Button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
