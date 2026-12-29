import { Component, computed, output, signal, input } from '@angular/core';
import { HlmButtonImports } from '@spartan-ng/helm/button';

import type { PackSource } from '../data-access/charter.models';
import type { HeldPack, RegistrationRequest } from '../state/registration.state';

type Via = 'archive' | 'git' | 'https_archive' | 'filesystem';

const INPUT = 'border-input bg-background rounded-md border px-2 py-1 font-mono text-sm';

/** The content type Charter takes for an archive, from its file name; null when Charter takes none. */
export function archiveContentType(fileName: string): string | null {
  const name = fileName.toLowerCase();
  if (name.endsWith('.tar.gz') || name.endsWith('.tgz')) return 'application/gzip';
  if (name.endsWith('.zip')) return 'application/zip';
  return null;
}

/**
 * Register a pack of your own: upload an archive, or name a git repository, an
 * https archive or a directory under Charter's configured root. Each source
 * other than upload must be switched on in Charter; if it is not, Charter
 * says so.
 */
@Component({
  selector: 'app-registration-form',
  imports: [HlmButtonImports],
  host: { class: 'block' },
  template: `
    <div class="flex max-w-2xl flex-col gap-3" role="group" aria-label="A pack of your own">
      <fieldset class="flex flex-wrap gap-4 text-sm" [disabled]="disabled()">
        <legend class="mb-1 font-medium">Source</legend>
        @for (v of vias; track v.id) {
          <label class="flex items-center gap-1.5">
            <input type="radio" name="via" [checked]="via() === v.id" (change)="via.set(v.id)" />
            {{ v.label }}
          </label>
        }
      </fieldset>

      <label class="flex flex-col gap-1 text-sm">
        <span class="font-medium">Pack id</span>
        <input [class]="input" [value]="packId()" (input)="packId.set(value($event))" [disabled]="disabled()" placeholder="the name its pack.yaml declares" />
      </label>

      @switch (via()) {
        @case ('archive') {
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Archive (.tar.gz or .zip)</span>
            <input type="file" accept=".tar.gz,.tgz,.zip,application/gzip,application/zip" (change)="pick($event)" [disabled]="disabled()" />
            @if (file() && !contentType()) {
              <span class="text-destructive text-xs">Charter takes a .tar.gz or a .zip archive.</span>
            }
          </label>
        }
        @case ('git') {
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Repository URL</span>
            <input [class]="input" [value]="url()" (input)="url.set(value($event))" [disabled]="disabled()" placeholder="https://host/owner/repo.git" />
          </label>
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Ref</span>
            <input [class]="input" [value]="ref()" (input)="ref.set(value($event))" [disabled]="disabled()" placeholder="refs/tags/v1.2.3, or a commit id" />
          </label>
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Commit (optional)</span>
            <input [class]="input" [value]="commit()" (input)="commit.set(value($event))" [disabled]="disabled()" />
          </label>
        }
        @case ('https_archive') {
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Archive URL</span>
            <input [class]="input" [value]="url()" (input)="url.set(value($event))" [disabled]="disabled()" placeholder="https://host/pack.tar.gz" />
          </label>
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">SHA-256 (optional)</span>
            <input [class]="input" [value]="sha256()" (input)="sha256.set(value($event))" [disabled]="disabled()" />
          </label>
        }
        @case ('filesystem') {
          <label class="flex flex-col gap-1 text-sm">
            <span class="font-medium">Path under Charter's filesystem root</span>
            <input [class]="input" [value]="path()" (input)="path.set(value($event))" [disabled]="disabled()" placeholder="my-pack" />
          </label>
        }
      }

      @if (replacing(); as h) {
        <p class="rounded-md border border-caution-border bg-caution-surface p-2 text-sm">
          Charter holds <span class="font-mono">{{ h.pack.packId }}{{ h.pack.version ? ' ' + h.pack.version : '' }}</span>{{ h.pack.registrationState ? ' (' + h.pack.registrationState + ')' : '' }}.
          @if (h.refusedClosure) {
            <span class="block break-words">Charter refuses its closure: {{ h.refusedClosure }}</span>
          }
          @if (h.revision) {
            Registering replaces it whole, if Charter accepts your pack, and only if it is still at revision
            <span class="font-mono break-all">{{ h.revision }}</span>.
          } @else {
            Its revision could not be read, so nothing would be sent.
          }
          @if (h.pack.descriptorPackId) {
            The held pack has descriptor id <span class="font-mono break-all">{{ h.pack.descriptorPackId }}</span>
            (<span class="font-mono">pack_id</span> in its pack.yaml). If your pack has a different one, it is not the same pack.
          }
        </p>
      }
      <div class="flex gap-2">
        <button hlmBtn size="sm" variant="outline" type="button" [disabled]="disabled() || !request(true)" (click)="emit(true)">Preview (dry run)</button>
        <button hlmBtn size="sm" type="button" [disabled]="disabled() || !request(false)" (click)="emit(false)">{{ replacing() ? 'Replace held pack' : 'Register' }}</button>
      </div>
    </div>
  `,
})
export class RegistrationForm {
  readonly disabled = input(false);
  /** What Charter holds, by pack id, to say when a registration replaces a pack. */
  readonly held = input<ReadonlyMap<string, HeldPack> | null>(null);
  /** The registration asked for. Not named `submit`: a native submit event would reach that binding too. */
  readonly register = output<RegistrationRequest>();

  protected readonly input = INPUT;
  protected readonly vias: { id: Via; label: string }[] = [
    { id: 'archive', label: 'Upload an archive' },
    { id: 'git', label: 'Git repository' },
    { id: 'https_archive', label: 'https archive' },
    { id: 'filesystem', label: "Charter's filesystem root" },
  ];
  protected readonly via = signal<Via>('archive');
  protected readonly packId = signal('');
  protected readonly url = signal('');
  protected readonly ref = signal('');
  protected readonly commit = signal('');
  protected readonly sha256 = signal('');
  protected readonly path = signal('');
  protected readonly file = signal<File | null>(null);
  protected readonly replacing = computed(() => this.held()?.get(this.packId().trim()) ?? null);
  protected readonly contentType = computed(() => {
    const f = this.file();
    return f ? archiveContentType(f.name) : null;
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected pick(event: Event): void {
    this.file.set((event.target as HTMLInputElement).files?.[0] ?? null);
  }

  /** The request the form describes, or null while it is incomplete. Charter judges the rest. */
  protected request(dryRun: boolean): RegistrationRequest | null {
    const packId = this.packId().trim();
    if (!packId) return null;
    const via = this.via();
    if (via === 'archive') {
      const file = this.file();
      const type = this.contentType();
      return file && type ? { via: 'archive', packId, archive: file, contentType: type, fileName: file.name, dryRun } : null;
    }
    const source: PackSource = { kind: via, packId };
    if (via === 'git') {
      if (!this.url().trim() || !this.ref().trim()) return null;
      source.url = this.url().trim();
      source.ref = this.ref().trim();
      if (this.commit().trim()) source.commit = this.commit().trim();
    } else if (via === 'https_archive') {
      if (!this.url().trim()) return null;
      source.url = this.url().trim();
      if (this.sha256().trim()) source.sha256 = this.sha256().trim();
    } else {
      if (!this.path().trim()) return null;
      source.path = this.path().trim();
    }
    return { via: 'source', source, dryRun };
  }

  protected emit(dryRun: boolean): void {
    const r = this.request(dryRun);
    if (r) this.register.emit(r);
  }
}
