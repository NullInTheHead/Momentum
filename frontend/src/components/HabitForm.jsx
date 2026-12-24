import { useAction } from '../context/hooks';
import { formatFrequency } from '../utils/dates';
import { ErrorNote } from './common';

export function HabitForm({ habit, onSave, onCancel }) {
  const action = useAction();
  function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    fields.name = fields.name.trim();
    fields.goal = fields.goal.trim() || null;
    fields.daily_deadline = fields.daily_deadline || null;
    action.run(
      async () => {
        if (!fields.name) throw new Error('Enter a habit name.');
        await onSave(fields);
      },
      habit ? 'Habit updated' : 'Habit created',
    );
  }
  return (
    <form onSubmit={submit}>
      <label>
        Habit name
        <input
          name="name"
          placeholder="e.g. Read a chapter"
          maxLength={100}
          required
          defaultValue={habit?.name}
        />
      </label>
      <label>
        Goal <span className="quiet">(optional)</span>
        <input
          name="goal"
          maxLength={191}
          defaultValue={habit?.goal || ''}
          placeholder="What would a good day look like?"
        />
      </label>
      <div className="field-pair">
        <label>
          Frequency
          <select name="frequency" defaultValue={habit?.frequency || 'daily'}>
            {['daily', 'weekdays', 'weekends', '3x per week', '5x per week'].map((value) => (
              <option key={value} value={value}>
                {formatFrequency(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Target time <span className="quiet">(optional)</span>
          <input name="daily_deadline" type="time" defaultValue={habit?.daily_deadline || ''} />
        </label>
      </div>
      <p className="small">
        Earlier targets appear first. Flexible weekly goals reset each Monday.
      </p>
      {habit && (
        <p className="small">
          Changing frequency recalculates your streak and insights from existing check-ins.
        </p>
      )}
      <ErrorNote message={action.error} />
      <div className="buttons">
        <button type="button" disabled={action.busy} className="btn outline" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn" disabled={action.busy}>
          {action.busy ? 'Saving…' : habit ? 'Save changes' : 'Create habit'}
        </button>
      </div>
    </form>
  );
}
