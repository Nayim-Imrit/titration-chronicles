import { useEffect, useMemo, useState } from 'react';
import {
  ACTION_LABELS,
  LAB_ACTIONS,
  type Intent,
  type LabAction,
  type PpeTarget,
} from '../ai/types';
import { REAGENTS } from '../chemistry/reagents';
import { STATION_IDS, STATION_LABELS } from '../chemistry/stations';
import type { ReagentId, StationId } from '../chemistry/types';
import { useSimulation } from '../simulation/store';
import { validateIntent } from '../rules/ruleEngine';
import { SparkIcon } from './icons';

export function ControlDeck() {
  const scenario = useSimulation((state) => state.scenario);
  const lab = useSimulation((state) => state.lab);
  const runState = useSimulation((state) => state.runState);
  const busy = useSimulation((state) => state.busy);
  const studentNote = useSimulation((state) => state.studentNote);
  const setStudentNote = useSimulation((state) => state.setStudentNote);
  const attemptStudentAction = useSimulation((state) => state.attemptStudentAction);
  const attemptChallenge = useSimulation((state) => state.attemptChallenge);

  const [open, setOpen] = useState(false);
  const [action, setAction] = useState<LabAction>('POUR_REAGENT');
  const [reagent, setReagent] = useState<ReagentId>('water');
  const [vessel, setVessel] = useState(lab.activeVesselId);
  const [amount, setAmount] = useState('5');
  const [level, setLevel] = useState('1');
  const [ppe, setPpe] = useState<PpeTarget>('both');
  const [station, setStation] = useState<StationId>('fume_hood');
  const [hood, setHood] = useState<'on' | 'off' | 'toggle'>('on');

  const vessels = useMemo(() => Object.values(lab.vessels), [lab.vessels]);
  const availableReagents = useMemo(
    () => scenario.reagents.map((id) => REAGENTS[id]),
    [scenario.reagents],
  );

  useEffect(() => {
    if (!lab.vessels[vessel]) {
      setVessel(lab.activeVesselId);
    }
  }, [lab.activeVesselId, lab.vessels, vessel]);

  useEffect(() => {
    setVessel(lab.activeVesselId);
  }, [scenario.id]);

  const disabled = busy || runState === 'complete';

  const buildIntent = (): Intent => {
    const base = {
      thought: studentNote.trim() || `Manual override from the student: ${ACTION_LABELS[action]}.`,
      action,
      target: '',
      amount_ml: Number.parseFloat(amount) || 0,
    };
    switch (action) {
      case 'EQUIP_PPE':
        return { ...base, target: ppe, ppe, amount_ml: 0 };
      case 'MOVE_TO':
        return { ...base, target: station, amount_ml: 0 };
      case 'TOGGLE_FUME_HOOD':
        return { ...base, target: hood, amount_ml: 0 };
      case 'POUR_REAGENT':
        return { ...base, target: reagent, reagent, vessel, amount_ml: Math.max(0, Number.parseFloat(amount) || 0) };
      case 'TITRATE_DROP':
        return { ...base, target: vessel, vessel, amount_ml: Math.max(0, Number.parseFloat(amount) || 0) };
      case 'HEAT_VESSEL':
        return { ...base, target: vessel, vessel, level: Number.parseInt(level, 10) || 0, amount_ml: 0 };
      case 'STIR':
        return { ...base, target: vessel, vessel, level: Number.parseInt(level, 10) || 0, amount_ml: 0 };
      default:
        return base;
    }
  };

  const preview = () => validateIntent(lab, buildIntent());

  const submit = () => {
    attemptStudentAction(buildIntent());
  };

  const draftValidation = open ? preview() : null;

  return (
    <section className="control-dock" aria-label="Student override controls">
      <div className="control-card">
        <div className="control-head">
          <div className="control-title">
            <SparkIcon style={{ width: 14, height: 14 }} />
            <span>Take the controls</span>
          </div>
          <div className="row">
            <button
              type="button"
              className="ghost-button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
            >
              {open ? 'Hide manual' : 'Manual action'}
            </button>
            <button
              type="button"
              className="danger-button"
              onClick={attemptChallenge}
              disabled={disabled}
              title={scenario.challenge.description}
            >
              {scenario.challenge.label}
            </button>
          </div>
        </div>

        {open && (
          <>
            <div className="control-body">
              <div className="field">
                <label htmlFor="override-action">Action</label>
                <select
                  id="override-action"
                  value={action}
                  onChange={(event) => setAction(event.target.value as LabAction)}
                >
                  {LAB_ACTIONS.map((value) => (
                    <option key={value} value={value}>{ACTION_LABELS[value]}</option>
                  ))}
                </select>
              </div>

              {action === 'EQUIP_PPE' && (
                <div className="field">
                  <label htmlFor="override-ppe">Protection</label>
                  <select id="override-ppe" value={ppe} onChange={(event) => setPpe(event.target.value as PpeTarget)}>
                    <option value="goggles">Goggles</option>
                    <option value="gloves">Gloves</option>
                    <option value="both">Goggles + gloves</option>
                  </select>
                </div>
              )}

              {action === 'MOVE_TO' && (
                <div className="field">
                  <label htmlFor="override-station">Station</label>
                  <select id="override-station" value={station} onChange={(event) => setStation(event.target.value as StationId)}>
                    {STATION_IDS.map((value) => (
                      <option key={value} value={value}>{STATION_LABELS[value]}</option>
                    ))}
                  </select>
                </div>
              )}

              {action === 'TOGGLE_FUME_HOOD' && (
                <div className="field">
                  <label htmlFor="override-hood">Fan</label>
                  <select id="override-hood" value={hood} onChange={(event) => setHood(event.target.value as 'on' | 'off' | 'toggle')}>
                    <option value="on">On</option>
                    <option value="off">Off</option>
                    <option value="toggle">Toggle</option>
                  </select>
                </div>
              )}

              {action === 'POUR_REAGENT' && (
                <div className="field">
                  <label htmlFor="override-reagent">Reagent</label>
                  <select id="override-reagent" value={reagent} onChange={(event) => setReagent(event.target.value as ReagentId)}>
                    {availableReagents.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {['POUR_REAGENT', 'TITRATE_DROP', 'HEAT_VESSEL', 'STIR'].includes(action) && (
                <div className="field">
                  <label htmlFor="override-vessel">Vessel</label>
                  <select id="override-vessel" value={vessel} onChange={(event) => setVessel(event.target.value)}>
                    {vessels.map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {['POUR_REAGENT', 'TITRATE_DROP'].includes(action) && (
                <div className="field">
                  <label htmlFor="override-amount">Amount (mL)</label>
                  <input
                    id="override-amount"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                </div>
              )}

              {['HEAT_VESSEL', 'STIR'].includes(action) && (
                <div className="field">
                  <label htmlFor="override-level">Level</label>
                  <select id="override-level" value={level} onChange={(event) => setLevel(event.target.value)}>
                    {action === 'HEAT_VESSEL' && [0, 1, 2, 3].map((value) => (
                      <option key={value} value={value}>{value === 0 ? 'Off' : `Heat ${value}`}</option>
                    ))}
                    {action === 'STIR' && <option value="0">Stop</option>}
                    {action === 'STIR' && <option value="1">Stir</option>}
                  </select>
                </div>
              )}
            </div>

            <div className="control-actions">
              <input
                style={{ flex: '1 1 220px', minHeight: 34, borderRadius: 8, border: '1px solid var(--line)', background: 'rgba(0,0,0,.26)', padding: '7px 9px' }}
                value={studentNote}
                onChange={(event) => setStudentNote(event.target.value)}
                placeholder="Whisper a clue to Pip (used in live mode)"
                aria-label="Clue for Pip"
              />
              <span className={`chip ${draftValidation?.valid === false ? 'blocked' : 'ok'}`}>
                {draftValidation ? draftValidation.status : 'preview'}
              </span>
              <span className="control-note">
                {draftValidation?.primary ? `${draftValidation.primary.id} · ${draftValidation.primary.title}` : 'Deterministic pre-check'}
              </span>
              <span className="spacer" />
              <button type="button" className="primary-button" onClick={submit} disabled={disabled}>
                Run manual action
              </button>
            </div>
          </>
        )}

        {!open && (
          <div className="control-actions" style={{ marginTop: 6 }}>
            <span className="control-note">
              Pip is driving. Use <strong>Manual action</strong> to override, or trigger the scenario challenge.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
