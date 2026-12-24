import { useRef } from 'react';
import { Camera } from 'lucide-react';
import { Avatar, ErrorNote } from './common';
import { useAuth, useAction } from '../context/hooks';
import { account } from '../utils/api';

export function ProfilePictureUpload() {
  const input = useRef(null);
  const { user, setUser, demo } = useAuth();
  const action = useAction();
  function select(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    action.run(async () => {
      if (file.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(file.type))
        throw new Error('Choose a PNG or JPEG up to 2 MB.');
      const { profile_picture_url } = await account.photo(file);
      setUser((prev) => ({ ...prev, profile_picture_url }));
    }, 'Photo updated');
  }
  function remove() {
    action.run(async () => {
      const result = await account.profile({ profile_picture_url: null });
      setUser(result.user);
    }, 'Photo removed');
  }
  return (
    <>
      <div className="row photo">
        <Avatar person={user} />
        <div>
          {demo ? (
            <>
              <strong>{user.name}</strong>
              <p>Sample profile</p>
            </>
          ) : (
            <>
              <input
                type="file"
                hidden
                accept="image/jpeg,image/png"
                aria-label="Profile photo"
                ref={input}
                onChange={select}
              />
              <div className="row wrap">
                <button
                  disabled={action.busy}
                  className="text-btn"
                  onClick={() => input.current.click()}
                >
                  <Camera size={16} />
                  Choose photo
                </button>
                {user.profile_picture_url && (
                  <button disabled={action.busy} className="text-btn danger" onClick={remove}>
                    Remove
                  </button>
                )}
              </div>
              <p className="small">PNG or JPEG up to 2 MB. Saved as a square.</p>
            </>
          )}
        </div>
      </div>
      <ErrorNote message={action.error} />
    </>
  );
}
