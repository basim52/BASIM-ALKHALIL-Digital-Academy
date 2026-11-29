import React, { useState } from 'react';
import { LAMA_PIC_SIZE } from '../../data/tutorTracks/lamaPhase1';

/**
 * A word's square 3D picture (768×768 webp, explicit width/height so nothing jumps while it loads).
 * Lazy by default (only the first picture on a screen is eager). No src, or a picture that fails → the emoji.
 */
export const LamaPic: React.FC<{ src?: string; emoji: string; alt?: string; eager?: boolean; className?: string; emojiClassName?: string; testId?: string }> = ({ src, emoji, alt = '', eager, className = '', emojiClassName = '', testId = 'lama-pic' }) => {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <span data-testid={`${testId}-emoji`} className={`leading-none ${emojiClassName}`} aria-hidden={alt ? undefined : true} role={alt ? 'img' : undefined} aria-label={alt || undefined}>{emoji}</span>;
  return <img src={src} alt={alt} width={LAMA_PIC_SIZE} height={LAMA_PIC_SIZE} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false}
    data-testid={testId} onError={() => setBad(true)} className={`block aspect-square object-contain rounded-2xl bg-white ${className}`} />;
};
export default LamaPic;
