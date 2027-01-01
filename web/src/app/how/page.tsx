import { readFileSync } from 'node:fs';
import type { Metadata } from 'next';
import { BASE } from '../../base';
import { NotHereYet } from '../../components/Designer';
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
interface Designer {
  recognized: number;
  of: number;
}
const number = (value: number) => Math.round(value).toLocaleString('en');

export default function Page() {
  const flights = read<{ flights: Flight[] }>('../results/planner.json').flights.filter(({ drones }) => drones === 2000);
  const shapes = read<[string[], string, string][]>('public/library/shapes.json');
  const example = shapes.findIndex(([names]) => names[0] === 'wizard fighting a dragon');
  // In the order of eval/final.py: after the second look, the first idea, and without the AI.
  const [second, first, without] = read<{ results: Designer[] }>('../results/final.json').results as [Designer, Designer, Designer];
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
        <p>Every shape is a short recipe in plain words, not a picture. It says what is there, what it looks like, and where it is.</p>
        <div className="example">
          <pre>{shapes[example]?.[2].replace(/(.{1,36})(\s|$)/g, '$1\n').trim()}</pre>
          {example >= 0 && <Picture index={example} />}
        </div>
        <p>
          The page knows {number(shapes.length)} recipes and puts them together: “a red fox with a top hat on a sled” needs no AI. If a wish is new, a small text model on your device finds the shape whose name means nearly the same, and the page says so.
        </p>

        <h2>2. A small AI thinks of the rest</h2>
        <NotHereYet />
        <p>
          For everything else there is a small language model. It says in one sentence what it has in mind, then it writes the recipe, and you can watch its sketch grow. If the page knows somebody in it, for example a lion, that lion plays the part. While the drones fly, it tries a few more ideas, looks at a picture of each, and changes the show if one of them is clearly better.
        </p>
        <p>You can also talk to it. The page itself understands “make it blue”, “add a moon” or “without the hat”. The AI also understands what people just say: “he looks tired”, “our team plays in green”, “somebody turned him into a frog”. It knows what is in the sky, and changes only what you mean.</p>
        <p>
          It has 0.6 billion numbers, about a thousandth of a large model, and was trained on a MacBook in less than four hours. A large model wrote the 6,500 examples that it learned from, looked at every picture, and fixed what nobody would recognize. It runs on your own graphics card, so what you type stays with you. It still gets things wrong, above all what a rare thing looks like.
        </p>
        <p>
          How good is it? It got {second.of} wishes that had been kept away from it. An independent model saw only the drones and had to pick the right wish out of 10. It recognized <strong>{second.recognized} of {second.of}</strong>. With the AI&apos;s first idea alone it was {first.recognized}, and without any AI, just with the closest shape that the page knows, {without.recognized}. Guessing would give {second.of / 10}.
        </p>

        <h2>3. A recipe becomes 2,000 places</h2>
        <p>Kits turn the recipe into simple parts such as balls, tubes and flat outlines. C++ code spreads the drones evenly over them, at least 2.2 m apart, also while wings flap and wheels turn. Then it gives every drawing a body: it bulges towards you like a balloon cut in half, and what is painted on it lies on top. Drag the sky to walk around it. The same code runs in your browser as WebAssembly.</p>

        <h2>4. Nobody collides</h2>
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
        <p>You can also switch off the planner. Then every drone takes any spot, and those that nearly crash turn red.</p>
        <p>Or click on a drone and ride along. With the arrow keys you fly it yourself: out of the show, through it and around it. Its place stays empty until you get off, all others keep their way, and yours slides around them.</p>

        <h2>5. How it got better</h2>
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
          <li>
            <h3>The drawings</h3>
            <p>Real drone shows draw with lines: bright edges, a softer inside, and dark gaps where one thing passes in front of another. So the lights work like that now, and animals and people were drawn again with smooth outlines, faces, and eyes that are really dark.</p>
            <figure>
              <img src={`${BASE}/progress/redrawn-short.jpg`} alt="A lion, a king, an eagle, a kangaroo, Santa Claus and a rose, before and after" loading="lazy" />
            </figure>
          </li>
          <li>
            <h3>One by one</h3>
            <p>Then more than 80 of nearly 1,200 hand-drawn things were drawn again. Now a sheep has wool, a cyclops has one eye, and the dragon that opens the show looks like one.</p>
            <figure>
              <img src={`${BASE}/progress/one-by-one-short.jpg`} alt="A dragon, a sheep, a gorilla, a cyclops, a centaur and a vampire, before and after" loading="lazy" />
            </figure>
          </li>
          <li>
            <h3>Understanding what people say</h3>
            <p>Nobody only gives orders. “He looks sad today” is about the wizard in the sky, but the AI drew something new. It learned that from thousands of remarks. In a test with new ones, it understood 10 of 24 before, and 18 now.</p>
            <figure>
              <img src={`${BASE}/progress/remarks-short.jpg`} alt="A wizard, a wedding couple and a witch in the sky, and what three remarks about them led to, before and now" loading="lazy" />
            </figure>
          </li>
          <li>
            <h3>Bodies with depth</h3>
            <p>Nearly everything was a flat drawing, and whoever rode along with a drone saw a wall of lights. Now things are round, and a lamp from the upper left shows it. Animals turn around and look at you, because a face says more than an outline.</p>
            <figure>
              <img src={`${BASE}/progress/depth-short.jpg`} alt="A cat, a lion and an elephant from the front, and a heart, an apple and a pumpkin from the side, before and after" loading="lazy" />
            </figure>
          </li>
        </ol>

        <h2>Look inside</h2>
        <p>
          The code is open: <a href={CODE}>github.com/AdrianTrill/SkyPrompt</a>. The drones are simulated. No real drone was harmed, or even switched on.
        </p>
      </article>
    </Sheet>
  );
}
