import { MAX_RETRIES } from '../simulation/memory';
import { useSimulation } from '../simulation/store';

export function RefusalOverlay() {
  const refusal = useSimulation((state) => state.refusal);
  const log = useSimulation((state) => state.log);
  const clearRefusal = useSimulation((state) => state.clearRefusal);

  if (!refusal) return null;

  let retries = 0;
  for (const entry of log) {
    if (entry.status === 'blocked') retries += 1;
    else break;
  }

  return (
    <div className="refusal-wrap" key={refusal.nonce}>
      <div className="refusal-card" role="alert" aria-live="assertive">
        <div className="refusal-head">
          <span className="refusal-badge">Refused</span>
          <span className="refusal-rule">{refusal.ruleId} · {refusal.category}</span>
        </div>
        <h2 className="refusal-title">{refusal.title}</h2>
        <p className="refusal-detail">{refusal.detail}</p>
        <p className="refusal-lesson">{refusal.lesson}</p>
        <div className="refusal-foot">
          <div className="retry-dots" aria-label={`Retry ${Math.min(retries, MAX_RETRIES)} of ${MAX_RETRIES}`}>
            <span>Correction</span>
            {Array.from({ length: MAX_RETRIES }, (_, index) => (
              <span key={index} className={`retry-dot ${index < retries ? 'used' : ''}`} />
            ))}
            <span>{Math.min(retries, MAX_RETRIES)}/{MAX_RETRIES}</span>
          </div>
          <button type="button" className="ghost-button" onClick={clearRefusal}>
            I read the lesson
          </button>
        </div>
      </div>
    </div>
  );
}
