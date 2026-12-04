// The one keyboard handler lives in the shell; the screens hear what it decided through these window events.
import type { ShortcutAction } from './shortcuts';

export const SHORTCUT_EVENT = 'vantage:shortcut';
export const HELP_EVENT = 'vantage:help';

export type ShortcutEvent = CustomEvent<ShortcutAction>;
