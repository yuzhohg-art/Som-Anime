import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, MessageSquare, Send, Trash2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  addComment,
  deleteComment,
  fetchAnimeById,
  fetchComments,
} from '../lib/firestoreService';
import { Anime, CommentItem } from '../types/anime';

interface CommentsPageProps {
  animeId: string;
  episodeId?: string;
  episodeNumber?: number;
  onBack: () => void;
  onRequireAuth: () => void;
}

export const CommentsPage: React.FC<CommentsPageProps> = ({
  animeId,
  episodeId = '',
  episodeNumber = 0,
  onBack,
  onRequireAuth,
}) => {
  const { user, profile, isAdmin, isVerified } = useAuth();
  const { showToast } = useToast();

  const [anime, setAnime] = useState<Anime | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [a, items] = await Promise.all([
        fetchAnimeById(animeId),
        fetchComments(animeId, episodeId),
      ]);
      setAnime(a);
      setComments(items);
    } catch {
      showToast('Khalad ayaa dhacay soo dejinta faallooyinka.', 'error');
    } finally {
      setLoading(false);
    }
  }, [animeId, episodeId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isVerified) {
      onRequireAuth();
      return;
    }
    const clean = text.trim();
    if (!clean) {
      showToast('Fadlan qor faalladaada ka hor dirista.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await addComment({
        animeId,
        episodeId,
        episodeNumber,
        userId: user.uid,
        authorName:
          profile?.displayName ||
          user.displayName ||
          user.email?.split('@')[0] ||
          'Isticmaale',
        text: clean,
      });
      setText('');
      showToast('Faalladaada waa la diray!', 'success');
      const items = await fetchComments(animeId, episodeId);
      setComments(items);
    } catch {
      showToast('Khalad ayaa dhacay dirista faallada.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      showToast('Faallada waa la tirtiray.', 'success');
    } catch {
      showToast('Khalad ayaa dhacay tirtirista faallada.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#141B24] flex flex-col">
      <header className="sticky top-0 z-30 h-14 bg-[#1F2A38] border-b border-white/10 px-2 sm:px-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-white hover:bg-white/5 shrink-0"
          aria-label="Dib u noqo"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-sm sm:text-base font-bold text-white truncate">
            {episodeNumber > 0
              ? `Faallooyinka Xalqadda : ${episodeNumber}`
              : episodeId
              ? 'Faallooyinka Xalqadda'
              : 'Faallooyinka Anime-ga'}
          </h1>
          {anime && (
            <p className="text-xs text-[#94A3B8] truncate">{anime.title}</p>
          )}
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto p-4 pb-24 space-y-3 overflow-y-auto">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-[#1F2A38] animate-pulse" />
            ))}
          </div>
        ) : comments.length === 0 ? (
          <div className="min-h-[55vh] flex flex-col items-center justify-center text-center space-y-2.5">
            <MessageSquare className="w-10 h-10 text-[#94A3B8]/50" />
            <p className="text-base font-bold text-white">Wali wax faallo ah laguma qorin</p>
            <p className="text-sm text-[#94A3B8]">
              Noqo qofka ugu horreeya ee ka faallooda!
            </p>
          </div>
        ) : (
          comments.map((comment) => {
            const canDelete = Boolean(user && (isAdmin || comment.userId === user.uid));
            return (
              <div
                key={comment.id}
                className="p-4 rounded-xl bg-[#1F2A38] border border-white/5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-[#0091EA]/20 text-[#0091EA] flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4" />
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-white truncate">
                      {comment.authorName}
                    </span>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(comment.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#94A3B8] hover:text-[#EF4444] rounded-lg"
                      aria-label="Tirtir faallada"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-sm text-white/90 leading-relaxed break-words">
                  {comment.text}
                </p>
              </div>
            );
          })
        )}
      </main>

      {/* Sticky Bottom Input Bar */}
      <div className="sticky bottom-0 z-20 bg-[#18212D] border-t border-white/10 p-3 sm:p-4">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          {user && isVerified ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000}
                placeholder="Qor faalladaada halkan..."
                className="flex-1 min-h-[46px] px-4 rounded-lg bg-[#141B24] border border-white/10 text-sm text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#0091EA]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-w-[46px] min-h-[46px] flex items-center justify-center rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white disabled:opacity-60"
                aria-label="Dir faallada"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onRequireAuth}
              className="w-full min-h-[46px] rounded-lg bg-[#0091EA] hover:bg-[#1E88E5] text-white text-sm font-semibold"
            >
              Soo gal si aad u qorto faallo
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
