import type { ValidationError } from 'class-validator';
export interface ValidationIssue {
  field: string;
  constraint: string;
  message: string;
}
/** Preserve class-validator behavior and field-level messages for unknown custom constraints. */
export function flattenValidationIssues(errors: ValidationError[], prefix = ''): ValidationIssue[] {
  return errors.flatMap((error) => {
    const field = prefix ? `${prefix}.${error.property}` : error.property;
    const current = Object.entries(error.constraints ?? {}).map(([constraint, message]) => ({
      field,
      constraint,
      message,
    }));

    return [...current, ...flattenValidationIssues(error.children ?? [], field)];
  });
}
