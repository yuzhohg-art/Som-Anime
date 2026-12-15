export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

/**
 * Parses SRT (00:01:23,450) or VTT (00:01:23.450 or 01:23.450) timestamp into seconds.
 */
function parseTimestamp(raw: string): number | null {
  try {
    const cleaned = raw.trim();
    const match = cleaned.match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
    if (!match) return null;

    const hours = match[1] ? Number(match[1]) : 0;
    const minutes = Number(match[2]);
    const seconds = Number(match[3]);
    const msRaw = match[4] ? match[4].padEnd(3, '0') : '0';
    const milliseconds = Number(msRaw);

    if (
      !Number.isFinite(hours) ||
      !Number.isFinite(minutes) ||
      !Number.isFinite(seconds) ||
      !Number.isFinite(milliseconds) ||
      hours < 0 ||
      minutes < 0 ||
      seconds < 0 ||
      milliseconds < 0
    ) {
      return null;
    }

    return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000;
  } catch {
    return null;
  }
}

/**
 * Strips basic HTML/VTT/ASS formatting tags and decodes common entities while keeping UTF-8 text intact.
 */
function cleanCueText(raw: string): string {
  const withoutTags = raw
    // Remove ASS override tags like {\an8}
    .replace(/\{\\[^}]*\}/g, '')
    // Remove HTML/VTT tags like <i>, <b>, <font color="...">, </font>, <c.yellow>, <v Name>
    .replace(/<\/?[a-zA-Z][^>]*>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');

  return withoutTags
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Parses .srt or .vtt subtitle text into sorted SubtitleCue[] items safely, skipping any malformed blocks.
 */
export function parseSubtitles(rawText: string): SubtitleCue[] {
  if (!rawText || typeof rawText !== 'string') return [];

  try {
    const normalized = rawText
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n');

    const blocks = normalized.split(/\n{2,}/);
    const cues: SubtitleCue[] = [];

    for (const block of blocks) {
      try {
        const lines = block
          .split('\n')
          .map((l) => l.trimEnd())
          .filter((l) => l.trim().length > 0);

        if (lines.length === 0) continue;

        const firstTrimmed = lines[0].trim();
        if (
          firstTrimmed.startsWith('WEBVTT') ||
          firstTrimmed.startsWith('NOTE') ||
          firstTrimmed.startsWith('STYLE') ||
          firstTrimmed.startsWith('REGION')
        ) {
          continue;
        }

        const timingIndex = lines.findIndex((line) => line.includes('-->'));
        if (timingIndex === -1) continue;

        const timingLine = lines[timingIndex];
        const arrowParts = timingLine.split('-->');
        if (arrowParts.length < 2) continue;

        const startStr = arrowParts[0].trim();
        // End timestamp may have VTT cue settings after whitespace (e.g. "00:01:26.100 align:start")
        const endStr = arrowParts[1].trim().split(/\s+/)[0];
        if (!startStr || !endStr) continue;

        const start = parseTimestamp(startStr);
        const end = parseTimestamp(endStr);
        if (start === null || end === null || end < start) continue;

        const textLines = lines.slice(timingIndex + 1).join('\n');
        const text = cleanCueText(textLines);
        if (!text) continue;

        cues.push({ start, end, text });
      } catch {
        // Safely skip any malformed cue block
        continue;
      }
    }

    cues.sort((a, b) => a.start - b.start);
    return cues;
  } catch {
    return [];
  }
}

/**
 * Finds the active subtitle text for a given playback timestamp (in seconds).
 */
export function findActiveCueText(cues: SubtitleCue[], currentTime: number): string {
  if (!Array.isArray(cues) || !cues.length || !Number.isFinite(currentTime)) return '';

  const active: string[] = [];
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (!cue) continue;
    if (cue.start > currentTime) break;
    if (currentTime >= cue.start && currentTime <= cue.end) {
      active.push(cue.text);
    }
  }
  return active.join('\n');
}
