import axios from 'axios';

/** Send prompt work through the authenticated Python AI service. */
export const askAi = async (messages, model = 'deepseek/deepseek-chat', options = {}) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('Messages array is empty.');
  }

  const baseUrl = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001';
  const serviceToken = process.env.AI_SERVICE_TOKEN;
  const timeout = Number(process.env.AI_SERVICE_TIMEOUT_MS || 80000);
  if (!serviceToken) throw new Error('AI_SERVICE_TOKEN is not configured.');

  try {
    const response = await axios.post(
      `${baseUrl.replace(/\/$/, '')}/v1/chat/completions`,
      {
        model,
        messages,
        max_tokens: options.maxTokens || 2200,
        ...(typeof options.temperature === 'number' ? { temperature: options.temperature } : {}),
      },
      {
        timeout,
        headers: { Authorization: `Bearer ${serviceToken}` },
      },
    );

    const content = response?.data?.content;
    if (typeof content !== 'string' || !content.trim())
      throw new Error('AI returned an empty response.');
    return content;
  } catch (error) {
    const status = error?.response?.status;
    const detail = status
      ? `AI service returned ${status}.`
      : error?.code === 'ECONNABORTED'
        ? 'AI service timed out.'
        : 'AI service is unavailable.';
    throw new Error(detail);
  }
};
