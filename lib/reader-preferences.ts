export const readingFonts = {
  zhong: {label: '华文中宋', family: 'var(--latin-font),"STZhongsong","华文中宋","Noto Serif SC","Songti SC","SimSun",serif'},
  song: {label: '宋体', family: 'var(--latin-font),"SimSun","宋体","Songti SC","Noto Serif SC",serif'},
  noto: {label: '思源宋体', family: 'var(--latin-font),"Noto Serif SC","Source Han Serif SC","思源宋体","Songti SC","SimSun",serif'},
  kai: {label: '楷体', family: 'var(--latin-font),"KaiTi","楷体","STKaiti","Kaiti SC","Noto Serif SC",serif'},
} as const;

export type ReadingFont = keyof typeof readingFonts;
export type ReaderPreferences = {
  /** Legacy field remains an alias of the English source size. */
  font: number;
  englishFont: number;
  chineseFont: number;
  annotationFont: number;
  bodyTextFont: ReadingFont;
  headingFont: ReadingFont;
  noteFont: ReadingFont;
  exampleFont: ReadingFont;
  width: 'comfortable' | 'wide';
  night: boolean;
  focus: boolean;
  motion: boolean;
  translation: boolean;
};

export const defaultPreferences: ReaderPreferences = {
  font: 21, englishFont: 21, chineseFont: 18, annotationFont: 15,
  bodyTextFont: 'zhong', headingFont: 'song', noteFont: 'song', exampleFont: 'kai',
  width: 'comfortable', night: false, focus: false, motion: true, translation: true,
};

function size(value: unknown, fallback: number, min: number, max: number) {
  const n = Number(value);
  return Number.isFinite(n) && value !== null && value !== '' ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}
function font(value: unknown, fallback: ReadingFont): ReadingFont {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(readingFonts, value) ? value as ReadingFont : fallback;
}
export function normalizeReaderPreferences(value?: Record<string, unknown> | null): ReaderPreferences {
  const v = value || {};
  const englishFont = size(v.englishFont ?? v.font, defaultPreferences.englishFont, 16, 30);
  return {
    font: englishFont, englishFont,
    chineseFont: size(v.chineseFont, defaultPreferences.chineseFont, 14, 26),
    annotationFont: size(v.annotationFont, defaultPreferences.annotationFont, 12, 22),
    bodyTextFont: font(v.bodyTextFont, defaultPreferences.bodyTextFont),
    headingFont: font(v.headingFont, defaultPreferences.headingFont),
    noteFont: font(v.noteFont, defaultPreferences.noteFont),
    exampleFont: font(v.exampleFont, defaultPreferences.exampleFont),
    width: v.width === 'wide' ? 'wide' : 'comfortable',
    night: typeof v.night === 'boolean' ? v.night : defaultPreferences.night,
    focus: typeof v.focus === 'boolean' ? v.focus : defaultPreferences.focus,
    motion: typeof v.motion === 'boolean' ? v.motion : defaultPreferences.motion,
    translation: typeof v.translation === 'boolean' ? v.translation : defaultPreferences.translation,
  };
}

export function readerPreferenceStyles(prefs: ReaderPreferences): Record<string, string> {
  return {
    '--reader-en-size': prefs.englishFont + 'px',
    '--reader-zh-size': prefs.chineseFont + 'px',
    '--reader-note-size': prefs.annotationFont + 'px',
    '--prose-font': readingFonts[prefs.bodyTextFont].family,
    '--heading-font': readingFonts[prefs.headingFont].family,
    '--note-font': readingFonts[prefs.noteFont].family,
    '--example-font': readingFonts[prefs.exampleFont].family,
  };
}
