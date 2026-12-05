import { useSyncExternalStore } from 'react';
import { AppShell } from '../ui/AppShell';
import { Katalog } from '../ui/Katalog';

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

const getHash = () => window.location.hash;
const getServerHash = () => '';

export function App() {
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);
  return (
    <AppShell>
      {hash === '#/katalog' ? <Katalog /> : <h1 className="text-xl font-semibold">Papan Tulis</h1>}
    </AppShell>
  );
}
