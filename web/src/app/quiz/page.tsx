import type { Metadata } from 'next';

const title = 'What do the drones show?';
const description = '2,000 drones form ten secret shapes in the night sky. How many do you recognize?';
export const metadata: Metadata = { title: 'Quiz', description, openGraph: { title, description } };

/** The quiz is played in the sky itself, see components/Quiz.tsx. */
export default function Page() {
  return null;
}
