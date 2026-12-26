import { Component, computed, input } from '@angular/core';

export type Tone = 'positive' | 'negative' | 'caution' | 'neutral';

const TONE_CLASSES: Record<Tone, string> = {
  positive: 'border-positive-border bg-positive-surface text-positive',
  negative: 'border-negative-border bg-negative-surface text-negative',
  caution: 'border-caution-border bg-caution-surface text-caution',
  neutral: 'border-border bg-muted text-foreground',
};

/** A small label with a tone. The caller decides the tone; the badge knows no domain word. */
@Component({
  selector: 'app-tone-badge',
  host: { class: 'inline-flex' },
  template: `<span [class]="classes()">{{ label() }}</span>`,
})
export class ToneBadge {
  readonly label = input.required<string>();
  readonly tone = input<Tone>('neutral');
  protected readonly classes = computed(
    () => `inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-xs ${TONE_CLASSES[this.tone()]}`,
  );
}
