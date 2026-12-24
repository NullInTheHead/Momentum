import { createContext, useState, useEffect, useRef, useContext, useCallback } from 'react';

export const AuthContext = createContext(null);
export const ToastContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const useToast = () => useContext(ToastContext);

// Ignore stale responses when routes change or a new read supersedes an older one.
export function useLoad(load) {
  const [result, set] = useState({});
  const [stamp, bump] = useState(0);
  useEffect(() => {
    let current = true;
    Promise.resolve()
      .then(load)
      .then(
        (data) => {
          if (current) set({ load, stamp, data });
        },
        (error) => {
          if (current) set({ load, stamp, error: error.message });
        },
      );
    return () => {
      current = false;
    };
  }, [load, stamp]);
  const refresh = useCallback(() => bump((x) => x + 1), []);
  return {
    data: result.load === load ? result.data : null,
    error: result.load === load && stamp === result.stamp ? result.error : null,
    pending: result.load !== load || stamp !== result.stamp,
    refresh,
  };
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const notify = useToast();
  async function run(work, success) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      if (success) notify(success);
      return true;
    } catch (e) {
      setError(e.message || 'Could not save your changes.');
      return false;
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return { busy, error, run, clear: () => setError('') };
}
