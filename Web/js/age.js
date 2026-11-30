// How every screen and game adapts to the child's age group (3, 4 or 6 years).
// Year 1 lessons are written for 5–6 year olds, so the younger groups get the same lesson
// with fewer, simpler choices, everything read aloud, and bigger pictures.

export const AGE_GROUPS = {
  3: {
    age: 3, label: 'Age 3', level: 'Little Star', icon: '🐣',
    choices: 2,           // answer buttons per question
    matchPairs: 3, memoryPairs: 3, orderItems: 3, sortItems: 4, rounds: 4,
    tfRounds: 4, examQuestions: 5, checkQuestions: 3,
    numberMax: 5, addMax: 5, countMax: 5, traceTolerance: 70,
    autoRead: true,       // read every question aloud automatically
    reading: false,       // can't read yet: hide reading-only games (spelling, typing, sentences)
    keyPoints: 2, keywords: 3,
    allowTypes: ['mc', 'match'],
  },
  4: {
    age: 4, label: 'Age 4', level: 'Explorer', icon: '🐥',
    choices: 3,
    matchPairs: 4, memoryPairs: 4, orderItems: 3, sortItems: 6, rounds: 5,
    tfRounds: 5, examQuestions: 8, checkQuestions: 4,
    numberMax: 10, addMax: 10, countMax: 10, traceTolerance: 55,
    autoRead: true,
    reading: false,
    keyPoints: 3, keywords: 4,
    allowTypes: ['mc', 'match', 'order'],
  },
  6: {
    age: 6, label: 'Age 6', level: 'Champion', icon: '🦉',
    choices: 4,
    matchPairs: 5, memoryPairs: 6, orderItems: 5, sortItems: 8, rounds: 6,
    tfRounds: 6, examQuestions: 12, checkQuestions: 6,
    numberMax: 20, addMax: 20, countMax: 20, traceTolerance: 42,
    autoRead: false,      // can tap 🔊 to hear; reads by themselves
    reading: true,
    keyPoints: 6, keywords: 6,
    allowTypes: ['mc', 'short', 'match', 'order'],
  },
};

export function ageGroup(age) {
  return AGE_GROUPS[age] || AGE_GROUPS[6];
}
