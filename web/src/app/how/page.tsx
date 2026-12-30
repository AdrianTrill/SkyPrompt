import { readFileSync } from 'node:fs';
import type { Metadata } from 'next';
import { BASE } from '../../base';
import { Picture } from '../../components/Picture';
import { Sheet } from '../../components/Sheet';

export const metadata: Metadata = { title: 'How it works' };

const CODE = 'https://github.com/AdrianTrill/SkyPrompt';
const read = <T,>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T; // when the site is built

interface Flight {
  drones: number;
  browser_ms: number;
  scipy_ms: number;
  closest_m: number;
  near_crashes: number;
  near_crashes_random_spots: number;
}
const number = (value: number) => Math.round(value).toLocaleString('en');

export default function Page() {
  const flights = read<{ flights: Flight[] }>('../results/planner.json').flights.filter(({ drones }) => drones === 2000);
  const shapes = read<[string[], string, string][]>('public/library/shapes.json');
  const example = shapes.findIndex(([names]) => names[0] === 'cat on a skateboard');
  const slowest = Math.max(...flights.map((flight) => flight.browser_ms));
  const closest = Math.min(...flights.map((flight) => flight.closest_m));
  const random = Math.min(...flights.map((flight) => flight.near_crashes_random_spots));
  const faster = Math.min(...flights.map((flight) => flight.scipy_ms / flight.browser_ms));
  return (
    <Sheet title="How it works">
      <article className="story">
        <h1>How it works</h1>
        <p className="lead">You type something. A moment later 2,000 simulated drones form it, and no two of them collide. Everything runs in your browser, there is no server.</p>

        <h2>1. Words become a recipe</h2>
        <p>Every shape is a short recipe, not a picture. It says which kit to use, how long the legs are, what somebody wears and what they stand on.</p>
        <div className="example">
          <pre>{shapes[example]?.[2].replaceAll(';', '\n').replace(/(.{1,34})(\s|$)/g, '$1\n').trim()}</pre>
          {example >= 0 && <Picture index={example} />}
        </div>
        <p>
          The page knows {number(shapes.length)} recipes and puts them together: “a red fox with a top hat on a sled” needs no language model. If a word is new, a small text model on your device finds the shape whose name means nearly the same, and the page says so.
        </p>

        <h2>2. A recipe becomes 2,000 places</h2>
        <p>Kits turn the recipe into simple parts such as balls, tubes and flat outlines. C++ code spreads the drones evenly over them, at least 2.2 m apart, also while wings flap and wheels turn. The same code runs in your browser as WebAssembly.</p>

        <h2>3. Nobody collides</h2>
        <p>
          Which drone flies where? The planner finds the choice with the smallest possible total of squared distances. Then straight flights at the same pace can never cross at the same moment. That is a proven theorem (
          <a href="https://doi.org/10.1177/0278364913515307">Turpin, Michael and Kumar, 2014</a>). The page still measures it: the smallest distance below the text box is live.
        </p>
        <ul className="numbers">
          <li>
            <strong>0</strong>near-crashes. With random places it would be {number(random)} or more
          </li>
          <li>
            <strong>{closest.toFixed(2)} m</strong>is the closest that two drones get in flight. Below 1.5 m counts as a near-crash
          </li>
          <li>
            <strong>{(slowest / 1000).toFixed(2)} s</strong>to plan 2,000 flights in a browser, {Math.floor(faster)} times faster than SciPy, with the same result
          </li>
        </ul>
        <p>Speed and acceleration stay within what real show drones can do. The page plays it 5 times faster, because a real flight takes a minute. You can switch that off below the text box.</p>

        <h2>4. How it got better</h2>
        <p>These are the original pictures from every stage. Nothing was made again later to look worse.</p>
        <ol className="stages">
          <li>
            <h3>The sky</h3>
            <p>From dots on a black screen to a lake at night with villages, hills and a mirror image in the waves.</p>
            <figure>
              <img src={`${BASE}/progress/sky.jpg`} alt="The heart and the motorcycle in four stages" loading="lazy" />
            </figure>
          </li>
          <li>
            <h3>The shapes</h3>
            <p>First a large language model wrote every coordinate itself. Better instructions helped, but it can&apos;t see, so heads got lost and legs floated. Now kits know how a dog, a ship or a house is built, and a recipe only says which one.</p>
            <figure>
              <img src={`${BASE}/progress/designs-short.jpg`} alt="Four prompts in five stages, from the first designs of a language model to kits" loading="lazy" />
            </figure>
          </li>
        </ol>

        <h2>5. A small model of our own</h2>
        <p>Recipes are so short that a very small language model can learn to write them. This one has 0.6 billion numbers, about a thousandth of a large one, and was trained on a MacBook. It runs when you start the project on your own computer, and designs what the library doesn&apos;t have.</p>
        <p>It can&apos;t see, so it makes five tries. Each is photographed on this very page, and a small vision model picks the best one.</p>

        <h2>Look inside</h2>
        <p>
          The code is open: <a href={CODE}>github.com/AdrianTrill/SkyPrompt</a>. The drones are simulated. No real drone was harmed, or even switched on.
        </p>
      </article>
    </Sheet>
  );
}
