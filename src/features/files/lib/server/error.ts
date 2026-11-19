import "server-only";

export const fileError = (error: { code?: string }) => {
  if (error.code === "42501")
    return "Sign in with an active account to continue.";
  
  if (["22023", "22P02", "23514"].includes(error.code ?? ""))
    return "Invalid or expired file details. Select and upload the file again.";
  
  return "The file operation could not be confirmed. Reload before another attempt.";
};
