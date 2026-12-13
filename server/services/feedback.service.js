/** Parse one JSON object from an LLM response and validate the interview scorecard fields. */
export const parseStructuredFeedback = (value = '') => {
  const trimmed = value
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('AI feedback did not contain a JSON object.');
  const parsed = JSON.parse(trimmed.slice(start, end + 1));
  const score = (key) => {
    const number = Number(parsed[key]);
    if (!Number.isFinite(number) || number < 0 || number > 10)
      throw new Error(`AI feedback field ${key} must be between 0 and 10.`);
    return Math.round(number * 10) / 10;
  };
  if (
    typeof parsed.feedback !== 'string' ||
    !parsed.feedback.trim() ||
    parsed.feedback.length > 1200
  ) {
    throw new Error('AI feedback text is missing or too long.');
  }
  return {
    confidence: score('confidence'),
    communication: score('communication'),
    correctness: score('correctness'),
    finalScore: score('finalScore'),
    feedback: parsed.feedback.trim(),
  };
};
