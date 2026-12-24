import { useNavigate } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { Heading } from '../components/common';
import { HabitForm } from '../components/HabitForm';
import { useAuth } from '../context/hooks';

export default function CreateHabit() {
  const nav = useNavigate();
  const { api } = useAuth();
  function back() {
    nav('/dashboard');
  }
  return (
    <div className="narrow">
      <Heading kicker="Your routine" title="New habit" />
      <div className="panel pad">
        <HabitForm
          onCancel={back}
          onSave={async (data) => {
            await api.create(data);
            back();
          }}
        />
      </div>
      <p className="helper">
        <LockKeyhole size={15} />
        Private until you choose a partner to share it with.
      </p>
    </div>
  );
}
