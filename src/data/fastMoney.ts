export interface FastMoneyAnswer {
  text: string;
  points: number;
}

export interface FastMoneyQuestion {
  id: string;
  prompt: string;
  answers: FastMoneyAnswer[];
}

export interface FastMoneySet {
  id: number; // 1..5
  title: string;
  questions: [
    FastMoneyQuestion,
    FastMoneyQuestion,
    FastMoneyQuestion,
    FastMoneyQuestion,
    FastMoneyQuestion,
  ];
}

export const FAST_MONEY_SETS: FastMoneySet[] = [
  {
    id: 1,
    title: 'Classic Crowd-Pleasers',
    questions: [
      {
        id: 'fm-1-1',
        prompt: 'Name an animal with a long tail.',
        answers: [
          { text: 'MONKEY', points: 34 },
          { text: 'CAT', points: 20 },
          { text: 'HORSE', points: 14 },
          { text: 'LION', points: 10 },
          { text: 'DOG', points: 8 },
          { text: 'RAT / MOUSE', points: 6 },
          { text: 'KANGAROO', points: 5 },
        ],
      },
      {
        id: 'fm-1-2',
        prompt: 'Name something you spread on toast.',
        answers: [
          { text: 'BUTTER', points: 42 },
          { text: 'JAM / JELLY', points: 24 },
          { text: 'PEANUT BUTTER', points: 15 },
          { text: 'CREAM CHEESE', points: 7 },
          { text: 'NUTELLA', points: 6 },
          { text: 'AVOCADO', points: 4 },
          { text: 'HONEY', points: 2 },
        ],
      },
      {
        id: 'fm-1-3',
        prompt: 'Name a day of the week people love most.',
        answers: [
          { text: 'FRIDAY', points: 46 },
          { text: 'SATURDAY', points: 32 },
          { text: 'SUNDAY', points: 10 },
          { text: 'THURSDAY', points: 5 },
          { text: 'WEDNESDAY', points: 3 },
          { text: 'MONDAY', points: 2 },
          { text: 'TUESDAY', points: 2 },
        ],
      },
      {
        id: 'fm-1-4',
        prompt: 'Name a musical instrument in a rock band.',
        answers: [
          { text: 'GUITAR', points: 44 },
          { text: 'DRUMS', points: 28 },
          { text: 'BASS', points: 12 },
          { text: 'KEYBOARD / PIANO', points: 8 },
          { text: 'MICROPHONE', points: 4 },
          { text: 'SAXOPHONE', points: 2 },
        ],
      },
      {
        id: 'fm-1-5',
        prompt: 'Name something you wear on your head.',
        answers: [
          { text: 'HAT / CAP', points: 46 },
          { text: 'HELMET', points: 16 },
          { text: 'BEANIE / TOQUE', points: 13 },
          { text: 'SUNGLASSES', points: 9 },
          { text: 'CROWN', points: 6 },
          { text: 'WIG', points: 5 },
          { text: 'HEADBAND', points: 4 },
        ],
      },
    ],
  },
  {
    id: 2,
    title: 'Party & Night Out',
    questions: [
      {
        id: 'fm-2-1',
        prompt: 'Name a flavor of ice cream.',
        answers: [
          { text: 'CHOCOLATE', points: 34 },
          { text: 'VANILLA', points: 28 },
          { text: 'STRAWBERRY', points: 14 },
          { text: 'MINT CHIP', points: 9 },
          { text: 'COOKIES & CREAM', points: 7 },
          { text: 'COOKIE DOUGH', points: 4 },
          { text: 'PISTACHIO', points: 3 },
        ],
      },
      {
        id: 'fm-2-2',
        prompt: 'Name a drink people order at a bar.',
        answers: [
          { text: 'BEER', points: 38 },
          { text: 'MARGARITA', points: 18 },
          { text: 'WINE', points: 15 },
          { text: 'VODKA SODA', points: 10 },
          { text: 'WHISKEY', points: 8 },
          { text: 'MOJITO', points: 6 },
          { text: 'GIN & TONIC', points: 4 },
        ],
      },
      {
        id: 'fm-2-3',
        prompt: 'Name a holiday where people dress up.',
        answers: [
          { text: 'HALLOWEEN', points: 54 },
          { text: "NEW YEAR'S EVE", points: 14 },
          { text: 'CHRISTMAS', points: 11 },
          { text: "VALENTINE'S DAY", points: 8 },
          { text: 'EASTER', points: 6 },
          { text: 'THANKSGIVING', points: 4 },
        ],
      },
      {
        id: 'fm-2-4',
        prompt: 'Name a card game people play with friends.',
        answers: [
          { text: 'POKER', points: 34 },
          { text: 'UNO', points: 22 },
          { text: 'GO FISH', points: 14 },
          { text: 'BLACKJACK', points: 11 },
          { text: 'CRAZY EIGHTS', points: 7 },
          { text: 'EUCHRE', points: 6 },
          { text: 'SPADES', points: 4 },
        ],
      },
      {
        id: 'fm-2-5',
        prompt: 'Name something you dip tortilla chips into.',
        answers: [
          { text: 'SALSA', points: 40 },
          { text: 'GUACAMOLE', points: 28 },
          { text: 'QUESO / CHEESE', points: 18 },
          { text: 'SOUR CREAM', points: 6 },
          { text: 'BEAN DIP', points: 4 },
          { text: 'HUMMUS', points: 2 },
        ],
      },
    ],
  },
  {
    id: 3,
    title: 'Everyday Lightning',
    questions: [
      {
        id: 'fm-3-1',
        prompt: 'Name a chore people hate doing most.',
        answers: [
          { text: 'DISHES', points: 32 },
          { text: 'LAUNDRY', points: 22 },
          { text: 'CLEANING BATHROOM', points: 18 },
          { text: 'VACUUMING', points: 10 },
          { text: 'TAKING OUT TRASH', points: 8 },
          { text: 'DUSTING', points: 5 },
          { text: 'MOWING LAWN', points: 4 },
        ],
      },
      {
        id: 'fm-3-2',
        prompt: 'Name something you plug into a wall outlet.',
        answers: [
          { text: 'PHONE CHARGER', points: 38 },
          { text: 'TV', points: 20 },
          { text: 'LAMP', points: 15 },
          { text: 'TOASTER', points: 10 },
          { text: 'MICROWAVE', points: 7 },
          { text: 'VACUUM', points: 5 },
          { text: 'FAN', points: 4 },
        ],
      },
      {
        id: 'fm-3-3',
        prompt: 'Name a coin or bill you find under couch cushions.',
        answers: [
          { text: 'QUARTER', points: 42 },
          { text: 'PENNY', points: 20 },
          { text: 'DIME', points: 14 },
          { text: 'NICKEL', points: 10 },
          { text: 'LOONIE / DOLLAR', points: 7 },
          { text: 'FIVE DOLLAR BILL', points: 4 },
          { text: 'TOONIE', points: 2 },
        ],
      },
      {
        id: 'fm-3-4',
        prompt: 'Name a shape you learned in elementary school.',
        answers: [
          { text: 'CIRCLE', points: 36 },
          { text: 'SQUARE', points: 26 },
          { text: 'TRIANGLE', points: 20 },
          { text: 'RECTANGLE', points: 8 },
          { text: 'STAR', points: 5 },
          { text: 'OVAL', points: 3 },
          { text: 'DIAMOND', points: 2 },
        ],
      },
      {
        id: 'fm-3-5',
        prompt: 'Name something with buttons.',
        answers: [
          { text: 'SHIRT', points: 34 },
          { text: 'REMOTE CONTROL', points: 24 },
          { text: 'PHONE', points: 14 },
          { text: 'ELEVATOR', points: 10 },
          { text: 'COAT / JACKET', points: 7 },
          { text: 'MICROWAVE', points: 5 },
          { text: 'GAME CONTROLLER', points: 4 },
        ],
      },
    ],
  },
  {
    id: 4,
    title: 'Pop Culture Sprint',
    questions: [
      {
        id: 'fm-4-1',
        prompt: 'Name a superhero other than Superman.',
        answers: [
          { text: 'BATMAN', points: 38 },
          { text: 'SPIDER-MAN', points: 28 },
          { text: 'WONDER WOMAN', points: 12 },
          { text: 'IRON MAN', points: 10 },
          { text: 'CAPTAIN AMERICA', points: 5 },
          { text: 'HULK', points: 4 },
          { text: 'THOR', points: 3 },
        ],
      },
      {
        id: 'fm-4-2',
        prompt: 'Name a Disney princess.',
        answers: [
          { text: 'CINDERELLA', points: 30 },
          { text: 'ARIEL', points: 20 },
          { text: 'BELLE', points: 16 },
          { text: 'ELSA', points: 14 },
          { text: 'SNOW WHITE', points: 10 },
          { text: 'JASMINE', points: 6 },
          { text: 'MULAN', points: 4 },
        ],
      },
      {
        id: 'fm-4-3',
        prompt: 'Name a social media app.',
        answers: [
          { text: 'INSTAGRAM', points: 34 },
          { text: 'TIKTOK', points: 26 },
          { text: 'FACEBOOK', points: 18 },
          { text: 'YOUTUBE', points: 9 },
          { text: 'SNAPCHAT', points: 6 },
          { text: 'X / TWITTER', points: 4 },
          { text: 'REDDIT', points: 3 },
        ],
      },
      {
        id: 'fm-4-4',
        prompt: 'Name a movie genre.',
        answers: [
          { text: 'COMEDY', points: 32 },
          { text: 'ACTION', points: 24 },
          { text: 'HORROR', points: 16 },
          { text: 'ROMANCE / ROM-COM', points: 12 },
          { text: 'SCI-FI', points: 8 },
          { text: 'DRAMA', points: 5 },
          { text: 'THRILLER', points: 3 },
        ],
      },
      {
        id: 'fm-4-5',
        prompt: 'Name a video game character.',
        answers: [
          { text: 'MARIO', points: 44 },
          { text: 'PIKACHU', points: 18 },
          { text: 'SONIC', points: 14 },
          { text: 'PAC-MAN', points: 10 },
          { text: 'LUIGI', points: 6 },
          { text: 'LINK / ZELDA', points: 5 },
          { text: 'MASTER CHIEF', points: 3 },
        ],
      },
    ],
  },
  {
    id: 5,
    title: 'Wildcard Blitz',
    questions: [
      {
        id: 'fm-5-1',
        prompt: 'Name something cold.',
        answers: [
          { text: 'ICE', points: 38 },
          { text: 'SNOW', points: 24 },
          { text: 'ICE CREAM', points: 15 },
          { text: 'WINTER', points: 10 },
          { text: 'FRIDGE / FREEZER', points: 6 },
          { text: 'WATER', points: 4 },
          { text: "MY EX'S HEART", points: 2 },
        ],
      },
      {
        id: 'fm-5-2',
        prompt: 'Name a country famous for its food.',
        answers: [
          { text: 'ITALY', points: 40 },
          { text: 'MEXICO', points: 22 },
          { text: 'FRANCE', points: 14 },
          { text: 'JAPAN', points: 10 },
          { text: 'CHINA', points: 6 },
          { text: 'INDIA', points: 5 },
          { text: 'GREECE', points: 3 },
        ],
      },
      {
        id: 'fm-5-3',
        prompt: 'Name something that smells amazing.',
        answers: [
          { text: 'COFFEE', points: 28 },
          { text: 'FRESH BAKED BREAD', points: 20 },
          { text: 'FLOWERS', points: 16 },
          { text: 'PIZZA', points: 12 },
          { text: 'BACON', points: 10 },
          { text: 'RAIN', points: 7 },
          { text: 'CANDLE / VANILLA', points: 6 },
        ],
      },
      {
        id: 'fm-5-4',
        prompt: 'Name a bug people scream when they see.',
        answers: [
          { text: 'SPIDER', points: 42 },
          { text: 'COCKROACH', points: 24 },
          { text: 'WASP / BEE', points: 14 },
          { text: 'MOSQUITO', points: 7 },
          { text: 'CENTIPEDE', points: 6 },
          { text: 'ANT', points: 4 },
          { text: 'BEETLE', points: 3 },
        ],
      },
      {
        id: 'fm-5-5',
        prompt: 'Name something you wish grew on trees.',
        answers: [
          { text: 'MONEY', points: 62 },
          { text: 'PIZZA', points: 10 },
          { text: 'COFFEE', points: 8 },
          { text: 'CHOCOLATE', points: 7 },
          { text: 'FREE TIME', points: 5 },
          { text: 'GOLD / DIAMONDS', points: 4 },
          { text: 'TACOS', points: 3 },
        ],
      },
    ],
  },
];
