import { Component, computed, input } from '@angular/core';

export type Tone = 'positive' | 'negative' | 'caution' | 'neutral';

const TONE_CLASSES: Record<Tone, string> = {
  positive: 'border-emerald-600/40 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300',
  negative: 'border-destructive/40 bg-destructive/10 text-red-800 dark:text-red-300',
  caution: 'border-amber-600/40 bg-amber-500/10 text-amber-900 dark:text-amber-300',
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
