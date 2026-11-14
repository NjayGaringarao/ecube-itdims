'use client';
import { createContext } from 'react';
import type { Actor } from '../lib/actor';
export const ActorContext = createContext<Actor | null>(null);
