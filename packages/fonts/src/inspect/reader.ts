import { EthiopicError } from "@ethiopic/core";

/** Why a font file couldn't be inspected. */
export type FontParseFailure = "unsupported-format" | "malformed";

/**
 * Thrown by `inspectFont` for data it can't read. `code` is always `INVALID_VALUE`; `reason`
 * tells an unsupported container (collections, or WOFF without a decompressor) from a
 * damaged file.
 */
export class FontParseError extends EthiopicError {
  readonly reason: FontParseFailure;

  constructor(reason: FontParseFailure, message: string, options?: ErrorOptions) {
    super("INVALID_VALUE", message, options);
    this.name = "FontParseError";
    this.reason = reason;
  }
}

/**
 * Big-endian reads over a byte range with a bounds check on every access, so truncated or
 * hostile font data raises `FontParseError` instead of reading out of range.
 */
export class BinaryReader {
  private readonly view: DataView;

  constructor(
    readonly bytes: Uint8Array,
    /** Names the region in error messages: "cmap table". */
    readonly label = "font",
  ) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get length(): number {
    return this.bytes.byteLength;
  }

  private check(offset: number, size: number): void {
    if (!Number.isInteger(offset) || offset < 0 || offset + size > this.bytes.byteLength) {
      throw new FontParseError(
        "malformed",
        `The ${this.label} is truncated: reading ${size} bytes at offset ${offset} of ${this.bytes.byteLength}.`,
      );
    }
  }

  uint8(offset: number): number {
    this.check(offset, 1);
    return this.view.getUint8(offset);
  }

  uint16(offset: number): number {
    this.check(offset, 2);
    return this.view.getUint16(offset);
  }

  int16(offset: number): number {
    this.check(offset, 2);
    return this.view.getInt16(offset);
  }

  uint32(offset: number): number {
    this.check(offset, 4);
    return this.view.getUint32(offset);
  }

  /** A 16.16 fixed-point number. */
  fixed(offset: number): number {
    this.check(offset, 4);
    return this.view.getInt32(offset) / 65536;
  }

  /** Four ASCII bytes as a tag: "cmap", "wght". */
  tag(offset: number): string {
    this.check(offset, 4);
    return String.fromCharCode(...this.bytes.subarray(offset, offset + 4));
  }

  /** A sub-reader over `length` bytes from `offset`; offsets inside it start at 0. */
  slice(offset: number, length: number, label: string): BinaryReader {
    this.check(offset, length);
    return new BinaryReader(this.bytes.subarray(offset, offset + length), label);
  }
}
