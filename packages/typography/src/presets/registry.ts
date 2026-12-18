import type { Registry, RegistryOptions, ValidationIssue } from "@ethiopic/core";
import {
  createRegistry,
  describeValue,
  isIdentifier,
  isNonEmptyString,
  isPlainObject,
  unknownKeyIssues,
} from "@ethiopic/core";

import { validateTypographyOptions } from "../configuration/validate.js";
import type { TypographyPreset } from "../types.js";
import { TYPOGRAPHY_PRESETS } from "./presets.js";

/** Returns every problem with a typography preset; an empty list means it is valid. */
export function validateTypographyPreset(value: unknown): ValidationIssue[] {
  if (!isPlainObject(value)) {
    return [{ path: "", message: `must be an object, got ${describeValue(value)}` }];
  }
  const issues: ValidationIssue[] = unknownKeyIssues(value, [
    "id",
    "name",
    "description",
    "options",
    "rationale",
  ]);
  if (!isIdentifier(value.id)) {
    issues.push({
      path: "id",
      message: `must be a kebab-case id such as "my-preset", got ${describeValue(value.id)}`,
    });
  }
  if (!isNonEmptyString(value.name))
    issues.push({ path: "name", message: "must be a non-empty string" });
  if (!isNonEmptyString(value.description)) {
    issues.push({ path: "description", message: "must be a non-empty string" });
  }
  if (!Array.isArray(value.rationale) || !value.rationale.every(isNonEmptyString)) {
    issues.push({ path: "rationale", message: "must be an array of non-empty strings" });
  }
  for (const issue of validateTypographyOptions(value.options, { preset: true })) {
    issues.push({ path: issue.path ? `options.${issue.path}` : "options", message: issue.message });
  }
  return issues;
}

export interface PresetRegistryOptions {
  /** Start with the six built-in presets. Default true. */
  readonly builtIns?: boolean;
  readonly onListenerError?: RegistryOptions<TypographyPreset>["onListenerError"];
}

/** Creates a typography preset registry, holding the built-in presets unless `builtIns` is false. */
export function createPresetRegistry(
  options: PresetRegistryOptions = {},
): Registry<TypographyPreset> {
  return createRegistry<TypographyPreset>({
    kind: "typography preset",
    validate: validateTypographyPreset,
    items: options.builtIns === false ? [] : TYPOGRAPHY_PRESETS,
    ...(options.onListenerError ? { onListenerError: options.onListenerError } : {}),
  });
}

let sharedPresets: Registry<TypographyPreset> | undefined;

/**
 * The shared preset registry, created with the built-ins on first use. Presets registered here
 * can be named in `createTypography({ preset })` anywhere in the application.
 */
export function getPresetRegistry(): Registry<TypographyPreset> {
  sharedPresets ??= createPresetRegistry();
  return sharedPresets;
}
