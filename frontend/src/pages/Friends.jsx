import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Search, UserPlus } from 'lucide-react';
import { Avatar, Empty, ErrorNote, Heading, Load, Modal } from '../components/common';
import { useAuth, useAction, useLoad } from '../context/hooks';
import { plural } from '../utils/dates';

function Invite({ close, refresh }) {
  const { api } = useAuth();
  const action = useAction();
  const [result, setResult] = useState(null);
  function search(e) {
    e.preventDefault();
    const username = new FormData(e.currentTarget).get('username').trim();
    action.run(async () => setResult(await api.search(username)));
  }
  function invite(user) {
    action.run(async () => {
      await api.invite(user.username);
      refresh();
      close();
    }, 'Invitation sent');
  }
  return (
    <Modal title="Find a partner" onClose={close} busy={action.busy}>
      <p>Search by exact username. Accepting a request does not share any habits automatically.</p>
      <form onSubmit={search}>
        <label>
          Username
          <input
            placeholder="e.g. alex_rivera"
            name="username"
            required
            minLength={3}
            maxLength={30}
            onChange={() => setResult(null)}
          />
        </label>
        <button className="btn" disabled={action.busy}>
          <Search size={17} />
          Search
        </button>
      </form>
      <ErrorNote message={action.error} />
      {result?.length === 0 && (
        <p role="status">No matching account. Check the username and try again.</p>
      )}
      {result?.map((person) => (
        <div key={person.user_id} className="row between wrap space">
          <div className="row">
            <Avatar person={person} />
            <div>
              <strong>{person.name}</strong>
              <p>@{person.username}</p>
            </div>
          </div>
          <button disabled={action.busy} className="btn" onClick={() => invite(person)}>
            Send request
          </button>
        </div>
      ))}
    </Modal>
  );
}

function Partner({ friend, links, habits, onClose, refresh }) {
  const { api } = useAuth();
  const [selected, setSelected] = useState('');
  const [confirm, setConfirm] = useState(false);
  const action = useAction();
  const id = friend.user_id;
  const result = useLoad(useCallback(() => api.overlaps(id), [api, id]));
  const incoming = links.filter((r) => r.owner_id === id);
  const outgoing = links.filter((r) => r.partner_id === id);
  const available = habits.filter(
    (h) => h.status === 'active' && !outgoing.some((l) => l.habit_id === h.habit_id),
  );
  function mutate(work, message) {
    return action.run(async () => {
      await work();
      setSelected('');
      refresh();
      result.refresh();
    }, message);
  }
  return (
    <Modal title={friend.name || friend.username} onClose={onClose} busy={action.busy}>
      {confirm ? (
        <>
          <p>
            Removing @{friend.username} stops all sharing between your accounts. You can invite them
            again later.
          </p>
          <div className="buttons">
            <button
              className="btn outline"
              disabled={action.busy}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
            <button
              className="btn destructive"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  await api.unfriend(id);
                  refresh();
                  onClose();
                }, 'Partner removed')
              }
            >
              Remove partner
            </button>
          </div>
        </>
      ) : (
        <div className="stack space">
          <div>
            <h3>Shared with you</h3>
            {!incoming.length && <p className="small">No habits shared with you yet.</p>}
            {incoming.map((l) => (
              <div className="row between record compact" key={l.id}>
                <Link to={'/habit/' + l.habit_id}>
                  <strong>{l.habit.name} ↗</strong>
                  <p className="small">
                    {l.completed_today ? 'Done today' : 'Open today'} · {plural(l.streak, l.unit)}{' '}
                    in a row
                  </p>
                </Link>
                <button
                  className="text-btn"
                  disabled={action.busy}
                  onClick={() => mutate(() => api.revoke(l.id), 'Shared habit removed')}
                >
                  Leave
                </button>
              </div>
            ))}
          </div>
          <Load result={result}>
            {(matches) =>
              matches.map((m) => (
                <div key={m.user_habit_id + '-' + m.friend_habit_id} className="notice">
                  <strong>{m.name}</strong>
                  <p className="small">
                    {m.paired
                      ? 'You both share this habit.'
                      : 'You have this habit too. Share yours to compare progress.'}
                  </p>
                  {!m.paired && (
                    <button
                      className="text-btn"
                      disabled={action.busy}
                      onClick={() =>
                        mutate(
                          () => api.buddy(m.user_habit_id, m.friend_habit_id, id),
                          'Mutual progress enabled',
                        )
                      }
                    >
                      Share mine too
                    </button>
                  )}
                </div>
              ))
            }
          </Load>
          <div>
            <h3>Shared by you</h3>
            {outgoing.map((l) => (
              <div className="row between record compact" key={l.id}>
                <strong>{l.habit.name}</strong>
                <button
                  className="text-btn"
                  disabled={action.busy}
                  onClick={() => mutate(() => api.revoke(l.id), 'Sharing stopped')}
                >
                  Stop sharing
                </button>
              </div>
            ))}
            {!outgoing.length && <p className="small">Your habits are private.</p>}
          </div>
          {available.length > 0 && (
            <>
              <label>
                Choose a habit
                <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                  <option value="">Select habit</option>
                  {available.map((h) => (
                    <option key={h.habit_id} value={h.habit_id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
              <p className="small">
                Shares the name, schedule, streak and latest check-in day. Each person keeps
                separate logs.
              </p>
              <button
                disabled={!selected || action.busy}
                className="btn"
                onClick={() => mutate(() => api.share(Number(selected), id), 'Habit shared')}
              >
                Share habit
              </button>
            </>
          )}
          <button className="text-btn danger" onClick={() => setConfirm(true)}>
            Remove partner
          </button>
        </div>
      )}
      <ErrorNote message={action.error} />
    </Modal>
  );
}

export default function Friends() {
  const { api, user, demo } = useAuth();
  const [selected, setSelected] = useState(null);
  const [inviting, setInviting] = useState(false);
  const action = useAction();
  const result = useLoad(
    useCallback(async () => {
      const [friends, pending, links, habits] = await Promise.all([
        api.friends(),
        api.requests(),
        api.shared(),
        api.habits(),
      ]);
      return { friends, ...pending, links, habits };
    }, [api]),
  );
  function respond(id, accept) {
    action.run(
      async () => {
        if (accept) await api.accept(id);
        else await api.decline(id);
        result.refresh();
      },
      accept ? 'Invitation accepted' : 'Invitation removed',
    );
  }
  return (
    <>
      <Heading kicker="Accountability" title="Partners">
        {!demo && (
          <button className="btn" onClick={() => setInviting(true)}>
            <UserPlus size={18} />
            Find a partner
          </button>
        )}
      </Heading>
      {demo && (
        <p className="notice">
          Try sharing a sample habit with Maya or Sam. Real invitations require an account.
        </p>
      )}
      <ErrorNote message={action.error} />
      <Load result={result}>
        {({ friends, requests, outgoing, links, habits }) => {
          const incoming = links.filter((l) => l.partner_id === user.id);
          return (
            <div className="columns">
              <div className="stack">
                {!!(requests.length + outgoing.length) && (
                  <section className="panel">
                    <div className="panel-heading">
                      <h2>Invitations</h2>
                    </div>
                    {[...requests, ...outgoing].map((r) => {
                      const received = r.friend_id === user.id;
                      const person = received ? r.user : r.friend;
                      return (
                        <div className="row between wrap record" key={r.id}>
                          <div>
                            <strong>{person.name}</strong>
                            <p className="small">
                              @{person.username} · {received ? 'Received' : 'Sent'}
                            </p>
                          </div>
                          <div className="row">
                            <button
                              disabled={action.busy}
                              className="text-btn"
                              onClick={() => respond(r.id, false)}
                            >
                              {received ? 'Decline' : 'Cancel'}
                            </button>
                            {received && (
                              <button
                                disabled={action.busy}
                                className="btn"
                                onClick={() => respond(r.id, true)}
                              >
                                Accept
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </section>
                )}
                <section className="panel">
                  <div className="row between panel-heading">
                    <h2>My partners</h2>
                    <button className="text-btn" disabled={result.pending} onClick={result.refresh}>
                      Refresh
                    </button>
                  </div>
                  {!friends.length && (
                    <Empty
                      title="Make a plan together"
                      action={
                        !demo && (
                          <button className="btn outline" onClick={() => setInviting(true)}>
                            <Plus size={17} />
                            Invite a friend
                          </button>
                        )
                      }
                    >
                      Invite someone by their username. Each of you chooses what to share.
                    </Empty>
                  )}
                  {friends.map((f) => (
                    <button
                      className="row record partner"
                      key={f.user_id}
                      onClick={() => setSelected(f)}
                    >
                      <Avatar person={f} />
                      <div className="grow">
                        <strong>{f.name}</strong>
                        <p className="small">@{f.username}</p>
                      </div>
                      <span className="small">Manage</span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                </section>
                <section className="panel">
                  <div className="panel-heading">
                    <h2>Shared with me</h2>
                  </div>
                  {!incoming.length && (
                    <p className="notice">Habits shared by a partner will appear here.</p>
                  )}
                  {incoming.map((l) => (
                    <Link className="row record" key={l.id} to={'/habit/' + l.habit_id}>
                      <Avatar person={l.owner} />
                      <div className="grow">
                        <strong>{l.habit.name}</strong>
                        <p className="small">
                          {l.owner.name} · {l.completed_today ? 'Done today' : 'Open today'} ·{' '}
                          {plural(l.streak, l.unit)} in a row
                        </p>
                      </div>
                      <ChevronRight size={17} />
                    </Link>
                  ))}
                </section>
                {selected && (
                  <Partner
                    friend={selected}
                    links={links}
                    habits={habits}
                    refresh={result.refresh}
                    onClose={() => setSelected(null)}
                  />
                )}
              </div>
              <section className="panel pad stack">
                <h2>What partners see</h2>
                <p>
                  Choose a partner to share one habit. They can see its name, schedule, streak and
                  latest check-in date.
                </p>
                <p>
                  Goals, target times and email stay private. Check in on a shared routine without
                  changing its owner’s log.
                </p>
                <p>
                  Stop sharing from a partner or habit page. Removing a partner ends all sharing
                  between you.
                </p>
              </section>
            </div>
          );
        }}
      </Load>
      {inviting && <Invite refresh={result.refresh} close={() => setInviting(false)} />}
    </>
  );
}
