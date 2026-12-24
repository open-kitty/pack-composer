import type { Tone } from '../../../ui';

/**
 * How a word Charter answers is coloured. A display choice only: the word is
 * always shown as Charter gave it, and an unknown word is neutral.
 */
const STATE_TONES: Record<string, Tone> = {
  active: 'positive',
  registered: 'positive',
  succeeded: 'positive',
  excluded: 'negative',
  refused: 'negative',
  modified: 'caution',
  skipped: 'caution',
  pending: 'caution',
  running: 'caution',
};

export function toneOf(word: string | undefined | null): Tone {
  return (word && STATE_TONES[word]) || 'neutral';
}
