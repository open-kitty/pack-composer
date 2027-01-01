import { FixtureCharterPort } from './fixture-charter-port';

/** A port whose answers wait, from `hold` on, until the test lets them go. */
export class HeldCharterPort extends FixtureCharterPort {
  private waiting: { method: string; answer: () => void }[] | null = null;

  hold(): void {
    this.waiting = [];
  }
  /** Lets the answers of one method go; without a method, all of them and those still to come. */
  release(method?: string): void {
    const waiting = this.waiting ?? [];
    this.waiting = method === undefined ? null : waiting.filter((w) => w.method !== method);
    for (const w of waiting) if (method === undefined || w.method === method) w.answer();
  }
  count(method: string): number {
    return this.calls.filter((c) => c.method === method).length;
  }
  /** Reads since `calls` was last cleared, by method. */
  counts(): Record<string, number> {
    return Object.fromEntries(
      [...new Set(this.calls.map((c) => c.method))].map((m) => [m, this.count(m)]),
    );
  }

  private later<T>(method: string, answer: Promise<T>): Promise<T> {
    if (!this.waiting) return answer;
    return new Promise((resolve) => this.waiting!.push({ method, answer: () => resolve(answer) }));
  }
  override offering() {
    return this.later('offering', super.offering());
  }
  override effectiveGraph(...args: Parameters<FixtureCharterPort['effectiveGraph']>) {
    return this.later('effectiveGraph', super.effectiveGraph(...args));
  }
  override effectiveArtifacts(...args: Parameters<FixtureCharterPort['effectiveArtifacts']>) {
    return this.later('effectiveArtifacts', super.effectiveArtifacts(...args));
  }
  override effectiveArtifact(...args: Parameters<FixtureCharterPort['effectiveArtifact']>) {
    return this.later('effectiveArtifact', super.effectiveArtifact(...args));
  }
  override packArtifact(...args: Parameters<FixtureCharterPort['packArtifact']>) {
    return this.later('packArtifact', super.packArtifact(...args));
  }
}
