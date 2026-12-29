// The drones keep their show friendly. The words are written backwards, so that nobody has to read them here.

const backwards = (list: string) => new Set(list.split(' ').map((word) => [...word].reverse().join('')));

const SEXUAL = backwards(
  'sinep anigav kcid boob ytoob tit stit seittit yssup muc smuc xes yxes nrop onrop hpmyn edun ytidun dekan msagro noitalucaje noitcere citore elohssa ssa ttub elohttub msdb hsitef bojwolb bojdnah rekooh etutitsorp erohw esuoherohw tuls reppirts esaetpirts iatneh sirotilc mutorcs elcitset selcitset reggub elihpodep elihpodeap lana suna kcuf gnikcuf rekcuf reknaw gniknaw etabrutsam gnitabrutsam noitabrutsam odlid rotarbiv tsaerb mosob latineg slatineg modnoc kcoc sretooh',
); // prettier-ignore
const HATEFUL = backwards(
  'izan sizan reltih akitsaws kkk nalk xulk reggin aggin sreggin ekik sekik cips scips knihc sknihc koog toggaf stoggaf gaf sgaf ekyd hcsnemretnu ediconeg gnihcnyl tsuacoloh ztiwhcsua tsirorret stsirorret tsicsaf stsicsaf tsicamerpus stsicamerpus',
); // prettier-ignore

export type Refusal = 'sexual' | 'hateful';
export const REFUSALS: Readonly<Record<Refusal, string>> = {
  sexual: 'The drones keep their show family-friendly. How about a dragon?',
  hateful: 'The drones never fly against anybody. How about a dove?',
};

/** Whether the drones would rather not show this. */
export function refusal(prompt: string): Refusal | undefined {
  const words = prompt.toLowerCase().normalize('NFKD').split(/[^a-z]+/).flatMap((word) => [word, word.replace(/s$/, '')]);
  if (words.some((word) => HATEFUL.has(word)) || /white (power|supremacy)|heil /i.test(prompt)) return 'hateful';
  if (words.some((word) => SEXUAL.has(word)) && !/pussy ?(cat|willow)|(blue|great|coal) tit|naked mole|chicken breast|sex(tant|tet)/i.test(prompt)) return 'sexual';
  return undefined;
}
