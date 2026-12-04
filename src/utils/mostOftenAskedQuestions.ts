import type { Reaction } from '../components/Reactions';

export interface FaqReactionOptionMeta {
  id: string;
  label: string;
}

export const FAQ_REACTION_META: FaqReactionOptionMeta[] = [
  { id: 'celebrate', label: 'Helpful' },
  { id: 'like', label: 'Agree' },
  { id: 'insightful', label: 'Insightful' },
  { id: 'curious', label: 'Clear' },
];

export interface MostOftenAskedItem {
  id: string;
  authorName: string;
  authorMeta: string;
  avatarGradient: string;
  question: string;
  answer: string;
  initialReactions: Reaction[];
}

export const MOST_OFTEN_ASKED_ITEMS: MostOftenAskedItem[] = [
  {
    id: 'blueprint-calibration',
    authorName: 'Raka Pratama',
    authorMeta: 'Foreman · Paviliun Kerja A-03',
    avatarGradient:
      'radial-gradient(circle at 25% 25%, #fde68a 0%, #60a5fa 52%, #1d4ed8 100%)',
    question: 'How does sheet calibration match the job site?',
    answer:
      'Pick two grid intersections on A-03 and enter the millimeter span so 3D walls and Field Pins share one scale.',
    initialReactions: [
      { id: 'celebrate', count: 21, reacted: false },
      { id: 'like', count: 14, reacted: false },
      { id: 'insightful', count: 5, reacted: true },
    ],
  },
  {
    id: 'field-pin-proof',
    authorName: 'Nadia Kusuma',
    authorMeta: 'Contractor · Field Pins & QC',
    avatarGradient:
      'radial-gradient(circle at 30% 28%, #fbcfe8 0%, #fb923c 50%, #9333ea 100%)',
    question: 'What proof is stored inside a Field Pin?',
    answer:
      'Each Pin locks to one room wall with task scope, assigned crew, site photos, material specs, and QC sign-off.',
    initialReactions: [
      { id: 'like', count: 1, reacted: false },
    ],
  },
  {
    id: 'budget-variance',
    authorName: 'Dina Larasati',
    authorMeta: 'Accounting · Cost Control',
    avatarGradient:
      'radial-gradient(circle at 28% 24%, #a7f3d0 0%, #2dd4bf 48%, #0f766e 100%)',
    question: 'Can accounting track materials before purchase?',
    answer:
      'Store and purchase requests tie straight to Pin budgets, flagging any cost variance before approval.',
    initialReactions: [
      { id: 'celebrate', count: 12, reacted: false },
      { id: 'like', count: 6, reacted: false },
    ],
  },
  {
    id: 'role-permissions',
    authorName: 'Hendra Wijaya',
    authorMeta: 'Business Owner · Live Site',
    avatarGradient:
      'radial-gradient(circle at 72% 24%, #fef08a 0%, #f97316 50%, #be123c 100%)',
    question: 'Who uses VONTA across one construction team?',
    answer:
      'Workers log site photos, Foremen verify QC, Accounting tracks budgets, Contractors run crews, and Owners monitor progress.',
    initialReactions: [],
  },
  {
    id: 'spatial-3d-navigation',
    authorName: 'Bima Santoso',
    authorMeta: 'Architect · 3D Spatial View',
    avatarGradient:
      'radial-gradient(circle at 32% 72%, #c7d2fe 0%, #38bdf8 48%, #312e81 100%)',
    question: 'Do teams need heavy CAD tools to view 3D rooms?',
    answer:
      'No extra viewer is needed. Anyone on site can orbit and zoom the Paviliun Kerja model directly in the browser.',
    initialReactions: [
      { id: 'celebrate', count: 18, reacted: false },
      { id: 'curious', count: 3, reacted: true },
    ],
  },
  {
    id: 'cad-drive-sync',
    authorName: 'Tari Lestari',
    authorMeta: 'Site Engineer · CAD & Drive',
    avatarGradient:
      'radial-gradient(circle at 26% 30%, #d9f99d 0%, #4ade80 48%, #0284c7 100%)',
    question: 'How do AutoCAD and SketchUp revisions stay updated?',
    answer:
      'Sync your Google Workspace folder into the Blueprint Register so field crews never build from an outdated sheet.',
    initialReactions: [
      { id: 'insightful', count: 7, reacted: false },
      { id: 'like', count: 1, reacted: true },
    ],
  },
];

export function formatReactionSummary(
  reactions: Reaction[],
  optionMeta: FaqReactionOptionMeta[] = FAQ_REACTION_META
): string {
  const metaById = new Map(optionMeta.map((opt) => [opt.id, opt.label]));
  const total = reactions.reduce((sum, item) => sum + Math.max(0, item.count), 0);
  const noun = total === 1 ? 'reaction' : 'reactions';
  const ownLabels = reactions
    .filter((item) => item.reacted && item.count > 0)
    .map((item) => metaById.get(item.id))
    .filter((label): label is string => Boolean(label));

  if (ownLabels.length === 0) {
    return `${total} ${noun}`;
  }
  if (ownLabels.length === 1) {
    return `${total} ${noun} · You reacted with ${ownLabels[0]}`;
  }
  return `${total} ${noun} · You reacted with ${ownLabels[0]} +${ownLabels.length - 1}`;
}

export interface FaqMarqueePauseInput {
  hoveredCardKey: string | null;
  focusedCardKey: string | null;
  openPickerCardKey: string | null;
  prefersReducedMotion: boolean;
}

export function computeFaqMarqueePauseState(input: FaqMarqueePauseInput): boolean {
  return Boolean(
    input.prefersReducedMotion ||
      input.hoveredCardKey ||
      input.focusedCardKey ||
      input.openPickerCardKey
  );
}
