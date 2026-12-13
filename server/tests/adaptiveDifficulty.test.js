import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustDifficulty, calculateTimePlan } from '../services/adaptiveDifficulty.js';

test('low scores lower the next question by one level, bounded at easy', () => {
  assert.equal(adjustDifficulty('hard', 2.9), 'medium');
  assert.equal(adjustDifficulty('medium', 3), 'easy');
  assert.equal(adjustDifficulty('easy', 0), 'easy');
});

test('strong scores raise the next question by one level, bounded at hard', () => {
  assert.equal(adjustDifficulty('easy', 8), 'medium');
  assert.equal(adjustDifficulty('medium', 10), 'hard');
  assert.equal(adjustDifficulty('hard', 9), 'hard');
});

test('middle scores keep the current difficulty and time plan is finite', () => {
  assert.equal(adjustDifficulty('medium', 5.5), 'medium');
  const plan = calculateTimePlan({
    mode: 'Technical',
    question: 'Write a function',
    difficulty: 'hard',
    questionType: 'coding',
    requiresCode: true,
    experience: '3 years',
  });
  assert.ok(plan.timeLimit > plan.minimumSubmissionTime);
});
