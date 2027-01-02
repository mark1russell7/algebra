// The count of bits of an integer, and the floor of an integer root.

/**
 * This function gives the count of bits of a value that is not negative. The count for 0 is 0. The function reads the
 * hexadecimal text, so its time is linear in the count of bits.
 */
export function bitLength(value: bigint): number {
  if (value < 0n) throw new RangeError("bitLength needs a value of 0 or more");
  if (value === 0n) return 0;
  const text = value.toString(16);
  return (text.length - 1) * 4 + 32 - Math.clz32(Number.parseInt(text[0] as string, 16));
}

/** The relative margin of the estimate of a root. It is larger than the error of the few float steps of `rootStart`. */
const MARGIN = 2 ** -46;

/**
 * This function gives an integer that is not less than the real `k`-th root of `n`, and that is close to it. It is the
 * first value of the Newton search. The estimate is `2^(log2(n) / k)` from the top 53 bits of `n`, and each step rounds
 * up. Its relative distance from the root is less than `2^-26` for a value of up to a million bits, plus 1 for a small root.
 *
 * @param n - A value that is not less than `1n`.
 * @param k - An integer index of 1 or more.
 */
export function rootStart(n: bigint, k: number): bigint {
  const drop = Math.max(0, bitLength(n) - 53);
  // n is less than (top + 1) × 2^drop
  const exponent = ((Math.log2(Number(n >> BigInt(drop)) + 1) + drop) / k) * (1 + MARGIN) + MARGIN;
  const whole = Math.floor(exponent);
  const mantissa = BigInt(Math.ceil(2 ** (exponent - whole) * 2 ** 52));
  return whole >= 52 ? mantissa << BigInt(whole - 52) : (mantissa >> BigInt(52 - whole)) + 1n;
}

/**
 * This function gives the floor of the `k`-th root of `n`: the largest integer `r` with `r^k <= n`. The result is
 * exact. The search starts a little above the root, from a float estimate, and the Newton steps go down to the root.
 * So the count of steps is small for each index.
 *
 * @param n - A value that is not less than `0n`.
 * @param k - An integer index of 1 or more.
 * @throws RangeError when `n` is less than `0n`, or when `k` is not an integer of 1 or more.
 */
export function integerRoot(n: bigint, k: number): bigint {
  if (!Number.isInteger(k) || k < 1) throw new RangeError(`not an index of a root: ${k}`);
  if (n < 0n) throw new RangeError("integerRoot needs a value of 0 or more");
  if (n < 2n || k === 1) return n;
  // n is less than 2^bits, so the root is less than 2. This also keeps a very large index away from the powers.
  if (k >= bitLength(n)) return 1n;
  const K = BigInt(k);
  let x = rootStart(n, k);
  for (;;) {
    // from above, each Newton step goes down and stays at the floor of the root or above it
    const y = ((K - 1n) * x + n / x ** (K - 1n)) / K;
    if (y >= x) return x;
    x = y;
  }
}
