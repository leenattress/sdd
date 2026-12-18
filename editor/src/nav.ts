import { createContext, useContext } from 'react';
import type { Specs } from './lib/model';

export interface Nav {
  specs: Specs;
  select: (id: string) => void;
}

export const NavContext = createContext<Nav | null>(null);

export function useNav(): Nav {
  const nav = useContext(NavContext);
  if (!nav) throw new Error('useNav must be used inside NavContext.');
  return nav;
}
