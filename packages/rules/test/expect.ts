// The few matchers the ported rule tests use, over node:assert: the test bodies stay as they were written.
import assert from "node:assert/strict";
export { describe, it } from "node:test";

const clean = (v: unknown): unknown => {
  if (v instanceof Date || v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(clean);
  return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, clean(x)]));
};
const same = (a: unknown, b: unknown) => {
  try {
    assert.deepStrictEqual(clean(a), clean(b));
    return true;
  } catch {
    return false;
  }
};

function matchers(got: any, not: boolean) {
  const check = (ok: boolean, message: string) => assert.ok(not ? !ok : ok, `${not ? "not: " : ""}${message}`);
  return {
    toBe: (want: unknown) => check(Object.is(got, want), `${JSON.stringify(got)} is not ${JSON.stringify(want)}`),
    toEqual: (want: unknown) => check(same(got, want), `${JSON.stringify(got)} does not equal ${JSON.stringify(want)}`),
    toMatchObject: (want: object) => {
      if (not) return assert.throws(() => assert.partialDeepStrictEqual(got, want));
      assert.partialDeepStrictEqual(got, want);
    },
    toContain: (want: unknown) => check(got.includes(want), `${JSON.stringify(got)} does not contain ${JSON.stringify(want)}`),
    toContainEqual: (want: unknown) => check((got as unknown[]).some((x) => same(x, want)), `${JSON.stringify(got)} holds no ${JSON.stringify(want)}`),
    toHaveLength: (n: number) => check(got.length === n, `length ${got.length}, not ${n}`),
    toMatch: (re: RegExp) => check(re.test(got), `${got} does not match ${re}`),
    toBeGreaterThan: (n: number) => check(got > n, `${got} is not above ${n}`),
    toBeLessThan: (n: number) => check(got < n, `${got} is not under ${n}`),
    toBeDefined: () => check(got !== undefined, "is undefined"),
    toBeNull: () => check(got === null, `${JSON.stringify(got)} is not null`),
    toBeUndefined: () => check(got === undefined, `${JSON.stringify(got)} is not undefined`),
    toThrow: () => check((() => { try { got(); return false; } catch { return true; } })(), "did not throw"),
  };
}

export function expect(got: unknown) {
  return { ...matchers(got, false), not: matchers(got, true) };
}
