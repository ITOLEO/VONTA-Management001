export interface ContactChannelItem {
  id: 'whatsapp' | 'email';
  eyebrow: string;
  displayValue: string;
  href: string;
  description: string;
  external: boolean;
}

export const VONTA_WHATSAPP_DISPLAY = '+62 877 8719 0755';
export const VONTA_EMAIL_ADDRESS = 'vontamanagement@gmail.com';

export function buildWhatsAppDirectUrl(phoneDisplay: string, prefillText?: string): string {
  const digits = phoneDisplay.replace(/\D+/g, '');
  const baseUrl = `https://wa.me/${digits}`;
  if (!prefillText || !prefillText.trim()) {
    return baseUrl;
  }
  return `${baseUrl}?text=${encodeURIComponent(prefillText.trim())}`;
}

export function buildMailtoDirectUrl(emailAddress: string, subject?: string): string {
  const trimmed = emailAddress.trim();
  if (!subject || !subject.trim()) {
    return `mailto:${trimmed}`;
  }
  return `mailto:${trimmed}?subject=${encodeURIComponent(subject.trim())}`;
}

export const VONTA_CONTACT_CHANNELS: readonly ContactChannelItem[] = [
  {
    id: 'whatsapp',
    eyebrow: 'WHATSAPP',
    displayValue: VONTA_WHATSAPP_DISPLAY,
    href: buildWhatsAppDirectUrl(
      VONTA_WHATSAPP_DISPLAY,
      'Hello VONTA team, we would like to discuss onboarding our construction project.',
    ),
    description:
      'Direct consultation for live project onboarding, Blueprint Register calibration, and active site coordination for foremen and contractors.',
    external: true,
  },
  {
    id: 'email',
    eyebrow: 'EMAIL',
    displayValue: VONTA_EMAIL_ADDRESS,
    href: buildMailtoDirectUrl(VONTA_EMAIL_ADDRESS, 'VONTA Project Workspace Inquiry'),
    description:
      'Official correspondence for enterprise multi-site rollouts, AutoCAD & SketchUp integrations, budget controls, and team credentials.',
    external: false,
  },
] as const;
