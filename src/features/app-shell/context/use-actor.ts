"use client";
import { useContext } from "react";
import { ActorContext } from "./actor-context";
export function useActor() {
  const actor = useContext(ActorContext);
  if (!actor) throw new Error("useActor requires ActorProvider");
  return actor;
}
