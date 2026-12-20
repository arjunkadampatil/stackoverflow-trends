import { useEffect } from 'react';

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Stack Overflow Tag Trends`;
  }, [title]);
}
