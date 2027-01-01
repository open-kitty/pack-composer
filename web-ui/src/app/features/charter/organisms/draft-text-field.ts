import { Component, computed, input, output } from '@angular/core';

/** A file's text with line numbers beside it. A plain text field: Tab leaves it. */
@Component({
  selector: 'app-draft-text-field',
  host: { class: 'flex min-w-0 flex-col gap-1' },
  template: `
    <!-- Without ligatures: each character is shown as it is in the file. -->
    <div class="border-input bg-background focus-within:ring-ring flex h-[65vh] min-h-64 overflow-hidden rounded-md border font-mono text-[0.8rem] leading-5 [font-variant-ligatures:none] focus-within:ring-2">
      <pre #numbers aria-hidden="true" class="text-muted-foreground bg-muted/40 overflow-hidden px-2 py-2 text-right select-none">{{ lineNumbers() }}</pre>
      <textarea
        #field
        class="min-w-0 flex-1 resize-none overflow-auto bg-transparent px-2 py-2 whitespace-pre outline-none"
        wrap="off"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        [attr.aria-label]="'Text of ' + path()"
        aria-describedby="draft-text-hint"
        [readOnly]="readOnly()"
        [value]="text()"
        (input)="edited.emit(field.value)"
        (scroll)="numbers.scrollTop = field.scrollTop"
      ></textarea>
    </div>
    <p id="draft-text-hint" class="text-muted-foreground text-xs">
      {{ readOnly() ? 'This text can be read, not changed.' : 'What you type is in the draft at once.' }} Tab leaves the field.
    </p>
  `,
})
export class DraftTextField {
  readonly path = input.required<string>();
  readonly text = input.required<string>();
  readonly readOnly = input(false);
  readonly edited = output<string>();

  protected readonly lineNumbers = computed(() =>
    // One line more than the text has, so that both scroll equally far above a scroll bar.
    Array.from({ length: this.text().split('\n').length }, (_, i) => i + 1).join('\n') + '\n\n',
  );
}
