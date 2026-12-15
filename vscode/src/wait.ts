// dt-0004 v3: wait for something to become true, checking every `stepMs`, for at most `timeoutMs`.
// Used after stopping the proxy: the task can report its end before the port is free, and a start
// that probes too early finds the old proxy still answering.
export async function waitFor(
  check: () => Promise<boolean>,
  timeoutMs: number,
  stepMs = 250,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<boolean> {
  for (let waited = 0; ; waited += stepMs) {
    if (await check()) return true;
    if (waited >= timeoutMs) return false;
    await sleep(stepMs);
  }
}

// dt-0004 v3: one start, stop or switch at a time. A second click while one runs is ignored,
// so two quick clicks on Start can't start two proxies.
export class OneAtATime {
  private running = false;
  get busy(): boolean {
    return this.running;
  }
  async run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (this.running) return undefined;
    this.running = true;
    try {
      return await fn();
    } finally {
      this.running = false;
    }
  }
}
