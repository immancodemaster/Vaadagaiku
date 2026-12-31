import { useEffect, useRef } from 'react';

type Sheet = { id: number; close: () => void; leaving?: ReturnType<typeof setTimeout> };

let nextId = 1;
const open: Sheet[] = []; // last one is on top
let skipPops = 0; // Back steps we caused ourselves when a sheet was closed with its X button

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (skipPops > 0) { skipPops -= 1; return; }
    open.pop()?.close();
  });
}

/**
 * Makes the phone's Back button close this pop-up instead of leaving the page.
 * Opening adds a history step; Back uses it up. If the pop-up is closed any other way, the step is removed.
 */
export function useBackToClose(onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const sheetRef = useRef<Sheet | null>(null);

  useEffect(() => {
    if (sheetRef.current?.leaving) {
      // React's development double-mount: still the same pop-up.
      clearTimeout(sheetRef.current.leaving);
      sheetRef.current.leaving = undefined;
    } else {
      const sheet: Sheet = { id: nextId++, close: () => closeRef.current() };
      sheetRef.current = sheet;
      open.push(sheet);
      // Keep Next's own router state, or it reloads the page on Back.
      window.history.pushState({ ...window.history.state, vgSheet: sheet.id }, '');
    }
    const sheet = sheetRef.current!;
    return () => {
      sheet.leaving = setTimeout(() => {
        const i = open.indexOf(sheet);
        if (i === -1) return; // closed by Back
        open.splice(i, 1);
        // Only if our step is still the current one (not after moving on to another page, e.g. login).
        if (window.history.state?.vgSheet === sheet.id) { skipPops += 1; window.history.back(); }
      }, 0);
    };
  }, []);
}
