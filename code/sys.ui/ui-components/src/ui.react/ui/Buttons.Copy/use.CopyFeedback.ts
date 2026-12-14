import { useLayoutEffect, useRef, useState } from 'react';
import { D, type t, Time } from './common.ts';

type Feedback = { readonly id: number; readonly message: 'Copied' | 'Copy failed' };

/** Only the mounted action may publish or clear its feedback. */
export function useCopyFeedback(onCopy?: t.CopyButton.OnCopy, options: { delay?: t.Msecs } = {}) {
  const { delay = D.feedbackDelay } = options;
  const [feedback, setFeedback] = useState<Feedback>();
  const lastRequest = useRef(0);
  const pending = useRef<number>(undefined);
  const timer = useRef<t.Cancellable>(undefined);

  useLayoutEffect(() => () => {
    pending.current = undefined;
    timer.current?.cancel();
  }, []);

  const activate: t.CopyButton.OnCopy = async (event) => {
    if (!onCopy || pending.current) return;
    const request = ++lastRequest.current;
    pending.current = request;
    timer.current?.cancel();
    setFeedback(undefined);
    let message: Feedback['message'];
    try {
      await onCopy(event);
      message = 'Copied';
    } catch {
      message = 'Copy failed';
    }
    if (pending.current !== request) return;
    pending.current = undefined;
    setFeedback({ id: request, message });
    timer.current = Time.delay(delay, () => setFeedback(undefined));
  };

  return { activate, feedback };
}
