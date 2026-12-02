'use client';

// The wall clock of the top bar, in India time. Filled in after the first render, so the server and the browser never
// disagree about the time.
import { useEffect, useState } from 'react';

const FORMAT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function istText(now: Date): string {
  const part = Object.fromEntries(FORMAT.formatToParts(now).map((p) => [p.type, p.value]));
  return `${part.day ?? ''} ${(part.month ?? '').toUpperCase().slice(0, 3)} ${part.year ?? ''}  ${part.hour ?? ''}:${part.minute ?? ''}:${part.second ?? ''} IST`;
}

export function IstClock() {
  const [text, setText] = useState('');
  useEffect(() => {
    const tick = (): void => setText(istText(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span data-testid="ist-clock" className="min-w-[200px] whitespace-pre text-right text-text-2">
      {text}
    </span>
  );
}
