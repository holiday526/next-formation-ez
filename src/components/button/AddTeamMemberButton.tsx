import clsx from 'clsx';
import { PlusIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPersonDress } from '@fortawesome/free-solid-svg-icons/faPersonDress';
import { faPerson } from '@fortawesome/free-solid-svg-icons/faPerson';
import { addTeamMember } from '@/services/team.service';
import { faCheck, faTimes } from '@fortawesome/free-solid-svg-icons';
import { TLeague } from '@/types/team.type';

interface AddTeamMemberButtonProps {
  league: TLeague;
  onMemberAdded?: () => void;
}

const AddTeamMemberButton = ({ league, onMemberAdded }: AddTeamMemberButtonProps) => {
  const [openInput, setOpenInput] = useState(false);
  const [gender, setGender] = useState<null | 'M' | 'F'>(null);
  const [memberName, setMemberName] = useState('');

  const openForm = () => setOpenInput(true);

  const closeForm = () => {
    setOpenInput(false);
    setMemberName('');
    setGender(null);
  };

  const handleAddMember = () => {
    if (!memberName.trim() || !gender) return;

    addTeamMember({
      league,
      name: memberName.trim(),
      gender,
    });

    closeForm();

    onMemberAdded?.();
  };

  return (
    <div className='flex items-center gap-x-2'>
      {!openInput && (
        <button
          className={clsx(
            "rounded-md border border-slate-700 bg-slate-900 ",
            "pl-2 pr-3 py-1 font-medium text-white", "transition-all duration-200",
            "hover:bg-slate-800 hover:border-slate-600 active:scale-95",
            "flex items-center",
            "text-sm"
          )}
          onClick={openForm}
        >
          <PlusIcon className="h-4 w-4 mr-0.5" />
          Member
        </button>
      )}

      {openInput && (
        <>
          <input
            type="text"
            placeholder="Member name"
            className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1 text-white focus:outline-none focus:ring-2 focus:ring-slate-500 text-sm"
            style={{
              width: '10rem'
            }}
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
          />
          <span className="isolate inline-flex rounded-md shadow-xs h-full">
            <button
              type="button"
              className={clsx(
                "relative inline-flex items-center rounded-l-md px-2 py-2 text-white border border-slate-700 inset-ring-0.5 inset-ring-slate-700 focus:z-10",
                gender === 'M' ? "bg-blue-800 hover:bg-blue-700" : "bg-slate-900 hover:bg-blue-800"
              )}
              onClick={() => setGender('M')}
            >
              <span className="sr-only">Male</span>
              <FontAwesomeIcon icon={faPerson} />
            </button>
            <button
              type="button"
              className={clsx(
                "relative -ml-px inline-flex items-center rounded-r-md px-2 py-2 text-white border border-slate-700 inset-ring-0.5 inset-ring-slate-700 focus:z-10",
                gender === 'F' ? "bg-pink-800 hover:bg-pink-700" : "bg-slate-900 hover:bg-pink-800"
              )}
              onClick={() => setGender('F')}
            >
              <span className="sr-only">Female</span>
              <FontAwesomeIcon icon={faPersonDress} />
            </button>
          </span>
          <button
            className={clsx(
              "rounded-md border border-green-700 bg-green-900 ",
              "px-1 py-1.5 font-medium text-white", "transition-all duration-200",
              "flex items-center",
              "hover:bg-green-800 hover:border-green-600 active:scale-95",
            )}
            onClick={handleAddMember}
          >
            <FontAwesomeIcon size={'sm'} icon={faCheck} />
          </button>
          <button
            className={clsx(
              "rounded-md border border-red-700 bg-red-900",
              "px-1 py-1.5 font-medium text-white", "transition-all duration-200",
              "flex items-center",
              "hover:bg-red-800 hover:border-red-600 active:scale-95",
            )}
            onClick={closeForm}
          >
            <FontAwesomeIcon size={'sm'} icon={faTimes} />
          </button>
        </>
      )}
    </div>
  );
};

export default AddTeamMemberButton;