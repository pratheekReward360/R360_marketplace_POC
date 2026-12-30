import type { Card } from '@edge/api';

/** One look per Axis card, wherever it is drawn: My Points, My cards and the mini card at checkout. */
export const CARD_ART: Record<Card['art'], string> = {
  burgundy: 'radial-gradient(120% 140% at 0% 0%, #b81a5e 0%, #8e1449 38%, #5b0b2f 72%, #3a061d 100%)',
  magnus: 'linear-gradient(135deg, #2b2b33 0%, #121217 100%)',
  atlas: 'radial-gradient(120% 140% at 100% 0%, #3b4250 0%, #232831 45%, #12151b 100%)',
  select: 'linear-gradient(135deg, #5a1030 0%, #2a0716 100%)',
  debit: 'radial-gradient(130% 140% at 0% 100%, #6e0f38 0%, #4a0a26 45%, #22040f 100%)',
};
