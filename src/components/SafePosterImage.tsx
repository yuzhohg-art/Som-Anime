import React, { useEffect, useState } from 'react';
import { Film } from 'lucide-react';

interface SafePosterImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  iconClassName?: string;
  lazy?: boolean;
}

export const SafePosterImage: React.FC<SafePosterImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  iconClassName = 'w-7 h-7 opacity-70',
  lazy = true,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 bg-gradient-to-br from-[#232F3E] to-[#141B24] text-[#94A3B8]">
        <Film className={iconClassName} />
        {fallbackTitle && (
          <span className="text-[11px] text-center line-clamp-2 font-medium leading-tight">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
