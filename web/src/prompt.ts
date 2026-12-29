export const LONGEST_TEXT = 60;

/** The text between any kind of quotes, which is written in the sky. Undefined if there are none. */
export function quoted(prompt: string): string | undefined {
  const text = /["“”„«»](.*?)["“”„«»]/su.exec(prompt)?.[1] ?? /^['‘’](.+)['‘’]$/su.exec(prompt)?.[1];
  return text?.replace(/\s+/gu, ' ').trim();
}
