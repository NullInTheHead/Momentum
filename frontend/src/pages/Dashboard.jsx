import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, Clock3, Flame, Zap } from 'lucide-react';
import { useAction, useAuth, useLoad } from '../context/hooks';
import { AccountabilityPod } from '../components/AccountabilityPod';
import { Empty, ErrorNote, HabitIcon, Heading, Load, NewHabit, Toggle } from '../components/common';
import { displayDay, formatFrequency, frequencyOpen, priority, plural } from '../utils/dates';

function Week({ history }) {
  const recent = history.dailyData.slice(-7);
  const high = Math.max(1, ...recent.map((d) => d.count));
  return (
    <section className="panel pad stack">
      <Link to="/history" className="row between">
        <h2>Last 7 days</h2>
        <ArrowUpRight size={18} />
      </Link>
      <div className="week">
        {recent.map((day, i) => (
          <div
            className={'bar-day' + (i === 6 ? ' today' : '')}
            key={day.date}
            aria-label={displayDay(day.date) + ' · ' + plural(day.count, 'check-ins')}
          >
            <strong>{day.count}</strong>
            <div className="bar-track">
              <i style={{ height: (day.count / high) * 100 + '%' }} />
            </div>
            <span>{displayDay(day.date, { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Routine({ data, result }) {
  const { api } = useAuth();
  const action = useAction();
  const [filter, setFilter] = useState('Today');
  const { habits, summary, pod, history } = data;
  const { today, todayDueCount: total, todayCompletedCount: done } = summary;
  const active = habits.filter((h) => h.status === 'active');
  const shown = priority(
    habits.filter((h) => {
      if (filter === 'Archived') return h.status === 'archived';
      if (h.status !== 'active') return false;
      if (filter === 'Today') return h.dueToday || h.todayCompleted;
      return true;
    }),
  );
  const toggle = (habit) =>
    action.run(
      async () => {
        if (habit.todayCompleted) await api.undo(habit.habit_id, habit.todayLogId);
        else await api.check(habit.habit_id);
        result.refresh();
      },
      habit.todayCompleted ? 'Check-in undone' : habit.name + ' checked in',
    );
  const empty =
    filter === 'Archived'
      ? 'No archived habits'
      : active.length
        ? 'Nothing due today'
        : 'Your first habit starts here';
  return (
    <>
      <section className="landscape">
        <div className="hero-content">
          <p className="eyebrow">Today’s progress</p>
          <h2>
            {total ? (
              <>
                <b>{done}</b> of {total} done
              </>
            ) : active.length ? (
              'A little breathing room'
            ) : (
              'Ready when you are'
            )}
          </h2>
          <div
            className="track"
            role="progressbar"
            aria-label="Scheduled habits completed"
            aria-valuemin={0}
            aria-valuemax={total || 1}
            aria-valuenow={done}
          >
            <i style={{ width: (total ? (done / total) * 100 : 0) + '%' }} />
          </div>
          <div className="row hero-meta">
            <span>
              <Flame size={17} />
              {plural(summary.currentStreak, 'days')} active
            </span>
            <span>
              <Zap size={17} />
              {summary.score.toLocaleString()} pts
            </span>
            <span>Level {summary.level}</span>
          </div>
        </div>
      </section>
      <div className="columns">
        <section className="panel habits">
          <div className="row between wrap panel-heading">
            <h2>My habits</h2>
            <div className="tabs" role="group" aria-label="Filter habits">
              {['Today', 'All', 'Archived'].map((item) => (
                <button key={item} aria-pressed={item === filter} onClick={() => setFilter(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
          <ErrorNote message={action.error} />
          {!shown.length && (
            <Empty title={empty} action={filter === 'Archived' ? null : <NewHabit />}>
              {filter === 'Archived'
                ? 'Archived habits stay here until you restore or delete them.'
                : active.length
                  ? 'Open All to review your weekly habits.'
                  : 'Pick something small enough to repeat tomorrow.'}
            </Empty>
          )}
          {shown.map((h) => (
            <div className={'habit-row' + (h.todayCompleted ? ' checked' : '')} key={h.habit_id}>
              <Link className="row habit-main" to={'/habit/' + h.habit_id}>
                <HabitIcon name={h.name} />
                <div>
                  <h3>{h.name}</h3>
                  <div className="meta">
                    <span>
                      {h.weekTarget
                        ? h.weekCount + '/' + h.weekTarget + ' this week'
                        : formatFrequency(h.frequency)}
                    </span>
                    {h.daily_deadline && (
                      <span>
                        <Clock3 size={13} />
                        {h.daily_deadline}
                      </span>
                    )}
                  </div>
                </div>
                {h.current > 0 && (
                  <span className="streak" title={plural(h.current, h.unit) + ' in a row'}>
                    <Flame size={15} />
                    {h.current}
                    {h.unit === 'weeks' ? 'w' : ''}
                  </span>
                )}
                <ChevronRight size={16} className="chevron" />
              </Link>
              {h.status === 'active' && (h.todayCompleted || frequencyOpen(h.frequency, today)) && (
                <Toggle
                  habit={h}
                  onClick={() => toggle(h)}
                  disabled={action.busy || result.pending}
                />
              )}
            </div>
          ))}
        </section>
        <div className="stack">
          <Week history={history} />
          <AccountabilityPod members={pod} />
        </div>
      </div>
    </>
  );
}

export default function Dashboard() {
  const { api, user } = useAuth();
  const result = useLoad(
    useCallback(async () => {
      const [habits, summary, pod, history] = await Promise.all([
        api.habits(),
        api.summary(),
        api.pod(),
        api.history(2),
      ]);
      return { habits, summary, pod, history };
    }, [api]),
  );
  const date = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  return (
    <>
      <Heading
        kicker={date}
        title={'Hello, ' + (user.name || user.username).trim().split(/\s+/)[0]}
      >
        <NewHabit />
      </Heading>
      <Load result={result}>{(data) => <Routine data={data} result={result} />}</Load>
    </>
  );
}
