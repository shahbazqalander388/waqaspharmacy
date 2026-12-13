import React from 'react';
import { Star } from 'lucide-react';

const DynamicStarBar = ({ rating, sizeClass = 'w-5 h-5' }) => {
  const clamped = Math.max(0, Math.min(5, Number(rating) || 0));

  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`Rated ${clamped.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const fillPercent = Math.max(0, Math.min(1, clamped - (starIndex - 1))) * 100;

        return (
          <span key={starIndex} className={`relative inline-block ${sizeClass}`}>
            <Star className={`${sizeClass} text-slate-200 fill-slate-200`} aria-hidden="true" />
            {fillPercent > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fillPercent}%` }}
              >
                <Star
                  className={`${sizeClass} text-amber-400 fill-amber-400`}
                  aria-hidden="true"
                />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
};

export default DynamicStarBar;
