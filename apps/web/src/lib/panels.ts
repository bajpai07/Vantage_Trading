// Alt+1..9: move focus to the numbered panel of the screen. At 1100 px and below the terminal shows one panel at a
// time, so a hidden panel's tab is pressed first.
const panels = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('main .pn')];

const numberOf = (panel: HTMLElement): string =>
  panel.querySelector(':scope > .ph > .ph-n')?.textContent?.trim() ?? '';

/** The panels of the screen on show, by number, with their titles. */
export function listPanels(): { n: string; title: string }[] {
  return panels()
    .map((p) => ({
      n: numberOf(p),
      title: p.querySelector(':scope > .ph > h2')?.textContent?.trim() ?? '',
    }))
    .filter((p) => p.n !== '')
    .sort((a, b) => a.n.localeCompare(b.n));
}

export function focusPanel(n: number): boolean {
  const panel = panels().find((p) => numberOf(p) === String(n));
  if (panel === undefined) return false;
  const pane = panel.dataset.pane;
  if (pane !== undefined && panel.offsetParent === null) {
    // the short-window blotter (M13 S7) and the narrow terminal each have their own tab for it; the one that is not on show does no harm
    document.querySelector<HTMLElement>(`[data-testid="blotter-tab-${pane}"]`)?.click();
    document.querySelector<HTMLElement>(`[data-testid="pane-tab-${pane}"]`)?.click();
  }
  requestAnimationFrame(() => {
    panel.focus();
    panel.scrollIntoView({ block: 'nearest' });
  });
  return true;
}
