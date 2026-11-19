import {
  usernamePattern,
  passwordPattern,
  uuidPattern,
} from "@/constants/regex";
import { userRoles, userStatuses } from "../constant/users";
import type { UserInput } from "./contracts";
import type { User } from "./types";
type Issue = { message: string; field?: keyof User | "password" };

export function validateUser(
  input: UserInput,
  creating: boolean,
): Issue | null {
  if (!input || typeof input !== "object")
    return { message: "Invalid user input." };

  if (
    ![
      input.id,
      input.name,
      input.username,
      input.password,
      input.operationId,
    ].every((value) => typeof value === "string")
  ) {
    return { message: "Invalid user input." };
  }

  if (!input.id.trim() || input.id.length > 120)
    return {
      field: "id",
      message: "Enter a user ID of at most 120 characters.",
    };

  if (!input.name.trim() || input.name.length > 120)
    return {
      field: "name",
      message: "Enter a full name of at most 120 characters.",
    };

  if (
    input.username.length > 64 ||
    !usernamePattern.test(input.username.trim().toLowerCase())
  ) {
    return {
      field: "username",
      message:
        "Use letters and numbers separated by single dots or underscores for the username.",
    };
  }

  if (!userRoles.includes(input.role))
    return { field: "role", message: "Select a valid role." };

  if (!userStatuses.includes(input.status))
    return { field: "status", message: "Select a valid status." };

  if (
    (creating || input.password.length > 0) &&
    !passwordPattern.test(input.password)
  ) {
    return {
      field: "password",
      message:
        "Use a password with at least 8 characters and a non-whitespace character.",
    };
  }

  if (!uuidPattern.test(input.operationId)) {
    return { message: "Invalid operation. Reopen the form." };
  }

  return null;
}
