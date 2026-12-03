// The exact convolution of two lists of integers: the product of two polynomials with integer coefficients.

/**
 * This function gives the convolution of `a` and `b`: the item `i` of the result is the sum of `a[j]·b[i − j]`. When
 * each list holds the coefficients of a polynomial, the lowest degree first, the result holds the coefficients of
 * the product. The result has `a.length + b.length − 1` items, or no item when a list is empty.
 *
 * The method is the schoolbook product, which is exact on bigint. Its time grows with `a.length·b.length`. The
 * roadmap item A34 adds a number-theoretic transform for long lists.
 */
export function convolve(a: readonly bigint[], b: readonly bigint[]): bigint[] {
  if (a.length === 0 || b.length === 0) return [];
  const result = new Array<bigint>(a.length + b.length - 1).fill(0n);
  for (const [i, left] of a.entries()) {
    if (left === 0n) continue;
    for (const [j, right] of b.entries()) result[i + j] = (result[i + j] ?? 0n) + left * right;
  }
  return result;
}
