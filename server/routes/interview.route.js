import express from 'express';
import isAuth from '../middlewares/isAuth.js';
import { upload } from '../middlewares/multer.js';
import {
  analyzeResume,
  finishInterview,
  generateQuestion,
  getAtsReport,
  getInterviewReport,
  getMyInterviews,
  logProctoringEvent,
  quickRunCode,
  submitAnswer,
} from '../controllers/interview.controller.js';
import { createRateLimiter } from '../middlewares/rateLimit.js';

const interviewRouter = express.Router();
const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'AI request limit reached. Try again later.',
});
const quickRunLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 8,
  message: 'Quick Run limit reached. Wait a minute and try again.',
});

interviewRouter.post('/resume', isAuth, aiLimiter, upload.single('resume'), analyzeResume);
interviewRouter.post('/generate-questions', isAuth, aiLimiter, generateQuestion);
interviewRouter.post('/ats-score', isAuth, aiLimiter, getAtsReport);
interviewRouter.post('/quick-run', isAuth, quickRunLimiter, quickRunCode);
interviewRouter.post('/proctoring-event', isAuth, logProctoringEvent);
interviewRouter.post('/submit-answer', isAuth, submitAnswer);
interviewRouter.post('/finish', isAuth, finishInterview);

interviewRouter.get('/get-interview', isAuth, getMyInterviews);
interviewRouter.get('/report/:id', isAuth, getInterviewReport);

export default interviewRouter;
