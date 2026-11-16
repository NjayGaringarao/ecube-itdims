// Only allow lowercase letters, numbers, and underscores. No leading or trailing underscores. No consecutive underscores.
export const usernamePattern = /^[a-z0-9]+(?:[._][a-z0-9]+)*$/;
// At least eight characters, including one non-whitespace character.
export const passwordPattern = /^(?=[\s\S]{8,}$)(?=[\s\S]*\S)[\s\S]*$/;
// UUID format, including operation identifiers.
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
