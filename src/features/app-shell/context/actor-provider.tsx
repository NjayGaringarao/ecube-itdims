"use client";
import type { ReactNode } from "react";
import type { Actor } from "../lib/actor";
import { ActorContext } from "./actor-context";
export function ActorProvider({
  actor,
  children,
}: {
  actor: Actor;
  children: ReactNode;
}) {
  return (
    <ActorContext.Provider value={actor}>{children}</ActorContext.Provider>
  );
}
