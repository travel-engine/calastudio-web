/** import() for code loaded on demand, tried once more if the first attempt fails (a phone's connection blips). */
export function loadChunk<T>(load: () => Promise<T>): Promise<T> {
  return load().catch(() => new Promise<void>(r => setTimeout(r, 1000)).then(load))
}
