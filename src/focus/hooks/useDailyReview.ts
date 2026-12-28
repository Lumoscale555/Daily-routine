import { useEffect, useRef, useState } from 'react';
import { focusDay, setDoc, useDoc } from '@/lib/data';
import type { Review } from '../../../shared/focus';

/** Opens by itself at 11 PM, unless today's review is already sent. */
export function useReviewPrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const today = focusDay();
  const submitted = !!useDoc<Review>(`review:${today}`)?.submittedAt;
  const shownFor = useRef('');
  useEffect(() => {
    const t = setInterval(() => {
      const now = new Date();
      if (now.getHours() !== 23 || now.getMinutes() !== 0 || submitted || shownFor.current === today) return;
      shownFor.current = today;
      setIsOpen(true);
    }, 1000);
    return () => clearInterval(t);
  }, [submitted, today]);
  return { isOpen, setIsOpen };
}
export function useDailyReview() {
  const key = `review:${focusDay()}`;
  const saved = useDoc<Review>(key);
  const [review, setReview] = useState<Review>(saved ?? { finished: null, missed: [], improvement: '', submittedAt: null });
  return {
    review,
    update: (part: Partial<Review>) => setReview((r) => ({ ...r, ...part })),
    submit: () => setDoc<Review>(key, () => ({ ...review, submittedAt: new Date().toISOString() })),
  };
}
