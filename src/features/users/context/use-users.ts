"use client";

import { useContext } from "react";
import { UsersContext } from "./users-context";

export function useUsers() {
  const context = useContext(UsersContext);
  if (!context) throw new Error("useUsers must be used within UsersProvider.");
  return context;
}
