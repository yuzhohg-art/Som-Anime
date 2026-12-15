import React from 'react';
import { Star } from 'lucide-react';
import { Anime } from '../types/anime';
import { SafePosterImage } from './SafePosterImage';

interface AnimePosterCardProps {
  anime: Anime;
  layout?: 'grid' | 'list';
  onClick: () => void;
}

function getStatusColorClass(status: string): string {
  if (status === 'Socda') return 'text-sky-400 font-medium';
  if (status === 'Dhammaaday') return 'text-emerald-400 font-medium';
  return 'text-[#94A3B8]';
}

export const AnimePosterCard: React.FC<AnimePosterCardProps> = ({
  anime,
  layout = 'grid',
  onClick,
}) => {
  const episodeLabel =
    anime.latestEpisodeNumber > 0
      ? anime.latestEpisodeSuffix
        ? `Xalqadda : ${anime.latestEpisodeNumber} ${anime.latestEpisodeSuffix}`
        : `Xalqadda : ${anime.latestEpisodeNumber}`
      : anime.type === 'Filim'
      ? 'Filim'
      : 'Wali xalqad malahan';

  const ratingText =
    anime.averageRating > 0 ? anime.averageRating.toFixed(2).replace(/\.00$/, '') : '0.0';

  if (layout === 'list') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full flex items-center gap-3.5 p-2.5 rounded-lg bg-[#1F2A38] hover:bg-[#232F3E] border border-white/5 text-left transition-all active:scale-[0.99]"
      >
        <div className="relative w-16 aspect-[2/3] rounded-lg overflow-hidden bg-[#141B24] border border-white/5 shrink-0">
          <SafePosterImage
            src={anime.posterUrl}
            alt={anime.title}
            iconClassName="w-6 h-6 opacity-70"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-sm font-semibold text-white truncate">{anime.title}</h3>
          <p className="text-xs text-[#94A3B8] truncate">{episodeLabel}</p>
          <div className="flex items-center gap-2 text-xs">
            <span className={getStatusColorClass(anime.status)}>{anime.status}</span>
            <span className="text-[#94A3B8]" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums text-white font-medium">
              <Star className="w-3.5 h-3.5 fill-[#FBC02D] text-[#FBC02D]" />
              {ratingText}
            </span>
          </div>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full text-left focus:outline-none active:scale-[0.98] transition-transform duration-150"
    >
      <div className="relative w-full aspect-[2/3] rounded-lg overflow-hidden bg-[#1F2A38] border border-white/5 shadow-md">
        <SafePosterImage
          src={anime.posterUrl}
          alt={anime.title}
          fallbackTitle={anime.title}
          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/90 via-black/40 to-transparent flex items-end p-2">
          <span className="text-[11px] sm:text-xs font-semibold text-white leading-tight line-clamp-1">
            {episodeLabel}
          </span>
        </div>
      </div>

      <div className="mt-1.5 space-y-0.5 px-0.5">
        <h3 className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#0091EA] transition-colors">
          {anime.title}
        </h3>
        <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
          <span className={`truncate ${getStatusColorClass(anime.status)}`}>{anime.status}</span>
          <span className="inline-flex items-center gap-1 shrink-0 tabular-nums font-medium text-white/90">
            <Star className="w-3 h-3 fill-[#FBC02D] text-[#FBC02D]" />
            {ratingText}
          </span>
        </div>
      </div>
    </button>
  );
};

