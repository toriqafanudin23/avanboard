import { GROUP_LABEL, SHORTCUT_LIST, type ShortcutGroup } from '../../tools';
import { Dialog } from './Dialog';

const GROUPS: readonly ShortcutGroup[] = ['alat', 'tampilan', 'aksi'];

export interface ShortcutHelpProps {
  open: boolean;
  onClose: () => void;
}

/** Daftar pintasan papan ketik, dibaca dari SHORTCUT_LIST (satu-satunya sumber). */
export function ShortcutHelp({ open, onClose }: ShortcutHelpProps) {
  return (
    <Dialog open={open} title="Pintasan papan ketik" onClose={onClose} className="max-w-lg">
      <div className="flex flex-col gap-4">
        {GROUPS.map((group) => (
          <section key={group} aria-label={GROUP_LABEL[group]} className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-ink-muted">{GROUP_LABEL[group]}</h3>
            <ul className="flex flex-col gap-1">
              {SHORTCUT_LIST.filter((entry) => entry.grup === group).map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-3 text-sm text-ink">
                  <span>{entry.aksi}</span>
                  <kbd className="shrink-0 rounded-pill border border-line bg-chip px-2 py-0.5 text-ink-muted">
                    {entry.tampil}
                  </kbd>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
