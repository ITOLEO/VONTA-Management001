import { ArrowUpRight, ExternalLink, Mail, MessageCircle } from 'lucide-react';
import ScrollRevealTitle from './ScrollRevealTitle';
import { VONTA_CONTACT_CHANNELS } from '../utils/contactChannels';

export default function ContactChannelsSection() {
  return (
    <section
      id="contact-vonta"
      data-testid="contact-channels-section"
      aria-labelledby="contact-vonta-heading"
      className="vt-contact-section"
    >
      <div className="vt-inner vt-contact-inner">
        <div className="vt-contact-header">
          <div className="vt-contact-title-col">
            <span className="vt-contact-eyebrow">DIRECT CHANNELS</span>
            <ScrollRevealTitle delay={0.04} duration={0.62} stagger={0.055}>
              <h2 id="contact-vonta-heading" className="vt-contact-title">
                Let&apos;s Build What&apos;s Next.
              </h2>
            </ScrollRevealTitle>
          </div>
          <p className="vt-contact-lead">
            Connect with the VONTA team to onboard active construction sites, calibrate architectural
            sheets into interactive 3D workspaces, align field Pin QC with material budgets, and
            coordinate every role from blueprint to handover.
          </p>
        </div>

        <div className="vt-contact-divider" aria-hidden="true" />

        <div className="vt-contact-grid">
          {VONTA_CONTACT_CHANNELS.map((channel) => {
            const isWhatsApp = channel.id === 'whatsapp';
            return (
              <div
                key={channel.id}
                className="vt-contact-item"
                data-testid={`contact-channel-${channel.id}`}
              >
                <div className="vt-contact-channel-label">
                  {isWhatsApp ? (
                    <MessageCircle
                      size={15}
                      strokeWidth={2}
                      className="vt-contact-icon vt-contact-icon--whatsapp"
                      aria-hidden="true"
                    />
                  ) : (
                    <Mail
                      size={15}
                      strokeWidth={2}
                      className="vt-contact-icon vt-contact-icon--email"
                      aria-hidden="true"
                    />
                  )}
                  <span>{channel.eyebrow}</span>
                </div>

                <a
                  href={channel.href}
                  target={channel.external ? '_blank' : undefined}
                  rel={channel.external ? 'noopener noreferrer' : undefined}
                  className="vt-contact-link"
                  data-testid={`contact-link-${channel.id}`}
                >
                  <span>{channel.displayValue}</span>
                  {channel.external ? (
                    <ExternalLink
                      size={15}
                      strokeWidth={2}
                      className="vt-contact-link-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <ArrowUpRight
                      size={16}
                      strokeWidth={2}
                      className="vt-contact-link-icon"
                      aria-hidden="true"
                    />
                  )}
                </a>

                <p className="vt-contact-desc">{channel.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
