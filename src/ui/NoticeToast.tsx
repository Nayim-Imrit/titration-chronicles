import { useEffect } from 'react';
import { useSimulation } from '../simulation/store';

export function NoticeToast() {
  const notice = useSimulation((state) => state.notice);
  const noticeKind = useSimulation((state) => state.noticeKind);
  const dismissNotice = useSimulation((state) => state.dismissNotice);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(dismissNotice, 8000);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice]);

  if (!notice) return null;

  return (
    <div className={`notice ${noticeKind ?? 'info'}`} role="status" aria-live="polite">
      <span>{notice}</span>
      <button type="button" className="notice-dismiss" onClick={dismissNotice} aria-label="Dismiss notice">
        ×
      </button>
    </div>
  );
}
