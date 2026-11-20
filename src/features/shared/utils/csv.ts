const dangerousCell = /^[\t\r\n ]*[=+\-@]/;

export const csvCell = (value: string) => {
  const safe = dangerousCell.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const csvDocument = (rows: readonly (readonly string[])[]) =>
  `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
