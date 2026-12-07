import { ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";
import { motionTokens } from "../lib/motion-tokens";
import { isExternalHref } from "../utils/uiPrimitivesHelpers";
import styles from "./breadcrumb.module.css";

export interface BreadcrumbItem {
  label: string;
  href?: string;
  onClick?: () => void;
  testId?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  ariaLabel?: string;
  className?: string;
}

export function Breadcrumb({
  items,
  ariaLabel = "Breadcrumb",
  className,
}: BreadcrumbProps) {
  const reduced = useReducedMotion();

  if (items.length === 0) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={[styles.breadcrumb, className ?? ""].filter(Boolean).join(" ")}
    >
      <ol className={styles.list}>
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            const key = `${index}:${item.href ?? item.label}`;

            return (
              <motion.li
                key={key}
                layout={reduced ? false : "position"}
                initial={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: -6, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, x: 6, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                transition={
                  reduced
                    ? { duration: motionTokens.duration.instant }
                    : {
                        duration: motionTokens.duration.standard,
                        ease: [...motionTokens.ease.enter],
                        layout: motionTokens.spring.smooth,
                      }
                }
                className={styles.item}
              >
                {index > 0 && (
                  <ChevronRight
                    size={14}
                    strokeWidth={2}
                    className={styles.separator}
                    aria-hidden="true"
                  />
                )}

                {isLast ? (
                  <span
                    aria-current="page"
                    data-testid={item.testId}
                    className={styles.current}
                    title={item.label}
                  >
                    {item.label}
                  </span>
                ) : item.href ? (
                  isExternalHref(item.href) ? (
                    <a
                      href={item.href}
                      onClick={item.onClick}
                      data-testid={item.testId}
                      className={styles.link}
                      title={item.label}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link
                      to={item.href}
                      onClick={item.onClick}
                      data-testid={item.testId}
                      className={styles.link}
                      title={item.label}
                    >
                      {item.label}
                    </Link>
                  )
                ) : item.onClick ? (
                  <button
                    type="button"
                    onClick={item.onClick}
                    data-testid={item.testId}
                    className={styles.link}
                    title={item.label}
                  >
                    {item.label}
                  </button>
                ) : (
                  <span
                    data-testid={item.testId}
                    className={styles.current}
                    title={item.label}
                  >
                    {item.label}
                  </span>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </nav>
  );
}

export default Breadcrumb;
