import { adjustDifficulty, calculateTimePlan } from './adaptiveDifficulty.js';

const parseQuestion = (content) => {
  const text = content
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Adaptive question response was not JSON.');
  const parsed = JSON.parse(text.slice(start, end + 1));
  if (
    typeof parsed.question !== 'string' ||
    !parsed.question.trim() ||
    parsed.question.length > 2000
  ) {
    throw new Error('Adaptive question text is invalid.');
  }
  return parsed;
};

/** Rewrites the next prepared prompt for the score-adjusted level, then refreshes its time budget. */
export const adaptNextQuestion = async ({ askAi, previous, next, score, mode, experience }) => {
  const difficulty = adjustDifficulty(previous.difficulty, score);
  const messages = [
    {
      role: 'system',
      content: `You adapt a mock interview question to a target difficulty. Return only a JSON object with question and starterCode string fields. Keep the same topic/category (${next.category}) and question type (${next.questionType}). The target difficulty is ${difficulty}. Make an easy question direct and foundational, medium question require applying concepts, and hard question require deeper reasoning or tradeoffs. Preserve whether code is required (${next.requiresCode ? 'yes' : 'no'}). Do not include a solution.`,
    },
    {
      role: 'user',
      content: JSON.stringify({
        mode,
        experience,
        previousQuestion: previous.question,
        candidateAnswer: previous.answer || '',
        previousScore: score,
        previousFeedback: previous.feedback || '',
        nextQuestionSeed: next.question,
        starterCodeSeed: next.starterCode || '',
        targetDifficulty: difficulty,
      }),
    },
  ];

  const content = await askAi(messages, 'openai/gpt-4o-mini', { maxTokens: 700, temperature: 0.3 });
  const parsed = parseQuestion(content);
  const question = parsed.question.trim();
  const questionType = next.questionType || 'discussion';
  const requiresCode = Boolean(next.requiresCode);
  const timePlan = calculateTimePlan({
    mode,
    question,
    difficulty,
    questionType,
    requiresCode,
    experience,
  });
  return {
    question,
    starterCode:
      typeof parsed.starterCode === 'string'
        ? parsed.starterCode.slice(0, 12000)
        : next.starterCode || '',
    difficulty,
    ...timePlan,
  };
};
