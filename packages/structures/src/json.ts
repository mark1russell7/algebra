/**
 * The parts that the codecs of this package share. These are the two results of a decoder, and the codec of the values
 * that are JSON with no change.
 *
 * @packageDocumentation
 */
import type { Carrier, Codec, CodecLaw, Decoded, Json } from "./structure.ts";

/** The claims of a codec. */
export const CODEC_CLAIMS: Readonly<Record<CodecLaw, true>> = { encodesToJson: true, decodesBack: true, refusesForeign: true };

/** This function gives the result of a decoder that found a value. */
export const decoded = <T>(value: T): Decoded<T> => ({ tag: "ok", value });

/** This function gives the result of a decoder that refuses its input. */
export const refused = (error: string): Decoded<never> => ({ tag: "err", error });

/** This function makes the codec of a carrier whose values are JSON with no change, for example the booleans. */
export const plainCodec = <T extends Json>(carrier: Carrier<T>, foreign: readonly unknown[]): Codec<T> => ({
  level: "codec",
  name: `${carrier.name} as JSON`,
  carrier,
  encode: { name: "encode", symbol: "encode", arity: 1, apply: (value) => value },
  decode: {
    name: "decode",
    symbol: "decode",
    arity: 1,
    apply: (json) => (carrier.contains(json as T) ? decoded(json as T) : refused(`not a member of ${carrier.name}: ${carrier.description}`)),
  },
  foreign,
  claims: CODEC_CLAIMS,
});
