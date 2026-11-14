import { inspect } from 'node:util';

/**
 * Secret wrapper that prevents accidental exposure in logs, JSON serialization,
 * or console outputs.
 */
export class Secret<T = string> {
  private readonly _value: T;

  constructor(value: T) {
    this._value = value;
  }

  /**
   * Safely unwraps the underlying secret value.
   * Use strictly where the secret is needed (e.g. database auth, hashing).
   */
  unwrap(): T {
    return this._value;
  }

  toString(): string {
    return '[REDACTED]';
  }

  toLocaleString(): string {
    return '[REDACTED]';
  }

  toJSON(): string {
    return '[REDACTED]';
  }

  [inspect.custom](): string {
    return '[REDACTED]';
  }
}

/**
 * Helper to wrap sensitive strings in a Secret instance.
 */
export function wrapSecret<T = string>(val: T): Secret<T> {
  return new Secret<T>(val);
}
