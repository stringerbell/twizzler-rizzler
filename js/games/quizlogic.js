// "How much Rizz do you have?" - questions and scoring.
// 7 questions total. Answers are worth 0-4 rizz points (age is worth 0-2), max 26, which becomes a score from 1 to 30.

export const QUESTIONS = [
  {
    id: 'mood',
    type: 'choice',
    text: 'First things first. How are you feeling right now?',
    options: [
      { label: '😄 Happy', points: 4 },
      { label: '😢 Sad', points: 0 },
    ],
  },
  { id: 'age', type: 'number', text: 'How old are you?', min: 1, max: 120 },
  {
    id: 'pencil',
    type: 'choice',
    text: 'Someone drops their pencil right in front of you. You…',
    options: [
      { label: 'Pick it up: "You dropped this, legend."', points: 4 },
      { label: 'Pick it up and bow dramatically', points: 3 },
      { label: 'Kick it across the room by accident', points: 1 },
      { label: 'Pretend you saw nothing', points: 0 },
    ],
  },
  {
    id: 'move',
    type: 'choice',
    text: "What's your signature move?",
    options: [
      { label: 'Tripping over absolutely nothing', points: 0 },
      { label: 'Finger guns 👉👉', points: 2 },
      { label: 'The single eyebrow raise', points: 3 },
      { label: 'The mewing jawline stare', points: 4 },
    ],
  },
  {
    id: 'snack',
    type: 'choice',
    text: 'You have to share one snack at lunch. You bring…',
    options: [
      { label: 'Spicy chips', points: 3 },
      { label: 'Twizzlers. Obviously.', points: 4 },
      { label: 'A mystery container from the back of the fridge', points: 1 },
      { label: 'One plain rice cake', points: 0 },
    ],
  },
  {
    id: 'shirt',
    type: 'choice',
    text: 'Someone says "nice shirt." You say…',
    options: [
      { label: '*runs away*', points: 0 },
      { label: '"I know."', points: 2 },
      { label: '"Thanks! Yours is even cooler."', points: 4 },
      { label: '"My mom picked it."', points: 1 },
    ],
  },
  {
    id: 'entrance',
    type: 'choice',
    text: 'You walk into a party. What happens?',
    options: [
      { label: 'The music stops. Everyone claps.', points: 4 },
      { label: 'You go straight to the snack table', points: 2 },
      { label: 'You wave at someone who was not waving at you', points: 0 },
      { label: 'You do a little dance and it actually works', points: 3 },
    ],
  },
];

export const MAX_RAW = 26;

// Every age has rizz. Some ages have a little more.
export function agePoints(age) {
  const a = Number(age);
  if (!Number.isFinite(a) || a < 1 || a > 120) return 0;
  if (a >= 7 && a <= 13) return 2;
  return 1;
}

/** answers: { [questionId]: optionIndex | ageNumber } */
export function rawPoints(answers) {
  let raw = 0;
  for (const q of QUESTIONS) {
    const a = answers[q.id];
    if (q.type === 'number') raw += agePoints(a);
    else raw += q.options[a]?.points ?? 0;
  }
  return raw;
}

export function rizzScore(answers, bonus = 0) {
  const raw = rawPoints(answers);
  const score = Math.round((raw / MAX_RAW) * 30) + bonus;
  return Math.max(1, Math.min(30, score));
}

export function rizzTitle(score) {
  if (score <= 1) return "I don't think you even have a jaw";
  if (score <= 5) return 'Soggy noodle energy';
  if (score <= 10) return 'Mild sauce';
  if (score <= 15) return 'Perfectly mid';
  if (score <= 20) return 'Certified smooth';
  if (score <= 25) return 'Sigma twist';
  if (score <= 29) return 'Almost a gigachad';
  return "You're the gigachad level twizzler rizzler";
}

export function quizCoins(score) {
  return score * 5;
}
