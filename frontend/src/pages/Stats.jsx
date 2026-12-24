import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useAuth, useLoad } from '../context/hooks';
import { Empty, HabitIcon, Heading, Load, NewHabit } from '../components/common';
import { plural } from '../utils/dates';

function Constellation({ habits }) {
  const [positions, setPositions] = useState({});
  const drag = useRef(null);
  const svg = useRef(null);
  const nav = useNavigate();
  const points = habits.map((habit, i) => {
    const angle = (2 * Math.PI * i) / habits.length - 1.2;
    const radius = habits.length === 1 ? 0 : 1;
    const pos = positions[habit.habit_id] || {
      x: 340 + radius * 235 * Math.cos(angle),
      y: 154 + radius * 98 * Math.sin(angle),
    };
    return { ...habit, ...pos };
  });
  function move(e) {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.current.getScreenCTM().inverse(),
    );
    const id = drag.current.id;
    if (
      Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) < 5 &&
      !drag.current.moved
    )
      return;
    drag.current.moved = true;
    setPositions((prev) => ({
      ...prev,
      [id]: { x: Math.min(601, Math.max(79, x)), y: Math.min(280, Math.max(30, y)) },
    }));
  }
  function release(e) {
    if (!drag.current || drag.current.pointer !== e.pointerId) return;
    if (!drag.current.moved) nav('/habit/' + drag.current.id);
    drag.current = null;
  }
  return (
    <section className="panel night pad stack">
      <div className="row between wrap">
        <h2>Momentum constellation</h2>
        <button className="text-btn" onClick={() => setPositions({})}>
          Reset layout
        </button>
      </div>
      <p>
        Each star is a habit. A longer current streak grows its star. Drag to arrange or select to
        open.
      </p>
      <svg
        viewBox="0 0 680 330"
        ref={svg}
        className="stars"
        aria-label="Habit constellation"
        onPointerMove={move}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerUp={release}
      >
        <defs>
          <radialGradient id="halo">
            <stop stopColor="#caef96" stopOpacity="0.6" />
            <stop offset="1" stopColor="#caef96" stopOpacity="0" />
          </radialGradient>
        </defs>
        {Array.from({ length: 63 }, (_, i) => (
          <circle
            key={i}
            cx={(i * i * 37 + 17) % 680}
            cy={(i * 97 + 5) % 325}
            r={(i % 3) + 0.3}
            opacity=".24"
            fill="#cef8ea"
          />
        ))}
        <polygon
          points={points.map((p) => [p.x, p.y].join(',')).join(' ')}
          stroke="#a6dacc"
          strokeOpacity=".42"
          fill="none"
          strokeDasharray="4 5"
        />
        {points.map((h) => {
          const r = Math.min(18, 7 + h.current * 0.8);
          return (
            <g
              role="link"
              tabIndex="0"
              aria-label={h.name + ' · ' + plural(h.current, h.unit)}
              key={h.habit_id}
              transform={'translate(' + h.x + ' ' + h.y + ')'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') nav('/habit/' + h.habit_id);
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { id: h.habit_id, x: e.clientX, y: e.clientY, pointer: e.pointerId };
              }}
            >
              <circle r={r * 3.5} fill="url(#halo)" />
              <circle r={r} fill="#d9faab" />
              <text textAnchor="middle" y={r + 22} fill="white">
                {h.name.length > 17 ? h.name.slice(0, 15) + '…' : h.name}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}

export default function Stats() {
  const { api } = useAuth();
  const result = useLoad(useCallback(() => api.stats(), [api]));
  return (
    <>
      <Heading kicker="Last 30 days" title="Insights" />
      <Load result={result}>
        {(stats) =>
          !stats.performance.length ? (
            <section className="panel">
              <Empty title="No active habits" action={<NewHabit />}>
                Create a habit to start measuring progress.
              </Empty>
            </section>
          ) : (
            <div className="stack">
              <section className="panel pad stats-top">
                <div className="ring" style={{ '--angle': stats.completed * 3.6 + 'deg' }}>
                  <b>{stats.completed}%</b>
                </div>
                <div>
                  <h2>
                    {stats.totalCompleted} of {stats.totalPossible} targets met
                  </h2>
                  <p>
                    Active habits only, from their start date. Weekly goals count up to their target
                    for each Monday–Sunday period.
                  </p>
                </div>
              </section>
              <section className="panel">
                <div className="panel-heading">
                  <h2>Habit performance</h2>
                </div>
                {stats.performance.map((h) => (
                  <Link
                    to={'/habit/' + h.habit_id}
                    key={h.habit_id}
                    className="row record performance"
                  >
                    <HabitIcon name={h.name} />
                    <div className="grow">
                      <h3>{h.name}</h3>
                      <p className="small">
                        {plural(h.completions, 'check-ins')} · {plural(h.current, h.unit)} in a row
                      </p>
                    </div>
                    <div className="track">
                      <i style={{ width: h.completionRate + '%' }} />
                    </div>
                    <b>{h.completionRate}%</b>
                    <ChevronRight size={17} />
                  </Link>
                ))}
              </section>
              <Constellation habits={stats.performance} />
            </div>
          )
        }
      </Load>
    </>
  );
}
