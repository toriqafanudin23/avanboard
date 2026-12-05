import { useSyncExternalStore } from 'react';
import { AppShell } from '../ui/AppShell';
import { Kanvas } from '../ui/Kanvas';
import { Katalog } from '../ui/Katalog';
import { Penyetel } from '../ui/Penyetel';

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => {
    window.removeEventListener('hashchange', onChange);
  };
}

const getHash = () => window.location.hash;
const getServerHash = () => '';

const TAUTAN =
  'inline-flex h-control-phone items-center rounded-pill px-5 wide:h-control-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function App() {
  const hash = useSyncExternalStore(subscribeHash, getHash, getServerHash);

  if (hash === '#/kanvas') {
    return (
      <AppShell penuh>
        <Kanvas />
      </AppShell>
    );
  }

  return (
    <AppShell>
      {hash === '#/katalog' ? (
        <Katalog />
      ) : hash === '#/penyetel' ? (
        <Penyetel />
      ) : (
        <div className="flex flex-col gap-4">
          <h1 className="text-xl font-semibold">Papan Tulis</h1>
          <nav className="flex flex-wrap gap-2">
            <a href="#/kanvas" className={`${TAUTAN} bg-accent text-surface`}>
              Buka kanvas
            </a>
            <a href="#/penyetel" className={`${TAUTAN} bg-chip text-ink`}>
              Penyetel filter
            </a>
            <a href="#/katalog" className={`${TAUTAN} bg-chip text-ink`}>
              Katalog
            </a>
          </nav>
        </div>
      )}
    </AppShell>
  );
}
