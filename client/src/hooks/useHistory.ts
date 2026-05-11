import { useState, useRef, useCallback } from 'react';

type Updater<T> = T | ((prev: T) => T);
type SetOpts = { skipHistory?: boolean };

export function useHistory<T>(initial: T) {
  const [state, setState] = useState<T>(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const skipNext = useRef(false);

  const set = useCallback((updater: Updater<T>, opts: SetOpts = {}) => {
    setState(prev => {
      const next = typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;
      if (next === prev) return prev;
      if (!opts.skipHistory && !skipNext.current) {
        past.current.push(prev);
        if (past.current.length > 80) past.current.shift();
        future.current = [];
      }
      skipNext.current = false;
      return next;
    });
  }, []);

  const undo = useCallback(() => {
    if (!past.current.length) return;
    setState(prev => {
      future.current.push(prev);
      const next = past.current.pop()!;
      skipNext.current = true;
      return next;
    });
  }, []);

  const redo = useCallback(() => {
    if (!future.current.length) return;
    setState(prev => {
      past.current.push(prev);
      const next = future.current.pop()!;
      skipNext.current = true;
      return next;
    });
  }, []);

  const canUndo = () => past.current.length > 0;
  const canRedo = () => future.current.length > 0;

  return [state, set, undo, redo, canUndo, canRedo] as const;
}
