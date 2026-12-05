import { useEffect, useState } from 'react';

/** The natural size of a photo once it has loaded (null until then). */
export function usePhotoSize(url: string | null): { w: number; h: number } | null {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    setSize(null);
    if (!url) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => !cancelled && setSize({ w: img.naturalWidth || 4, h: img.naturalHeight || 3 });
    img.onerror = () => !cancelled && setSize({ w: 4, h: 3 });
    img.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);
  return size;
}
