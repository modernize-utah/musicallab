/**
 * Builds a stand-in for a service or repository. Methods you pass are used as given; any other
 * method throws when called, so a test fails loudly instead of reading `undefined`.
 */
export function fake<T extends object>(name: string, methods: Partial<T> = {}): T {
  return new Proxy(methods as T, {
    get(target, property, receiver) {
      if (property in target) return Reflect.get(target, property, receiver);
      if (typeof property === "symbol" || property === "then" || property === "toJSON") return undefined;
      return () => {
        throw new Error(`${name}.${property} is not stubbed in this test`);
      };
    },
  });
}

/**
 * A service method that only answers its owning tenant, the way the real services behave under RLS.
 * Any other tenant gets `null`, which routes report as 404.
 */
export function ownedBy<Result>(tenantId: string, result: Result) {
  return jest.fn(async (actor: { tenantId: string | null }) => (actor.tenantId === tenantId ? result : null));
}

/** An in-memory table for fake repositories. */
export function memoryTable<Row extends { id: string }>(rows: Row[] = []) {
  const data = [...rows];
  return {
    rows: data,
    find: (id: string) => data.find((row) => row.id === id) ?? null,
    where: (predicate: (row: Row) => boolean) => data.filter(predicate),
    upsert(row: Row) {
      const index = data.findIndex((existing) => existing.id === row.id);
      if (index >= 0) data[index] = row;
      else data.push(row);
      return row;
    },
    remove(id: string) {
      const index = data.findIndex((row) => row.id === id);
      if (index >= 0) data.splice(index, 1);
    },
  };
}
