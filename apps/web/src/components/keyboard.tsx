'use client';

// The ONE keyboard handler of the signed-in terminal (M13 S4), with the two dialogs it opens. It acts only on keys whose
// target is the page itself or something inside the shell, never while the user types, and only ever changes what is on
// screen: no shortcut can place, confirm or cancel an order.
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';
import { DEFAULT_CHART } from '../lib/command';
import { claimKeyHint } from '../lib/key-hint';
import type { HintKey } from '../lib/key-hint';
import { focusPanel } from '../lib/panels';
import { HELP_EVENT, SHORTCUT_EVENT } from '../lib/shortcut-events';
import {
  browserStorageOrNull,
  loadShortcutsEnabled,
  resolveShortcut,
  saveShortcutsEnabled,
} from '../lib/shortcuts';
import type { FunctionKey } from '../lib/shortcuts';
import { SettingsDialog } from './settings-dialog';
import { ShortcutsHelp } from './shortcuts-help';

export const MARKETS_HREF = '/portfolio#markets';

// kept outside the component: F3 and F5 can move to a screen with its own shell, and the hint goes with the user
let pendingHint: string | null = null;
const HINT_MS = 12_000;

export function useKeyboard(shell: RefObject<HTMLElement | null>) {
  const router = useRouter();
  const pathname = usePathname();
  const [dialog, setDialog] = useState<'help' | 'settings' | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [hint, setHint] = useState<string | null>(null);
  useEffect(() => setHint(pendingHint), []);
  const dismissHint = useCallback((): void => {
    pendingHint = null;
    setHint(null);
  }, []);
  useEffect(() => {
    if (hint === null) return;
    const t = setTimeout(dismissHint, HINT_MS);
    return () => clearTimeout(t);
  }, [hint, dismissHint]);
  useEffect(() => setEnabled(loadShortcutsEnabled(browserStorageOrNull())), []);

  const change = useCallback((on: boolean): void => {
    setEnabled(on);
    saveShortcutsEnabled(browserStorageOrNull(), on);
  }, []);
  const openHelp = useCallback(() => setDialog('help'), []);
  const openSettings = useCallback(() => setDialog('settings'), []);
  const close = useCallback(() => setDialog(null), []);

  useEffect(() => {
    window.addEventListener(HELP_EVENT, openHelp);
    return () => window.removeEventListener(HELP_EVENT, openHelp);
  }, [openHelp]);

  // a layout effect: the keys work as soon as the shell is on screen
  useLayoutEffect(() => {
    const fkey = (key: FunctionKey): void => {
      if (key === 'F1') openHelp();
      else if (key === 'F9') openSettings();
      else if (key === 'F2') router.push(MARKETS_HREF);
      else if (key === 'F3')
        router.push(pathname.startsWith('/instruments/') ? pathname : DEFAULT_CHART);
      else router.push(key === 'F4' ? '/orders' : key === 'F5' ? '/portfolio' : '/ledger');
    };
    const offerHint = (key: HintKey): void => {
      const text = claimKeyHint(key, browserStorageOrNull());
      if (text === null) return;
      pendingHint = text;
      setHint(text);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target !== null && target !== document.body && shell.current?.contains(target) !== true)
        return;
      const action = resolveShortcut(e, target, {
        enabled,
        dialogOpen: document.querySelector('dialog[open], [aria-modal="true"]') !== null,
      });
      if (action === null) return;
      if (action.type === 'fkey' && (action.key === 'F3' || action.key === 'F5'))
        offerHint(action.key);
      else if (action.type === 'command' && e.key !== '/') offerHint('Ctrl+K');
      if (action.type === 'help') openHelp();
      else if (action.type === 'fkey') fkey(action.key);
      else if (action.type === 'panel') {
        if (!focusPanel(action.n)) return;
      } else {
        const event = new CustomEvent(SHORTCUT_EVENT, { detail: action, cancelable: true });
        // a screen that acts on it cancels the event; otherwise the key stays the browser's
        if (window.dispatchEvent(event)) return;
      }
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled, openHelp, openSettings, pathname, router, shell]);

  const dialogs = (
    <>
      <ShortcutsHelp
        open={dialog === 'help'}
        onClose={close}
        enabled={enabled}
        onEnabledChange={change}
      />
      <SettingsDialog
        open={dialog === 'settings'}
        onClose={close}
        shortcutsOn={enabled}
        onShortcutsChange={change}
      />
    </>
  );
  return { openHelp, openSettings, dialogs, hint, dismissHint };
}
