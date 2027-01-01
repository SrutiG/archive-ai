export interface HowToStep {
  title: string;
  text: string;
  /** Where the drawing is seen from. */
  view: string;
  /** What the drawing shows, for a screen reader. */
  drawing: string;
  /** Set when it takes the place of earlier steps, and so has no number. */
  isAlternative?: boolean;
}

export interface HowToGuide {
  title: string;
  /** What the person needs. */
  intro: string;
  /** What is blue and what is orange in every drawing, so that a crossing can be followed. */
  blue: string;
  orange: string;
  steps: HowToStep[];
  tips: { title: string; paragraphs: string[] }[];
  sourcesIntro: string;
  sources: { name: string; url: string }[];
}

const FRONT = 'From the front';
const BACK = 'From the back';
const FLAT = 'Laid flat';
const CHECKED_AGAINST = 'Steps checked against';
const WARDROBE_CONSULTANT = {
  name: 'The Wardrobe Consultant',
  url: 'https://www.thewardrobeconsultant.com/blog/how-to-tie-one-on-the-fashion-girls-guide-to-tying-a-sweater',
};
const NECK_FOLDED = 'A sweater laid flat with its neck and shoulders folded down behind it, so that the sleeves stick out from the top corners';

/**
 * By the name that the server gives a piece in `worn`. The drawings are in public/static/how-to, named after the
 * guide and the step. The server can be newer than this page and name a guide that is not here.
 */
export const HOW_TO_GUIDES: Partial<Record<string, HowToGuide>> = {
  'strapless-shirt': {
    title: 'Shirt as a strapless top',
    intro: 'You need a button-up with long sleeves, in a firm fabric that you cannot see through. The buttons and the tied sleeves hold it up.',
    blue: 'your left sleeve',
    orange: 'your right sleeve',
    steps: [
      {
        title: 'Wrap it around you',
        text: 'Keep your arms out of the sleeves. Hold the open shirt behind you with the collar up, and bring both sides forward under your arms.',
        view: FRONT,
        drawing: 'The open shirt is behind the body, below the arms, with its sleeves empty',
      },
      {
        title: 'Button it down',
        text: 'Start with the button at the fullest part of your bust and go down to the hem. Leave the buttons above it open.',
        view: FRONT,
        drawing: 'The shirt is buttoned under the arms and the sleeves hang empty at the sides',
      },
      {
        title: 'Fold the top inside',
        text: 'Fold the collar, and everything above that first button, down inside the shirt. The top edge should be straight all around.',
        view: BACK,
        drawing: 'The collar is folded down inside the shirt',
      },
      {
        title: 'Twist and cross the sleeves',
        text: 'Twist each sleeve like a rope. Cross them behind your back and pull them snug.',
        view: BACK,
        drawing: 'The two twisted sleeves cross each other and go around to the front',
      },
      {
        title: 'Tie them in front',
        text: 'Bring the ends to the front, where each sleeve is now on the other side. Tie a small knot over the top button, and a second one if they are long enough.',
        view: FRONT,
        drawing: 'The sleeves, now on the opposite sides, are tied in a small knot over the top button',
      },
      {
        title: 'If the sleeves do not reach',
        text: 'Skip steps 4 and 5. Bring each sleeve straight to the front from its own side and tie them over the top button. This pulls less tightly, so the buttoned shirt has to be snug already.',
        view: FRONT,
        drawing: 'Each sleeve comes straight to the front from its own side, without crossing behind, and they are tied over the top button',
        isAlternative: true,
      },
    ],
    tips: [
      {
        title: 'Which shirt works',
        paragraphs: [
          'Hold the sleeves behind you before you start. A roomy shirt with long sleeves can cross them and still reach the front. A slimmer one needs the way without crossing.',
          'A stretchy or slightly sheer shirt shows every fold underneath.',
        ],
      },
      {
        title: 'Before you go out',
        paragraphs: ['Raise both arms, then sit down. If the shirt slides, pull the sleeves tighter and tie them again.'],
      },
    ],
    sourcesIntro: CHECKED_AGAINST,
    sources: [
      { name: 'Brit + Co', url: 'https://www.brit.co/10-ways-to-style-a-men-s-shirt/' },
      { name: 'Cut Out + Keep', url: 'https://cutoutandkeep.net/projects/no-sew-shirt/versions/23/print' },
    ],
  },
  headscarf: {
    title: 'Scarf as a headscarf',
    intro: 'You need a square scarf. One of 60 cm or more is easiest to tie.',
    blue: 'your left end',
    orange: 'your right end',
    steps: [
      {
        title: 'Fold it into a triangle',
        text: 'Fold the square from corner to corner. The long edge has an end on each side, and the point is opposite.',
        view: FLAT,
        drawing: 'A square scarf folded from corner to corner into a triangle',
      },
      {
        title: 'Lay it on your head',
        text: 'Put the long edge along your hairline, with the point hanging down behind. Let the two ends hang behind your ears.',
        view: FRONT,
        drawing: 'The long folded edge lies along the hairline and both ends hang at the sides',
      },
      {
        title: 'Bring the ends behind',
        text: 'Take both ends to the back of your neck and cross them over the point, so that the point stays underneath.',
        view: BACK,
        drawing: 'Both ends come around and cross over the hanging point',
      },
      {
        title: 'Tie a double knot',
        text: 'Tie the ends twice, low at the back of your neck. Then pull the point down gently until the top lies smooth.',
        view: BACK,
        drawing: 'A double knot sits over the point, which hangs below it',
      },
    ],
    tips: [
      {
        title: 'If your scarf is small',
        paragraphs: ['A 50 cm scarf is only about 70 cm from end to end. Lay the edge a little behind your hairline, and expect a tiny knot with short ends.'],
      },
      {
        title: 'To keep it from sliding',
        paragraphs: ['Silk is slippery. Pin it with a small clip above each ear, or wear a velvet or cotton band under it.'],
      },
    ],
    sourcesIntro: CHECKED_AGAINST,
    sources: [
      { name: 'the American Cancer Society', url: 'https://www.cancer.org/cancer/managing-cancer/side-effects/hair-skin-nails/hair-loss/how-to-wear-a-scarf.html' },
      { name: 'Headcovers', url: 'https://www.headcovers.com/resources/hats-scarves/how-to-tie-a-bandana/' },
    ],
  },
  'sweater-across': {
    title: 'Sweater across the body',
    intro: 'You need a thin sweater with a crew neck or V-neck, and a slim top under it. Both arms stay out of the sleeves. Most of the sweater lies on your back, and the front shows the two sleeves and the knot.',
    blue: 'the sleeve that goes under your arm',
    orange: 'the sleeve that goes over your shoulder',
    steps: [
      {
        title: 'Fold the neck behind',
        text: 'Fold the neck and shoulders down behind the sweater, at the height of the armpits. The sleeves now start at the top corners.',
        view: FLAT,
        drawing: NECK_FOLDED,
      },
      {
        title: 'Lay it across your back',
        text: 'Keep the folded side against you. Put one top corner on your right shoulder and the other under your left arm.',
        view: BACK,
        drawing: 'The sweater hangs across the back from the right shoulder to under the left arm',
      },
      {
        title: 'Bring the sleeves to the front',
        text: 'One sleeve comes down over your shoulder. The other comes forward under your left arm. Cross them on your chest.',
        view: FRONT,
        drawing: 'One sleeve comes down over the right shoulder, the other comes around from under the left arm, and they cross on the chest',
      },
      {
        title: 'Tie one knot',
        text: 'Tie them once and pull until the sweater lies flat on your back. Let the ends hang, or tuck them under the knot.',
        view: FRONT,
        drawing: 'The two sleeves are tied in one knot on the chest and the ends hang down',
      },
    ],
    tips: [
      {
        title: 'Where the knot sits',
        paragraphs: ['Slide it to where it looks best. For a knot closer to your left hip, let more of the sleeve hang over your shoulder and pull the other one short.'],
      },
      {
        title: 'What to leave out',
        paragraphs: ['Skip hoodies and thick knits, because the knot gets bulky. A long necklace gets tangled in it.'],
      },
    ],
    sourcesIntro: CHECKED_AGAINST,
    sources: [
      WARDROBE_CONSULTANT,
      { name: 'Upstyle Daily', url: 'https://www.upstyledaily.com/diy/casual-wear/sweaters/how-to-crossbody-tie-your-sweater-without-ruining-it-44462488' },
    ],
  },
  'sweater-band': {
    title: 'Sweater as a band around the waist',
    intro: 'You need a thin, close-fitting sweater or cardigan, and something closed to wear it over, such as a buttoned coat or a long shirt. Button a cardigan first.',
    blue: 'your left sleeve',
    orange: 'your right sleeve',
    steps: [
      {
        title: 'Fold the neck behind',
        text: 'Lay it face up. Fold the neck and shoulders behind it, at the height of the armpits. The sleeves now start at the top corners.',
        view: FLAT,
        drawing: NECK_FOLDED,
      },
      {
        title: 'Fold the hem up behind',
        text: 'Fold the bottom up behind it to the top edge. You now have one flat band, with a sleeve at each end. If it is wider than your hand is long, fold the bottom once more.',
        view: FLAT,
        drawing: 'The hem is folded up behind too, which leaves a flat band with a sleeve at each end',
      },
      {
        title: 'Put the band on your stomach',
        text: 'Hold it at the narrowest part of your waist with the smooth side out. Take both sleeves around to your back.',
        view: FRONT,
        drawing: 'The flat band lies across the waist over a closed coat, and the sleeves go around to the back',
      },
      {
        title: 'Tie the sleeves behind you',
        text: 'Pull the sleeves until the band lies flat, and tie a double knot. Let the ends hang, or tuck them under the band.',
        view: BACK,
        drawing: 'The two sleeves meet behind and are tied in a double knot',
      },
    ],
    tips: [
      {
        title: 'To make it look intended',
        paragraphs: [
          'Fold it narrow and wear it over something sharp, such as a closed coat, in a color that stands out from it. Over loose, soft clothes it can look like a heating pad.',
          'A thin belt over the middle helps, and keeps it from sliding.',
        ],
      },
      {
        title: 'Which knit works',
        paragraphs: ['Choose thin cotton or wool. A thick knit turns into a roll, and a slippery one does not hold its knot.'],
      },
    ],
    sourcesIntro: 'Our own steps, with ideas from',
    sources: [
      { name: 'Who What Wear', url: 'https://www.whowhatwear.com/uk/fashion/trends/runway-styling-ideas-2026' },
      WARDROBE_CONSULTANT,
    ],
  },
  'laced-sandals': {
    title: 'Sandals laced up the leg',
    intro: 'You need flat sandals with straps, and about three meters of ribbon for each one. Satin ribbon about as wide as your finger looks best, and craft or fabric stores sell it by the meter.',
    blue: 'one end of the ribbon',
    orange: 'the other end',
    steps: [
      {
        title: 'Run it under the straps',
        text: 'Put the sandal on. Slide the ribbon under the front straps and pull it through until both ends are the same length.',
        view: FRONT,
        drawing: 'The ribbon runs under the straps of the sandal and comes out on both sides, with ends of the same length',
      },
      {
        title: 'Cross it over your ankle',
        text: 'Cross the ends on the front of your ankle. Take them around, cross them behind it and bring them forward again. This first turn holds the rest, so pull it snug.',
        view: FRONT,
        drawing: 'The ends cross on the front of the ankle and go around behind it',
      },
      {
        title: 'Keep crossing up your leg',
        text: 'Cross them in front, then behind, a little higher each time. Three more crossings in front reach your knee. Leave the same gap between them.',
        view: FRONT,
        drawing: 'The ends cross on the front of the leg three more times, and go around behind it each time',
      },
      {
        title: 'Tie it just below the knee',
        text: 'Cross the ends behind your leg once more, where it gets narrower below the knee. Bring them to the front and tie a double knot or a bow.',
        view: FRONT,
        drawing: 'The ends are tied in a bow on the front of the leg, just below the knee',
      },
    ],
    tips: [
      {
        title: 'To keep it from sliding',
        paragraphs: [
          'Tie it above the widest part of your calf, so that it cannot slip down over it. You should still get one finger under the ribbon.',
          'If it slides anyway, stop at the ankle: wrap the ends around it a few times and tie them there.',
        ],
      },
      {
        title: 'Try it with string first',
        paragraphs: ['Lace one sandal with string or yarn and measure what you used. Add a hand for the bow before you buy the ribbon.'],
      },
    ],
    sourcesIntro: CHECKED_AGAINST,
    sources: [
      { name: 'The Sorry Girls', url: 'https://www.thesorrygirls.com/fashion/diy-gladiator-boho-pom-pom-sandals' },
      { name: 'Ego', url: 'https://ego.co.uk/blog/?p=19775' },
    ],
  },
};
