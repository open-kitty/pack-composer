import { DOCUMENT, Service, inject } from '@angular/core';

/** What only the browser can do for this tab: take a file from the page, and ask before it closes. */
@Service()
export class BrowserTab {
  private readonly window = inject(DOCUMENT).defaultView!;

  /** Hands the browser a file to save. Whether it does, or the person cancels, no page can see. */
  handOver(name: string, type: string, bytes: Uint8Array<ArrayBuffer>): void {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const link = this.window.document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    // Not at once: a browser may still be about to read it.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  /** Has the browser ask before this tab is closed or reloaded, until the function it gives back is called. */
  askBeforeClosing(): () => void {
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    this.window.addEventListener('beforeunload', ask);
    return () => this.window.removeEventListener('beforeunload', ask);
  }
}
