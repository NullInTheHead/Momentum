import { useEffect, useState, useRef } from 'react';
import { AuthContext } from './hooks';
import { account, realApi } from '../utils/api';
import { demoUser, demoApi, demoActive, startDemo, endDemo } from '../utils/demo';

export function AuthProvider({ children }) {
  const [demo, setDemo] = useState(demoActive);
  const [user, setUser] = useState(() => (demo ? demoUser : null));
  const [loading, setLoading] = useState(!demo);
  const [notice, setNotice] = useState('');
  const revision = useRef(0);
  useEffect(() => {
    let mounted = true;
    const id = revision.current;
    const valid = () => mounted && id === revision.current;
    if (!demoActive())
      account
        .me()
        .then(({ user }) => {
          if (valid()) setUser(user);
        })
        .catch((e) => {
          if (valid() && e.status !== 401) setNotice(e.message);
        })
        .finally(() => {
          if (valid()) setLoading(false);
        });
    function expired() {
      if (demoActive()) return;
      revision.current++;
      setNotice('Your session ended. Sign in to continue.');
      setUser(null);
    }
    window.addEventListener('session-ended', expired);
    return () => {
      mounted = false;
      window.removeEventListener('session-ended', expired);
    };
  }, []);

  function explore() {
    revision.current++;
    startDemo();
    setDemo(true);
    setUser(demoUser);
    setNotice('');
    setLoading(false);
  }
  async function authenticate(mode, fields) {
    revision.current++;
    setNotice('');
    setLoading(false);
    const { user } = await account.authenticate(mode, fields);
    setUser(user);
  }
  async function leave(deleted = false) {
    if (demo) endDemo();
    else if (!deleted) await account.logout();
    revision.current++;
    setDemo(false);
    setUser(null);
    setNotice('');
  }
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        notice,
        demo,
        explore,
        authenticate,
        leave,
        setUser,
        api: demo ? demoApi : realApi,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
