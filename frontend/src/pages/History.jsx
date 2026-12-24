import { useCallback, useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { displayDay, plural } from '../utils/dates';
import { Heading, Load } from '../components/common';
import { useAuth, useLoad } from '../context/hooks';

function Calendar({ days }) {
  const [selected, setSelected] = useState(days.at(-1));
  const scroll = useRef(null);
  useEffect(() => {
    const element = scroll.current;
    element.scrollLeft = element.scrollWidth;
  }, []);
  const offset = (new Date(days[0].date + 'T12:00:00').getDay() + 6) % 7;
  const weeks = Math.ceil((days.length + offset) / 7);
  const highest = Math.max(4, ...days.map((d) => d.count));
  const level = (count) => (count ? Math.ceil((4 * count) / highest) : 0);
  return (
    <section className="panel pad stack">
      <div className="row between wrap">
        <h2>Daily activity</h2>
        <div className="heat-key">
          Less{' '}
          {[0, 1, 2, 3, 4].map((n) => (
            <span className={'level-' + n} key={n} />
          ))}{' '}
          More
        </div>
      </div>
      <div className="heat-scroll" ref={scroll}>
        <div className="heat" style={{ '--weeks': weeks }}>
          {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((text, i) => (
            <span key={i} style={{ gridColumn: 1, gridRow: i + 2 }}>
              {text}
            </span>
          ))}
          {days.map((day, index) => {
            const column = Math.floor((index + offset) / 7) + 2;
            const row = ((index + offset) % 7) + 2;
            return (
              <div className="heat-slot" key={day.date}>
                {day.date.endsWith('-01') && column <= weeks && (
                  <span style={{ gridRow: 1, gridColumn: column }}>
                    {displayDay(day.date, { month: 'short' })}
                  </span>
                )}
                <button
                  style={{ gridColumn: column, gridRow: row }}
                  className={'level-' + level(day.count)}
                  aria-label={displayDay(day.date) + ' · ' + plural(day.count, 'check-ins')}
                  title={displayDay(day.date) + ' · ' + plural(day.count, 'check-ins')}
                  aria-pressed={day.date === selected.date}
                  onFocus={() => setSelected(day)}
                  onClick={() => setSelected(day)}
                />
              </div>
            );
          })}
        </div>
      </div>
      <p className="day-readout" aria-live="polite">
        {displayDay(selected.date, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}{' '}
        · <strong>{plural(selected.count, 'check-ins')}</strong>
      </p>
      <p className="small">
        Select a square for the daily count. This includes your check-ins on shared and archived
        habits.
      </p>
    </section>
  );
}

export default function History() {
  const { api } = useAuth();
  const result = useLoad(
    useCallback(async () => {
      const [history, summary] = await Promise.all([api.history(), api.summary()]);
      return { history, summary };
    }, [api]),
  );
  return (
    <>
      <Heading kicker="Past 12 calendar months" title="History">
        <Link className="btn outline" to="/stats">
          Insights <ArrowUpRight size={17} />
        </Link>
      </Heading>
      <Load result={result}>
        {({ history, summary }) => {
          const days = history.dailyData;
          return (
            <>
              <div className="metrics">
                <div>
                  <span>Check-ins</span>
                  <strong>{days.reduce((sum, d) => sum + d.count, 0)}</strong>
                </div>
                <div>
                  <span>Active days</span>
                  <strong>{days.filter((d) => d.count > 0).length}</strong>
                </div>
                <div>
                  <span>Best run, all time</span>
                  <strong>{plural(summary.longestStreak, 'days')}</strong>
                </div>
              </div>
              <Calendar days={days} />
              <section className="panel space">
                <div className="panel-heading">
                  <h2>Recent activity</h2>
                </div>
                {days
                  .slice(-7)
                  .reverse()
                  .map((day) => (
                    <div key={day.date} className="row between record">
                      <span>
                        {displayDay(day.date, { weekday: 'long', month: 'short', day: 'numeric' })}
                      </span>
                      <strong>{plural(day.count, 'check-ins')}</strong>
                    </div>
                  ))}
              </section>
            </>
          );
        }}
      </Load>
    </>
  );
}
