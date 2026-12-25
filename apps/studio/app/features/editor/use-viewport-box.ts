import { useEffect, useState } from 'react';

export interface ViewportBox {
  inset: number;
  height: number;
}

export function useViewportBox(): ViewportBox | null {
  const [box, setBox] = useState<ViewportBox | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const read = () => {
      setBox({
        inset: Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)),
        height: Math.round(viewport.height),
      });
    };
    read();
    viewport.addEventListener('resize', read);
    viewport.addEventListener('scroll', read);
    return () => {
      viewport.removeEventListener('resize', read);
      viewport.removeEventListener('scroll', read);
    };
  }, []);

  return box;
}
