import { ROLE_LABELS } from '../data/mock';
import type { RoleName } from '../types/redigo';

const ROLE_ORDER: RoleName[] = ['player', 'host', 'gor_manager', 'admin'];

interface RoleSelectorProps {
  selectedRole: RoleName;
  onSelectRole: (role: RoleName) => void;
}

export function RoleSelector({
  selectedRole,
  onSelectRole,
}: RoleSelectorProps) {
  return (
    <div className="flex flex-col gap-2 pt-1">
      <span className="text-xs font-bold uppercase tracking-wider text-ink/50">
        Login as
      </span>
      <div
        role="radiogroup"
        aria-label="Login role"
        className="grid grid-cols-2 sm:inline-flex sm:flex-wrap items-center gap-1.5 p-1.5 rounded-3xl sm:rounded-full bg-surface shadow-pill"
      >
        {ROLE_ORDER.map((role) => {
          const isActive = selectedRole === role;
          return (
            <button
              key={role}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelectRole(role)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-ink text-white shadow-sm'
                  : 'text-ink/65 hover:text-ink hover:bg-canvas'
              }`}
            >
              {ROLE_LABELS[role]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
