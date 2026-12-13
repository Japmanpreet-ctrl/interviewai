const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'];
const DIFFICULTY_WEIGHTS = { easy: 0, medium: 1, hard: 2 };

/** Scores below 4 lower difficulty; scores 8+ raise it by one level. */
export const adjustDifficulty = (currentDifficulty, score) => {
  const current = Math.max(0, DIFFICULTY_WEIGHTS[currentDifficulty] ?? 0);
  const numericScore = Number(score);
  const step = numericScore >= 8 ? 1 : numericScore < 4 ? -1 : 0;
  return DIFFICULTY_LEVELS[Math.max(0, Math.min(2, current + step))];
};

export const estimateQuestionComplexity = ({
  question = '',
  questionType = 'discussion',
  requiresCode = false,
}) => {
  const lower = question.toLowerCase();
  const groups = [
    ['dynamic programming', 'graph', 'tree', 'backtracking', 'shortest path', 'dfs', 'bfs'],
    ['concurrency', 'parallel', 'thread', 'locking', 'race condition', 'distributed', 'consensus'],
    ['machine learning', 'neural', 'nlp', 'tensorflow', 'pytorch', 'ranking', 'wordnet', 'vector'],
    ['optimize', 'scale', 'latency', 'throughput', 'memory', 'tradeoff', 'streaming', 'real time'],
    ['debug', 'broken', 'bug', 'fix', 'edge case', 'refactor', 'test case'],
  ];
  const keywordScore = groups.reduce(
    (total, group) => total + Number(group.some((term) => lower.includes(term))),
    0,
  );
  const lengthScore = Math.min(3, Math.floor(question.trim().split(/\s+/).length / 18));
  const codingScore = requiresCode ? 2 : 0;
  const typeScore = questionType === 'coding' ? 2 : questionType === 'debugging' ? 1 : 0;
  return keywordScore + lengthScore + codingScore + typeScore;
};

const experienceYears = (value = '') => {
  const match =
    value.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/i) || value.match(/\b(\d+(?:\.\d+)?)\b/);
  return match ? Number(match[1]) : 0;
};

/** Calculate time windows from difficulty, question type, estimated complexity, and candidate experience. */
export const calculateTimePlan = ({
  mode,
  question,
  difficulty = 'easy',
  questionType = 'discussion',
  requiresCode = false,
  experience = '',
}) => {
  const weight = DIFFICULTY_WEIGHTS[difficulty] ?? 0;
  const complexity = estimateQuestionComplexity({ question, questionType, requiresCode });
  const years = experienceYears(experience);
  const experienceAdjustment = years >= 5 ? -30 : years >= 2 ? 0 : 45;

  if (mode === 'Technical') {
    const base = [300, 480, 720][weight];
    const typeAdjustment = questionType === 'coding' ? 90 : questionType === 'debugging' ? 60 : 15;
    const timeLimit = Math.max(
      240,
      Math.min(1200, base + typeAdjustment + complexity * 25 + experienceAdjustment),
    );
    const ratio =
      questionType === 'coding'
        ? [0.28, 0.32, 0.38][weight]
        : questionType === 'debugging'
          ? [0.24, 0.28, 0.32][weight]
          : [0.2, 0.24, 0.28][weight];
    return {
      timeLimit,
      minimumSubmissionTime: Math.max(
        60,
        Math.min(timeLimit - 30, Math.round(timeLimit * ratio + complexity * 10)),
      ),
    };
  }

  const base = [75, 120, 180][weight];
  const timeLimit = Math.max(
    60,
    Math.min(300, base + complexity * 10 + Math.max(0, experienceAdjustment / 3)),
  );
  const ratio = [0.22, 0.27, 0.33][weight];
  return {
    timeLimit,
    minimumSubmissionTime: Math.max(20, Math.min(timeLimit - 10, Math.round(timeLimit * ratio))),
  };
};
