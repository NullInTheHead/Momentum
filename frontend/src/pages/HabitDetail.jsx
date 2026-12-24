import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  PenLine,
  Plus,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useAuth, useAction, useLoad } from '../context/hooks';
import { HabitForm } from '../components/HabitForm';
import { Load, Modal, ErrorNote, Empty, HabitIcon } from '../components/common';
import { displayDay, dayOf, formatFrequency, frequencyOpen, plural } from '../utils/dates';

function Details({ result, data, page, setPage }) {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const action = useAction();
  const [mode, setMode] = useState('');
  const [partner, setPartner] = useState('');
  const [date, setDate] = useState(dayOf);
  const { habit: h, logs, friends, shared } = data;
  const id = h.habit_id;
  const archived = h.status === 'archived';
  const owner = user.id === h.user_id;
  const outgoing = shared.filter((link) => link.habit_id === id && link.owner_id === user.id);
  const available = friends.filter((f) => !outgoing.some((l) => l.partner_id === f.user_id));
  function close() {
    setMode('');
    action.clear();
  }
  function change(work, message) {
    return action.run(async () => {
      await work();
      close();
      setPartner('');
      result.refresh();
    }, message);
  }
  const today = dayOf();
  const earliest = dayOf(new Date(h.created_at));
  const canLog = !archived && frequencyOpen(h.frequency, today);
  const disabled = action.busy || result.pending;
  function undo(log) {
    return change(async () => {
      await api.undo(id, log);
      if (logs.logs.length === 1 && page > 1) setPage((p) => p - 1);
    }, 'Check-in removed');
  }
  return (
    <>
      <div className="row between wrap detail-heading">
        <div className="row">
          <HabitIcon name={h.name} />
          <div>
            <h1>{h.name}</h1>
            <p>
              {archived ? 'Archived' : formatFrequency(h.frequency)}
              {h.daily_deadline ? ' · ' + h.daily_deadline : ''}
              {!owner ? ' · Shared with me' : ''}
            </p>
          </div>
        </div>
        {owner && (
          <button className="btn outline" onClick={() => setMode('edit')}>
            <PenLine size={16} />
            Edit habit
          </button>
        )}
      </div>
      {h.goal && <p className="goal">{h.goal}</p>}
      <div className="metrics">
        <div>
          <span>Current streak</span>
          <strong>{plural(h.current, h.unit)}</strong>
        </div>
        <div>
          <span>Best streak</span>
          <strong>{plural(h.longest, h.unit)}</strong>
        </div>
        <div>
          <span>Your check-ins</span>
          <strong>{h.totalCheckIns}</strong>
        </div>
      </div>
      {!mode && <ErrorNote message={action.error} />}
      <div className="columns">
        <section className="panel">
          <div className="row between wrap panel-heading">
            <h2>Your check-ins</h2>
            {!archived && (
              <button className="text-btn" onClick={() => setMode('date')}>
                <Plus size={16} />
                Add a date
              </button>
            )}
          </div>
          {!owner && (
            <p className="notice">
              These check-ins are yours. Your partner’s progress appears under Partners.
            </p>
          )}
          {!logs.logs.length && (
            <Empty title="No check-ins yet">Your first check-in will appear here.</Empty>
          )}
          {logs.logs.map((log) => (
            <div className="row between record" key={log.log_id}>
              <div>
                <strong>
                  {displayDay(log.log_date, {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </strong>
                <p className="small">
                  +{log.points_awarded} points{log.points_awarded > 10 ? ' · Day bonus' : ''}
                </p>
              </div>
              <button className="text-btn" disabled={disabled} onClick={() => undo(log.log_id)}>
                <Undo2 size={15} />
                Undo
              </button>
            </div>
          ))}
          {logs.pagination.totalPages > 1 && (
            <div className="row between pad">
              <button
                className="icon-btn"
                aria-label="Previous page"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft />
              </button>
              <span>
                Page {page} of {logs.pagination.totalPages}
              </span>
              <button
                className="icon-btn"
                aria-label="Next page"
                disabled={page >= logs.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight />
              </button>
            </div>
          )}
        </section>
        <div className="stack">
          {!archived && (
            <section className="panel pad stack">
              <h2>Today</h2>
              <p>
                {h.weekTarget
                  ? h.weekCount + ' of ' + h.weekTarget + ' this week'
                  : displayDay(today)}
              </p>
              {h.todayCompleted ? (
                <button
                  className="btn outline"
                  disabled={disabled}
                  onClick={() => undo(h.todayLogId)}
                >
                  <Undo2 size={16} />
                  Undo today
                </button>
              ) : canLog ? (
                <button
                  className="btn"
                  disabled={disabled}
                  onClick={() => change(() => api.check(id), 'Checked in today')}
                >
                  <Check size={18} />
                  Check in today
                </button>
              ) : (
                <strong>Rest day</strong>
              )}
            </section>
          )}
          {owner && !archived && (
            <section className="panel pad stack">
              <h2>Share progress</h2>
              <p className="small">
                A partner sees the habit name, schedule, streak and latest check-in date. Your goal
                and target time stay private.
              </p>
              {outgoing.map((link) => (
                <div className="row between" key={link.id}>
                  <strong>{link.partner.name}</strong>
                  <button
                    disabled={disabled}
                    className="text-btn"
                    onClick={() => change(() => api.revoke(link.id), 'Sharing stopped')}
                  >
                    Stop sharing
                  </button>
                </div>
              ))}
              {available.length > 0 ? (
                <>
                  <label>
                    Partner
                    <select value={partner} onChange={(e) => setPartner(e.target.value)}>
                      <option value="">Select a partner</option>
                      {available.map((f) => (
                        <option key={f.user_id} value={f.user_id}>
                          {f.name} (@{f.username})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="btn outline"
                    disabled={!partner || disabled}
                    onClick={() => change(() => api.share(id, Number(partner)), 'Habit shared')}
                  >
                    Share habit
                  </button>
                </>
              ) : (
                <Link className="text-btn" to="/friends">
                  Manage partners <ChevronRight size={15} />
                </Link>
              )}
            </section>
          )}
          {owner && (
            <section className="panel pad stack">
              <button
                className="text-btn"
                disabled={disabled}
                onClick={() =>
                  archived
                    ? change(() => api.archive(id, 'active'), 'Habit restored')
                    : setMode('archive')
                }
              >
                {archived ? 'Restore habit' : 'Archive habit'}
              </button>
              <button
                className="text-btn danger"
                disabled={disabled}
                onClick={() => setMode('delete')}
              >
                <Trash2 size={15} />
                Delete habit
              </button>
            </section>
          )}
        </div>
      </div>
      {mode === 'edit' && (
        <Modal title="Edit habit" onClose={close}>
          <HabitForm
            habit={h}
            onCancel={close}
            onSave={async (fields) => {
              await api.edit(id, fields);
              close();
              result.refresh();
            }}
          />
        </Modal>
      )}
      {mode === 'date' && (
        <Modal title="Add a check-in" onClose={close} busy={action.busy}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              change(async () => {
                await api.check(id, date);
                setPage(1);
              }, 'Check-in recorded');
            }}
          >
            <label>
              Check-in day
              <input
                type="date"
                required
                min={earliest}
                max={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <ErrorNote message={action.error} />
            <button className="btn" disabled={action.busy}>
              Save check-in
            </button>
          </form>
        </Modal>
      )}
      {['archive', 'delete'].includes(mode) && (
        <Modal
          title={mode === 'archive' ? 'Archive this habit?' : 'Delete this habit?'}
          onClose={close}
          busy={action.busy}
        >
          <p>
            {mode === 'archive'
              ? 'Your check-ins stay in history. Sharing stops immediately and stays off when you restore.'
              : 'This permanently removes this habit and every check-in attached to it, including partner check-ins. Archive to keep the records.'}
          </p>
          <ErrorNote message={action.error} />
          <div className="buttons">
            <button className="btn outline" disabled={action.busy} onClick={close}>
              Cancel
            </button>
            {mode === 'archive' ? (
              <button
                className="btn"
                disabled={action.busy}
                onClick={() => change(() => api.archive(id, 'archived'), 'Habit archived')}
              >
                Archive
              </button>
            ) : (
              <button
                className="btn destructive"
                disabled={action.busy}
                onClick={() =>
                  action.run(async () => {
                    await api.remove(id);
                    navigate('/dashboard');
                  }, 'Habit deleted')
                }
              >
                Delete permanently
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}

export default function HabitDetail() {
  const { api } = useAuth();
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const result = useLoad(
    useCallback(async () => {
      const [habit, logs, friends, shared] = await Promise.all([
        api.detail(id),
        api.logs(id, page),
        api.friends(),
        api.shared(),
      ]);
      return { habit, logs, friends, shared };
    }, [api, id, page]),
  );
  return (
    <>
      <Link to="/dashboard" className="back">
        <ArrowLeft size={17} />
        Back to today
      </Link>
      <Load result={result}>
        {(data) => <Details result={result} data={data} page={page} setPage={setPage} />}
      </Load>
    </>
  );
}
