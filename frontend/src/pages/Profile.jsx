import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Heading, Modal, ErrorNote } from '../components/common';
import { ProfilePictureUpload } from '../components/ProfilePictureUpload';
import { useAuth, useAction } from '../context/hooks';
import { account } from '../utils/api';

export default function Profile() {
  const { user, setUser, leave, demo } = useAuth();
  const [email, setEmail] = useState(user.email || '');
  const [deleting, setDeleting] = useState(false);
  const action = useAction();
  const deletion = useAction();
  function save(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    action.run(async () => {
      const result = await account.profile(fields);
      setUser(result.user);
      setEmail(result.user.email);
    }, 'Profile saved');
  }
  function destroy(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    deletion.run(async () => {
      await account.close(fields.get('password'));
      await leave(true);
    }, 'Account deleted');
  }
  return (
    <div className="narrow">
      <Heading kicker="Account" title="Your profile" />
      <section className="panel pad stack">
        <ProfilePictureUpload />
        {demo ? (
          <p>
            This demo uses a sample profile. Exit to sign in or create an account. Your sample
            habits will be cleared.
          </p>
        ) : (
          <form onSubmit={save} key={user.username + user.name}>
            <label>
              Display name
              <input
                name="name"
                defaultValue={user.name}
                autoComplete="name"
                maxLength={100}
                required
              />
            </label>
            <label>
              Username
              <input
                name="username"
                defaultValue={user.username}
                autoComplete="username"
                pattern="[A-Za-z0-9_]{3,30}"
                title="Use 3 to 30 letters, digits or underscores"
                required
              />
            </label>
            <label>
              Email address
              <input
                type="email"
                name="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            {email !== user.email && (
              <label>
                Current password to update email
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
            )}
            <button className="btn" disabled={action.busy}>
              Save profile
            </button>
          </form>
        )}
        <ErrorNote message={action.error} />
      </section>
      <section className="panel pad row between wrap space">
        <button
          className="text-btn"
          disabled={action.busy}
          onClick={() => action.run(() => leave())}
        >
          <LogOut size={17} />
          {demo ? 'Exit demo' : 'Sign out'}
        </button>
        {!demo && (
          <button className="text-btn danger" onClick={() => setDeleting(true)}>
            Delete account
          </button>
        )}
      </section>
      {deleting && (
        <Modal
          title="Delete account permanently?"
          onClose={() => setDeleting(false)}
          busy={deletion.busy}
        >
          <p>
            This removes your profile, habits, partner links and check-ins, including partner
            records on your habits. This cannot be undone.
          </p>
          <form onSubmit={destroy}>
            <label>
              Current password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            <ErrorNote message={deletion.error} />
            <div className="buttons">
              <button
                className="btn outline"
                type="button"
                disabled={deletion.busy}
                onClick={() => setDeleting(false)}
              >
                Cancel
              </button>
              <button className="btn destructive" disabled={deletion.busy}>
                Delete permanently
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
