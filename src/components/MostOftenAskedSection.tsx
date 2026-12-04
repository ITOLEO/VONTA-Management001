import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HelpCircle, Lightbulb, PartyPopper, ThumbsUp } from 'lucide-react';
import Reactions, { type Reaction, type ReactionOption } from './Reactions';
import ScrollRevealTitle from './ScrollRevealTitle';
import {
  FAQ_REACTION_META,
  MOST_OFTEN_ASKED_ITEMS,
  computeFaqMarqueePauseState,
  formatReactionSummary,
} from '../utils/mostOftenAskedQuestions';

const FAQ_REACTION_OPTIONS: ReactionOption[] = [
  { id: 'celebrate', label: 'Helpful', icon: PartyPopper },
  { id: 'like', label: 'Agree', icon: ThumbsUp },
  { id: 'insightful', label: 'Insightful', icon: Lightbulb },
  { id: 'curious', label: 'Clear', icon: HelpCircle },
];

const CARD_FOCUS_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 28,
  mass: 0.85,
};

export default function MostOftenAskedSection() {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [hoveredCardKey, setHoveredCardKey] = useState<string | null>(null);
  const [focusedCardKey, setFocusedCardKey] = useState<string | null>(null);
  const [openPickerCardKey, setOpenPickerCardKey] = useState<string | null>(null);

  const [reactionsById, setReactionsById] = useState<Record<string, Reaction[]>>(() =>
    Object.fromEntries(
      MOST_OFTEN_ASKED_ITEMS.map((item) => [
        item.id,
        item.initialReactions.map((r) => ({ ...r })),
      ])
    )
  );

  const isPaused = computeFaqMarqueePauseState({
    hoveredCardKey,
    focusedCardKey,
    openPickerCardKey,
    prefersReducedMotion,
  });

  const activeFocusKey = openPickerCardKey ?? hoveredCardKey;

  return (
    <section
      id="most-often-asked"
      data-testid="most-often-asked-section"
      aria-labelledby="most-often-asked-heading"
      className="vt-faq-section"
    >
      <div className="vt-inner">
        <div className="vt-faq-head">
          <HelpCircle
            size={18}
            strokeWidth={1.9}
            className="vt-faq-head-icon"
            aria-hidden="true"
          />
          <ScrollRevealTitle delay={0.04} duration={0.6} stagger={0.05} className="inline-flex">
            <h2 id="most-often-asked-heading" className="vt-faq-heading">
              Most often asked question
            </h2>
          </ScrollRevealTitle>
        </div>
      </div>

      <div
        className="vt-faq-marquee-shell"
        data-paused={isPaused ? 'true' : 'false'}
        data-hovered-card={hoveredCardKey ?? ''}
      >
        <div className="vt-faq-edge-blur vt-faq-edge-blur--left" aria-hidden="true" />
        <div className="vt-faq-edge-blur vt-faq-edge-blur--right" aria-hidden="true" />

        <div className="vt-faq-marquee-viewport">
          <div
            className="vt-faq-marquee-track"
            data-testid="most-often-asked-track"
            style={{
              animationPlayState: isPaused ? 'paused' : 'running',
            }}
          >
            {[0, 1].map((groupIndex) => (
              <div
                key={groupIndex}
                className="vt-faq-marquee-group"
                aria-hidden={groupIndex === 1 ? 'true' : undefined}
              >
                {MOST_OFTEN_ASKED_ITEMS.map((item) => {
                  const cardKey = `${groupIndex}-${item.id}`;
                  const isFocusedCard = activeFocusKey === cardKey;
                  const isDimmed = activeFocusKey !== null && !isFocusedCard;
                  const cardReactions = reactionsById[item.id] ?? item.initialReactions;

                  return (
                    <motion.article
                      key={cardKey}
                      data-testid={`faq-card-${cardKey}`}
                      data-hovered={isFocusedCard ? 'true' : 'false'}
                      className={`vt-faq-card${isFocusedCard ? ' is-focused' : ''}`}
                      onMouseEnter={() => setHoveredCardKey(cardKey)}
                      onMouseLeave={() =>
                        setHoveredCardKey((prev) => (prev === cardKey ? null : prev))
                      }
                      onFocusCapture={() => setFocusedCardKey(cardKey)}
                      onBlurCapture={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                          setFocusedCardKey((prev) => (prev === cardKey ? null : prev));
                        }
                      }}
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : {
                              scale: isFocusedCard ? 1.05 : isDimmed ? 0.985 : 1,
                              opacity: isDimmed ? 0.93 : 1,
                            }
                      }
                      transition={prefersReducedMotion ? { duration: 0 } : CARD_FOCUS_SPRING}
                      style={{
                        zIndex: isFocusedCard ? 25 : 1,
                      }}
                    >
                      <div className="vt-faq-card-profile">
                        <span
                          className="vt-faq-avatar"
                          style={{ background: item.avatarGradient }}
                          aria-hidden="true"
                        />
                        <div className="vt-faq-author-meta">
                          <span className="vt-faq-author-name">{item.authorName}</span>
                          <span className="vt-faq-author-role">{item.authorMeta}</span>
                        </div>
                      </div>

                      <h3 className="vt-faq-card-question">{item.question}</h3>
                      <p className="vt-faq-card-answer">{item.answer}</p>

                      <div className="vt-faq-card-divider" aria-hidden="true" />

                      <div className="vt-faq-card-reactions">
                        <Reactions
                          options={FAQ_REACTION_OPTIONS}
                          value={cardReactions}
                          label={`Reactions for ${item.question}`}
                          onValueChange={(next) => {
                            setReactionsById((prev) => ({
                              ...prev,
                              [item.id]: next,
                            }));
                          }}
                          onPickerOpenChange={(open) => {
                            setOpenPickerCardKey((prev) => {
                              if (open) return cardKey;
                              return prev === cardKey ? null : prev;
                            });
                          }}
                        />
                        <p className="vt-faq-reaction-summary">
                          {formatReactionSummary(cardReactions, FAQ_REACTION_META)}
                        </p>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
