const MB = 1024 * 1024;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < MB) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / MB;
  return `${mb >= 10 ? Math.round(mb) : Number(mb.toFixed(1))} MB`;
}

export function matchesAcceptedFileType(
  file: { name: string; type: string },
  accept?: string
): boolean {
  const accepted =
    accept
      ?.split(',')
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean) ?? [];
  if (accepted.length === 0) return true;
  const lowerName = file.name.toLowerCase();
  const lowerType = file.type.toLowerCase();
  return accepted.some((rule) => {
    if (rule.startsWith('.')) return lowerName.endsWith(rule);
    if (rule.endsWith('/*')) return lowerType.startsWith(rule.slice(0, -1));
    return lowerType === rule;
  });
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 100);
}

export function resolveTabDirection(
  orderedValues: readonly string[],
  previousValue: string,
  nextValue: string
): 1 | -1 {
  const prevIdx = orderedValues.indexOf(previousValue);
  const nextIdx = orderedValues.indexOf(nextValue);
  if (prevIdx < 0 || nextIdx < 0 || prevIdx === nextIdx) return 1;
  return nextIdx > prevIdx ? 1 : -1;
}

export function computeHorizontalOverflowState(
  scrollLeft: number,
  scrollWidth: number,
  clientWidth: number
): { canScrollLeft: boolean; canScrollRight: boolean } {
  const hasOverflow = scrollWidth - clientWidth > 2;
  if (!hasOverflow) {
    return { canScrollLeft: false, canScrollRight: false };
  }
  return {
    canScrollLeft: scrollLeft > 2,
    canScrollRight: scrollLeft + clientWidth < scrollWidth - 2,
  };
}

export function isExternalHref(href?: string): boolean {
  if (!href) return false;
  return /^(https?:|mailto:|tel:)/i.test(href.trim());
}
