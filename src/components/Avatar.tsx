import React from 'react';

interface AvatarProps {
  name: string;
  color?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-2xl',
};

export function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Pastor|Sister|Brother|Bro\.?|Sis\.?|Elder|Deacon|Rev\.?)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  color = '#2F5D46',
  size = 'md',
  className = '',
}) => {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 ring-2 ring-white shadow-xs select-none ${SIZE_MAP[size]} ${className}`}
      style={{ backgroundColor: color }}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
};
