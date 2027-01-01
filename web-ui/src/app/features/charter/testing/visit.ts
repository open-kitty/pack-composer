import { Location } from '@angular/common';
import { ApplicationRef, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  NavigationEnd,
  Router,
  RouterOutlet,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideSpartanHlm } from '@spartan-ng/helm/utils';
import { filter, firstValueFrom } from 'rxjs';

import { CHARTER_ROUTES } from '../charter.routes';
import { CharterPort } from '../data-access/charter-port';
import { HeldCharterPort } from './held-charter-port';
import { text } from './text';

/**
 * The pages stand in a shell, as in the application: on the first load of the
 * document it is made first, and the page only after the navigation has ended.
 */
@Component({ selector: 'app-test-shell', imports: [RouterOutlet], template: `<router-outlet />` })
class Shell {}

/** The application's routes, driven as a person does: by links, buttons and Back. For tests only. */
export class Visit {
  private readonly router = TestBed.inject(Router);
  readonly location = TestBed.inject(Location);

  constructor(
    private readonly harness: RouterTestingHarness,
    readonly port: HeldCharterPort,
  ) {}

  /** Until nothing is read any more. */
  settled = () => TestBed.inject(ApplicationRef).whenStable();
  /** Until all that is not held back has arrived. */
  async arrived(): Promise<void> {
    for (let i = 0; i < 30; i++) {
      TestBed.tick();
      await Promise.resolve();
    }
  }
  /** Settles, unless the port holds answers back. */
  private async rest(held: boolean): Promise<void> {
    await (held ? this.arrived() : this.settled());
  }

  get page(): HTMLElement {
    return this.harness.routeNativeElement!;
  }
  get text(): string {
    return text(this.page);
  }
  get h1(): HTMLElement {
    return this.page.querySelector('h1')!;
  }
  named(selector: string, name: string): HTMLElement | undefined {
    return [...this.page.querySelectorAll<HTMLElement>(selector)].find((el) => text(el) === name);
  }
  link = (name: string) => this.named('a', name);
  button = (name: string) => this.named('button', name) as HTMLButtonElement | undefined;

  async go(url: string, held = false): Promise<void> {
    await this.harness.navigateByUrl(url);
    await this.rest(held);
  }
  private async navigated(start: () => void, held: boolean): Promise<void> {
    const end = firstValueFrom(
      this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
    );
    start();
    await end;
    await this.rest(held);
  }
  follow(name: string, held = false): Promise<void> {
    const link = this.link(name);
    if (!link) throw new Error(`no link "${name}" in: ${this.text}`);
    link.focus();
    return this.navigated(() => link.click(), held);
  }
  back = (held = false) => this.navigated(() => this.location.back(), held);
  async press(name: string, held = false): Promise<void> {
    const button = this.button(name);
    if (!button) throw new Error(`no button "${name}" in: ${this.text}`);
    button.focus();
    button.click();
    await this.rest(held);
  }
}

type Kind<V extends Visit> = new (harness: RouterTestingHarness, port: HeldCharterPort) => V;

/** Loads the document at this address. */
export async function startVisit<V extends Visit>(
  kind: Kind<V>,
  first: string,
  port = new HeldCharterPort(),
): Promise<V> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(
        [{ path: '', component: Shell, children: CHARTER_ROUTES }],
        withComponentInputBinding(),
      ),
      provideSpartanHlm(),
      { provide: CharterPort, useValue: port },
    ],
  });
  const harness = await RouterTestingHarness.create();
  // The harness does not listen to the browser's history by itself.
  TestBed.inject(Router).setUpLocationChangeListener();
  const visit = new kind(harness, port);
  await visit.go(first);
  return visit;
}

/** Comes from another page, so that what follows is not the first load of the document. */
export async function openVisit<V extends Visit>(
  kind: Kind<V>,
  url: string,
  port?: HeldCharterPort,
): Promise<V> {
  const visit = await startVisit(kind, '/activations', port);
  await visit.go(url);
  return visit;
}
