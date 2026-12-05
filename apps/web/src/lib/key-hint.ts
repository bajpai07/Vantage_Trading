// The one-time hint for the first press of a key the browser also uses (F3, F5, Ctrl+K). Shown once per browser.
export type HintKey = 'F3' | 'F5' | 'Ctrl+K';

export const KEY_HINT_STORAGE = 'vantage.keyhint.v1';

export const KEY_HINTS: Readonly<Record<HintKey, string>> = {
  F5: 'F5 opens Portfolio. Use Ctrl+R to reload.',
  F3: 'F3 opens Chart. Turn shortcuts off in Settings (F9) to give it back to the browser.',
  'Ctrl+K':
    'Ctrl+K goes to the command line. Turn shortcuts off in Settings (F9) to give it back to the browser.',
};

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;

let claimed = false; // still once per page load when storage is blocked

/** The hint to show for this press, or null when one has been shown before. Marks it as shown. */
export function claimKeyHint(key: HintKey, storage: Store): string | null {
  if (claimed) return null;
  claimed = true;
  try {
    if (storage?.getItem(KEY_HINT_STORAGE) === 'shown') return null;
    storage?.setItem(KEY_HINT_STORAGE, 'shown');
  } catch {
    // blocked: the hint is shown for this page load
  }
  return KEY_HINTS[key];
}

/** For tests only. */
export function resetKeyHint(): void {
  claimed = false;
}
