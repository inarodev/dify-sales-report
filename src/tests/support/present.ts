import assert from "node:assert/strict";

/** あるはずの値。なければ、その場でテストを失敗させる */
export function present<T>(value: T): NonNullable<T> {
  assert.ok(value !== null && value !== undefined, "あるはずの値がない");
  return value;
}
