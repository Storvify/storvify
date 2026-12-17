import { useBook, useBookAudio, useBookChapters, useChapterTrack } from '@storvify/api-client';
import { sentences, type ChapterWord } from '@storvify/shared';
import { useMemo } from 'react';
import { useI18n } from '../../i18n/i18n';
import { usePlayer } from './use-player';

const NO_WORDS: ChapterWord[] = [];

/** Teksterne om den bog, der spilles, og kapitlets sætninger og ord. Alt ligger allerede i cachen. */
export function useNowPlaying(bookId: string) {
  const { t } = useI18n();
  const { chapterIndex } = usePlayer();
  const { data: book } = useBook(bookId);
  const { data: text } = useBookChapters(bookId);
  const { data: audio } = useBookAudio(bookId);
  const chapterId = audio?.chapters.find((chapter) => chapter.index === chapterIndex)?.chapterId ?? null;
  const { data: track } = useChapterTrack(bookId, chapterId);
  const chapter = text?.chapters.find((item) => item.index === chapterIndex);
  const lines = useMemo(() => (chapter ? sentences(chapter) : []), [chapter]);
  return {
    book,
    chapterTitle: chapter?.title ?? '',
    chapterLabel: text ? t('player.chapter', { current: chapterIndex + 1, total: text.chapters.length }) : '',
    voice: !audio
      ? ''
      : audio.voice === 'own'
        ? t('player.ownVoice')
        : t('player.stockVoice', { name: t(`sample.voices.${audio.voice}`) }),
    lines,
    words: track?.words ?? NO_WORDS,
  };
}
