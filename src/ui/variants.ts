/**
 * Helper varian ringan untuk menyusun kelas utilitas Tailwind berbasis token
 * tanpa berkas CSS tambahan.
 */
export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function createVariants<V extends Record<string, Record<string, string>>>(
  base: string,
  variants: V,
) {
  return (selected: { [K in keyof V]?: keyof V[K] }, extra?: string): string => {
    const classes = [base];
    for (const key of Object.keys(variants) as (keyof V)[]) {
      const choice = selected[key];
      if (choice !== undefined) {
        const cls = variants[key]?.[choice as string];
        if (cls) classes.push(cls);
      }
    }
    if (extra) classes.push(extra);
    return classes.join(' ');
  };
}

export const iconButtonVariants = createVariants(
  'inline-flex items-center justify-center rounded-pill transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:text-placeholder',
  {
    tone: {
      default: 'text-ink hover:bg-chip',
      active: 'bg-accent-soft text-accent font-medium',
      primary: 'bg-accent text-surface disabled:bg-chip disabled:text-placeholder',
    },
    size: {
      control: 'h-control-phone min-w-control-phone px-2 wide:h-control-wide wide:min-w-control-wide',
      compact: 'h-control-phone px-3 text-sm wide:h-control-wide',
    },
  },
);
