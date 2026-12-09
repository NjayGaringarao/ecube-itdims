export const auditReasonMaxLength = 1000;

export const normalizeAuditReason = (reason: unknown) => {
  if (typeof reason !== "string") return null;
  const normalized = reason.trim();
  return normalized && normalized.length <= auditReasonMaxLength
    ? normalized
    : null;
};
