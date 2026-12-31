'use client';
// A quiz to send to friends: the drones form ten secret shapes.
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BASE } from '../base';
import { ROUNDS, questions, type Question } from '../match/quiz';
import { withTheater } from './useShow';

const LOOK = 1500; // milliseconds to see the right answer

export function Quiz() {
  const [all, setAll] = useState<readonly Question[]>([]);
  const [round, setRound] = useState(-1); // before the start
  const [picked, setPicked] = useState<string>();
  const [score, setScore] = useState(0);
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => {
    withTheater((theater) => theater.expectWords()); // stops the programme
    return () => clearTimeout(timer.current);
  }, []);

  const begin = () =>
    withTheater((theater) => {
      const made = questions(theater.library);
      setAll(made), setScore(0), setPicked(undefined), setRound(0);
      theater.secret(made[0]!.entry);
    });
  const question = all[round];
  const pick = useCallback(
    (answer: string) => {
      if (!question || picked) return;
      setPicked(answer);
      if (answer === question.entry.names[0]) setScore((score) => score + 1);
      withTheater((theater) => theater.reveal(question.entry));
      timer.current = window.setTimeout(() => {
        const next = all[round + 1];
        setPicked(undefined), setRound(round + 1);
        if (next) withTheater((theater) => theater.secret(next.entry));
      }, LOOK);
    },
    [all, picked, question, round],
  );
  useEffect(() => {
    const press = ({ key }: KeyboardEvent) => {
      const answer = question?.answers[Number(key) - 1];
      if (answer) pick(answer);
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [pick, question]);

  const share = async () => {
    const url = `${location.origin}${BASE}/quiz/`;
    const text = `I recognized ${score} of ${ROUNDS} shapes made of 2,000 drones. How many do you get?`;
    if (matchMedia('(pointer: coarse)').matches && 'share' in navigator) return navigator.share({ title: 'SkyPrompt', text, url }).catch(() => {});
    await navigator.clipboard.writeText(`${text} ${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  if (round < 0)
    return (
      <section className="quiz" data-start>
        <h1>What do the drones show?</h1>
        <p>{ROUNDS} secret shapes, four answers each.</p>
        <button type="button" className="yes" onClick={begin}>
          Start
        </button>
      </section>
    );
  if (!question)
    return (
      <section className="quiz">
        <h1>
          You recognized {score} of {all.length}
        </h1>
        <p>{score === all.length ? 'Perfect. The drones are proud.' : score >= 0.7 * all.length ? 'Sharp eyes.' : 'It is dark out there.'}</p>
        <div>
          <button type="button" className="yes" onClick={() => void share()}>
            {copied ? 'Copied' : 'Challenge a friend'}
          </button>
          <button type="button" onClick={begin}>
            Play again
          </button>
          <Link href="/">Type your own</Link>
        </div>
      </section>
    );
  const right = question.entry.names[0];
  return (
    <section className="quiz" aria-label={`Shape ${round + 1} of ${all.length}`}>
      <ol className="answers">
        {question.answers.map((answer) => (
          <li key={answer}>
            <button type="button" disabled={picked !== undefined} data-state={!picked ? undefined : answer === right ? 'right' : answer === picked ? 'wrong' : 'other'} onClick={() => pick(answer)}>
              {answer}
            </button>
          </li>
        ))}
      </ol>
      <p role="status">
        {round + 1} of {all.length}, {score} right
      </p>
    </section>
  );
}
