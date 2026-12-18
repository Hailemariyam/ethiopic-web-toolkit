/**
 * Stable error codes. Messages may be reworded between versions; codes may not.
 *
 * - `INVALID_VALUE`: a configuration, layout or other definition failed validation.
 * - `DUPLICATE_ID`: something with the same id is already registered.
 * - `UNKNOWN_ID`: nothing is registered under the requested id.
 */
export type EthiopicErrorCode = "INVALID_VALUE" | "DUPLICATE_ID" | "UNKNOWN_ID";

/** Base class of every error the toolkit throws on purpose. Branch on `code`, not on the message. */
export class EthiopicError extends Error {
  readonly code: EthiopicErrorCode;

  constructor(code: EthiopicErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EthiopicError";
    this.code = code;
  }
}

/** One problem found while validating a value. */
export interface ValidationIssue {
  /** Where the problem is, as a property path such as `keyboard.layout` or `languages[1]`; empty for the value itself. */
  readonly path: string;
  /** What is wrong, written for the developer who passed the value. */
  readonly message: string;
}

/** Thrown when a value fails validation. Lists every issue found, not only the first. */
export class ValidationError extends EthiopicError {
  readonly issues: readonly ValidationIssue[];

  /**
   * @param subject What was validated, for the message: "Keyboard layout \"x\"", "Configuration".
   * @param issues At least one issue.
   */
  constructor(subject: string, issues: readonly ValidationIssue[]) {
    const lines = issues.map((issue) => `  - ${issue.path || "(value)"}: ${issue.message}`);
    super("INVALID_VALUE", `${subject} is invalid:\n${lines.join("\n")}`);
    this.name = "ValidationError";
    this.issues = issues;
  }
}
