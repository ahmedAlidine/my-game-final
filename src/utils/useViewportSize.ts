import { useEffect, useState } from 'react';
import { ViewportDimensions } from './controlLayout';

export function useViewportSize(): ViewportDimensions {
  const [size, setSize] = useState<ViewportDimensions>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    const update = () => {
      setSize((prev) => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (prev.width === w && prev.height === h) return prev;
        return { width: w, height: h };
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return size;
}
