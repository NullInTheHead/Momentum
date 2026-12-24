import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Coffee,
  Droplets,
  Dumbbell,
  Feather,
  Footprints,
  HeartPulse,
  Leaf,
  LoaderCircle,
  Moon,
  Music,
  PenLine,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { initials } from '../utils/dates';

export function Brand() {
  return (
    <span className="brand">
      <img src="/mark.svg" width="39" height="39" alt="" />
      Momentum
    </span>
  );
}
export function Avatar({ person }) {
  const title = person.name || person.username;
  return person.profile_picture_url?.startsWith('data:image/') ? (
    <img className="avatar" src={person.profile_picture_url} alt="" />
  ) : (
    <span aria-hidden className="avatar">
      {initials(title)}
    </span>
  );
}

const motifs = [
  [/read|book|study/i, BookOpen, 'lilac'],
  [/walk|run|step/i, Footprints, 'peach'],
  [/water|drink|hydr/i, Droplets, 'sky'],
  [/sleep|bed/i, Moon, 'lilac'],
  [/journal|note|write/i, PenLine, 'butter'],
  [/lift|gym|workout/i, Dumbbell, 'peach'],
  [/meditat|yoga|stretch/i, Leaf, 'mint'],
  [/coffee|tea/i, Coffee, 'butter'],
  [/music|piano/i, Music, 'lilac'],
  [/sun|outdoor/i, Sun, 'peach'],
  [/breathe/i, Feather, 'sky'],
];
export function HabitIcon({ name }) {
  const [, Icon, tone] = motifs.find(([pattern]) => pattern.test(name)) || [
    null,
    HeartPulse,
    'mint',
  ];
  return (
    <span aria-hidden className={'habit-icon ' + tone}>
      <Icon size={21} strokeWidth={1.85} />
    </span>
  );
}
export function Heading({ kicker, title, children }) {
  return (
    <header className="heading">
      <div>
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h1>{title}</h1>
      </div>
      {children}
    </header>
  );
}
export function NewHabit() {
  return (
    <Link to="/habits/create" className="btn">
      <Plus size={18} />
      New habit
    </Link>
  );
}
export function ErrorNote({ message, retry }) {
  if (!message) return null;
  return (
    <div className="error-note" role="alert">
      {message}
      {retry && (
        <button type="button" className="text-btn" onClick={retry}>
          Retry
        </button>
      )}
    </div>
  );
}
export function Waiting({ message = 'Loading your habits…' }) {
  return (
    <div className="wait" role="status">
      <LoaderCircle className="spin" size={22} />
      {message}
    </div>
  );
}
export function Load({ result, children }) {
  if (result.error) return <ErrorNote message={result.error} retry={result.refresh} />;
  return result.data ? children(result.data) : <Waiting />;
}
export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Modal({ title, onClose, children, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="row between">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close dialog"
          onClick={onClose}
          disabled={busy}
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Toggle({ habit, onClick, disabled }) {
  const done = habit.todayCompleted;
  return (
    <button
      type="button"
      className={'toggle' + (done ? ' done' : '')}
      aria-label={(done ? 'Undo ' : 'Check in ') + habit.name}
      aria-pressed={done}
      onClick={onClick}
      disabled={disabled}
    >
      <Check size={19} strokeWidth={2.7} />
    </button>
  );
}
