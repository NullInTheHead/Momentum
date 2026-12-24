import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Avatar } from './common';

export function AccountabilityPod({ members }) {
  return (
    <section className="panel pad stack">
      <Link to="/friends" className="row between">
        <h2>Partners</h2>
        <ArrowUpRight size={18} />
      </Link>
      {members.length === 0 ? (
        <>
          <p>Choose which habits to share with a friend.</p>
          <Link to="/friends" className="btn outline">
            Find a partner
          </Link>
        </>
      ) : (
        members.slice(0, 4).map((person) => (
          <Link to="/friends" className="row" key={person.user_id}>
            <Avatar person={person} />
            <div>
              <strong>{person.name || person.username}</strong>
              <p className="small">
                {person.totalHabits
                  ? person.completedHabits + ' of ' + person.totalHabits + ' shared habits done'
                  : 'No habits shared yet'}
              </p>
            </div>
          </Link>
        ))
      )}
    </section>
  );
}
