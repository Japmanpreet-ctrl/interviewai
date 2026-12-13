import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStructuredFeedback } from '../services/feedback.service.js';

test('parses fenced structured interview feedback', () => {
  const result = parseStructuredFeedback(
    '```json\n{"confidence":8,"communication":7.5,"correctness":9,"finalScore":8.2,"feedback":"Good use of a hash map."}\n```',
  );
  assert.equal(result.finalScore, 8.2);
  assert.equal(result.feedback, 'Good use of a hash map.');
});

test('rejects malformed JSON and scores outside the 0 to 10 range', () => {
  assert.throws(() => parseStructuredFeedback('not json'));
  assert.throws(
    () =>
      parseStructuredFeedback(
        '{"confidence":12,"communication":7,"correctness":9,"finalScore":8,"feedback":"Score"}',
      ),
    /between 0 and 10/,
  );
});
