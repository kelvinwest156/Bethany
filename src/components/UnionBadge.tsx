import React from 'react';
import type { SubUnionId } from '../types';
import { SUB_UNIONS } from '../data/unions';

interface UnionBadgeProps {
  union: SubUnionId;
  size?: 'xs' | 'sm' | 'md';
  showSwatches?: boolean;
}

export const UnionBadge: React.FC<UnionBadgeProps> = ({
  union,
  size = 'xs',
  showSwatches = false,
}) => {
  const meta = SUB_UNIONS[union] || SUB_UNIONS.Associates;
  const sizeClass =
    size === 'md'
      ? 'px-3 py-1 text-xs gap-1.5'
      : size === 'sm'
        ? 'px-2.5 py-0.5 text-[11px] gap-1.5'
        : 'px-2 py-0.5 text-[10px] gap-1';

  return (
    <span
      className={`inline-flex items-center font-bold rounded-full shrink-0 tracking-wide ${sizeClass}`}
      style={{
        backgroundColor: meta.badgeBg,
        color: meta.badgeText,
        boxShadow: `inset 0 0 0 1px ${meta.badgeRing}`,
      }}
      title={`${meta.name} — ${meta.fullName} (${meta.colorSummary})`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{
          backgroundColor: meta.secondary,
          border: meta.secondary === '#FFFFFF' ? '1px solid rgba(0,0,0,0.18)' : 'none',
        }}
      />
      <span>{meta.name}</span>
      {showSwatches && meta.tertiary && (
        <span
          className="w-2 h-2 rounded-full shrink-0 border border-black/15"
          style={{ backgroundColor: meta.tertiary }}
        />
      )}
    </span>
  );
};
