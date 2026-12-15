import React from 'react';
import type { Member } from '../types';
import { Avatar } from './Avatar';

interface AvatarStackProps {
  members: Pick<Member, 'id' | 'name' | 'avatarColor'>[];
  max?: number;
  size?: 'xs' | 'sm';
}

export const AvatarStack: React.FC<AvatarStackProps> = ({
  members,
  max = 5,
  size = 'xs',
}) => {
  const shown = members.slice(0, max);
  const extra = Math.max(0, members.length - shown.length);

  return (
    <div className="inline-flex items-center">
      <div className="flex -space-x-2">
        {shown.map((m) => (
          <Avatar
            key={m.id}
            name={m.name}
            color={m.avatarColor}
            size={size}
            className="ring-2 ring-white"
          />
        ))}
      </div>
      {extra > 0 && (
        <span className="ml-2 text-xs font-semibold text-[#6E7178] font-mono-code">
          +{extra}
        </span>
      )}
    </div>
  );
};
