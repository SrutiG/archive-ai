import { isPants } from '../../domain/outfitChecks';
import {
  type OtherWay, LONG_COAT, hasFabric, hasShape, hasStretchyWaist, isBlazer, isDelicate, isFullSkirt, isLoose, isPuffer, isRoomy, isSkinnyBelt, isSportswear,
  isWarmCoat, standsOutFrom,
} from './pieceKinds';
import { COLD_ENOUGH_TO_BELT_A_COAT, OUTDOORS_ALL_THE_TIME, canBeBelted } from './coatBelts';
import { ONE_ARM } from './seenAs';

/** They are only comfortable for a while, with nothing to carry. */
const AN_EXHIBITION = /galler|museum|exhibit/i;

export const COAT_AND_BLAZER_WAYS: OtherWay[] = [
  {
    name: 'one arm out of a shirt, sweater or coat',
    how: 'with only one arm in, the other side under the arm and held by a belt, over a sweater',
    steps: 'Put one arm in its sleeve and pass the other side of the coat under your free arm. Buckle a belt over it at the waist and tuck the empty sleeve into the belt.',
    boldness: 'surprise',
    seenAs: ONE_ARM,
    onlyFor: AN_EXHIBITION,
    from: 45,
    to: 62,
    suits: item => item.category === 'Outerwear' && hasShape(item, ...LONG_COAT) && !hasShape(item, 'hooded') && !isPuffer(item) && isLoose(item),
  },
  {
    name: 'a coat as a belted cape',
    how: 'as a cape with both arms free, with the belt closing only the front of it, over long sleeves',
    steps: 'Hang the coat on your shoulders. Pass a belt under the back of the coat, around your own waist, and buckle it over the two front edges. The back swings loose and your arms stay free.',
    boldness: 'surprise',
    seenAs: /as a cape with|arms free|clos\w+ only the front/i,
    onlyFor: AN_EXHIBITION,
    from: 45,
    to: 62,
    suits: item => item.category === 'Outerwear' && hasShape(item, ...LONG_COAT) && !hasShape(item, 'hooded') && !isPuffer(item) && item.fit !== 'slim',
  },
  {
    name: 'two coats under one belt',
    how: 'over the heavier coat, sleeves inside sleeves, with one belt around both coats, so that both collars and both hems can be seen',
    boldness: 'bold',
    seenAs: /both coats|both collars|inside sleeves|sleeves? inside/i,
    onlyFor: OUTDOORS_ALL_THE_TIME,
    to: 32,
    suits: item => item.subCategory === 'Trench' && isRoomy(item) && item.warmth !== 'warm',
    goesWith: (coat, trench) => isWarmCoat(coat) && !isPuffer(coat) && !isRoomy(coat) && !hasShape(coat, 'hooded') && standsOutFrom(coat, trench),
  },
  {
    name: 'a coat closed only at the top',
    how: 'with only its highest button closed, so that it falls open in a wide triangle over a slim outfit',
    boldness: 'balanced',
    seenAs: /highest button|triangle/i,
    from: 45,
    to: 60,
    suits: item => item.subCategory === 'Coat' && hasShape(item, ...LONG_COAT) && !hasShape(item, 'hooded'),
  },
  {
    name: 'a skirt over a coat',
    how: 'over the closed, slim coat as the outermost layer, like a gown',
    steps: 'Close the coat, step into the skirt and pull it up over the coat to your waist. Smooth the hem of the coat flat under it. The waistband needs room for the coat.',
    boldness: 'surprise',
    seenAs: /outermost|\bgown\b/i,
    // The skirt has to come off before the coat can
    onlyFor: OUTDOORS_ALL_THE_TIME,
    to: 32,
    suits: item => isFullSkirt(item) && (isRoomy(item) || hasStretchyWaist(item)),
    goesWith: coat => isWarmCoat(coat) && ['slim', 'tailored', 'regular'].includes(coat.fit ?? '') && !hasShape(coat, 'hooded') && !isPuffer(coat),
  },
  {
    name: 'a belt around a coat collar',
    how: 'buckled around the turned-up collar of the coat, like a funnel neck, in place of a scarf, only if it is long enough to close there loosely',
    steps: 'Turn the collar up and wrap the belt around it, twice if it is long. Buckle it at the side of your neck, loose enough to fit two fingers under it, and let the end hang.',
    boldness: 'bold',
    seenAs: /collar.*funnel|around (the|your|its) (\S+ )?collar/i,
    to: 45,
    suits: isSkinnyBelt,
    goesWith: coat => isWarmCoat(coat) && hasShape(coat, 'lapel', 'collared'),
  },
  {
    name: 'a belt high over a coat',
    how: 'high on the ribs over the closed coat, in place of the waist, so that everything below it looks longer',
    boldness: 'balanced',
    seenAs: /\bribs\b/i,
    onlyFor: OUTDOORS_ALL_THE_TIME,
    to: COLD_ENOUGH_TO_BELT_A_COAT,
    suits: item => item.subCategory === 'Belt',
    goesWith: coat => canBeBelted(coat) && !isRoomy(coat) && !hasFabric(coat, ['leather', 'suede']),
  },
  {
    name: 'a jacket tied across the chest',
    how: 'hanging at the back, with its sleeves tied across the chest, over a top that is warm enough by itself, until it gets cooler',
    boldness: 'balanced',
    seenAs: /across (the|your) chest/i,
    from: 60,
    to: 72,
    suits: item => item.subCategory === 'Jacket' && item.warmth !== 'warm' && !hasShape(item, 'hooded', 'mid-thigh') && item.fit !== 'oversized',
  },
  {
    name: 'a cardigan or blazer upside down',
    how: 'upside down, with its hem around the neck as a huge draped collar and a belt at the waist, over a slim top and with no coat, only if it is soft and has no thick shoulder pads',
    steps:
      'Turn the blazer so that the hem is up and swing it behind you, with the lining against your back. Put your arms in the sleeves. The hem now lies around your neck: fold it back like a big collar. Close it at the waist with a belt, so that the lapels hang over your hips.',
    boldness: 'surprise',
    seenAs: /upside down/i,
    // Cooler than that, it needs a coat, which hides the collar
    from: 55,
    to: 70,
    suits: item => isBlazer(item) && item.warmth !== 'warm' && !isDelicate(item) && isLoose(item),
  },
  {
    name: 'a blazer tucked in',
    how: 'buttoned and tucked into the high-waisted pants like a shirt, over a slim top, with a belt',
    boldness: 'balanced',
    seenAs: /tucked? (it )?into .*(pants|trousers).*like a shirt|tuck.* into .*high-waisted|like a shirt/i,
    from: 50,
    to: 75,
    suits: item => isBlazer(item) && item.warmth === 'lightweight' && !isRoomy(item),
    goesWith: pants => isPants(pants) && !isSportswear(pants) && hasShape(pants, 'high-rise'),
  },
];
