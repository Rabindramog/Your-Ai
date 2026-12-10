import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type PlanId = 'free' | 'plus' | 'pro';

interface ChatAttachment {
  data: string;
  mimeType: string;
  name?: string;
}

interface IncomingChatMessage {
  role: 'user' | 'model';
  text: string;
  attachment?: ChatAttachment;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || !process.env.GEMINI_API_KEY) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message:
        'Gemini API key is missing or invalid. Please configure a valid key in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message:
        'Permission denied by Gemini API. Check your API key or select a billing-enabled key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'API quota exceeded or this model requires a billing-enabled API key. Upgrade or select a paid API key in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'Requested AI model is unavailable right now. Try switching models or check your API configuration.',
    };
  }

  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    message: raw || 'Failed to complete AI request.',
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '30mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Streaming Chat API
  app.post('/api/chat/stream', async (req, res) => {
    const body = req.body as {
      messages?: IncomingChatMessage[];
      modelTier?: 'fast' | 'pro';
      plan?: PlanId;
      systemPrompt?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const modelTier = body.modelTier === 'pro' ? 'pro' : 'fast';
    const plan: PlanId = body.plan === 'pro' || body.plan === 'plus' ? body.plan : 'free';

    if (messages.length === 0) {
      res.status(400).json({ error: 'Prompt message is required.' });
      return;
    }

    if (modelTier === 'pro' && plan === 'free') {
      res.status(403).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: 'Pro Reasoning mode requires a Plus or Pro subscription.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = getGeminiClient();
      const modelName = modelTier === 'pro' ? 'gemini-4-neon' : 'gemini-4-hydrogen';

      const contents = messages.map((msg) => {
        const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
        if (msg.attachment?.data && msg.attachment?.mimeType) {
          parts.push({
            inlineData: {
              data: msg.attachment.data,
              mimeType: msg.attachment.mimeType,
            },
          });
        }
        if (msg.text?.trim()) {
          parts.push({ text: msg.text });
        }
        return {
          role: msg.role === 'model' ? 'model' : 'user',
          parts,
        };
      });

      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction:
            body.systemPrompt?.trim() ||
            'You are YourAI, a sharp, helpful, concise AI assistant. Respond clearly using clean Markdown when helpful, matching the language of the user (English, Hindi, or Hinglish).',
          thinkingConfig: {
            thinkingLevel: modelTier === 'pro' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
          },
        },
      });

      for await (const chunk of stream) {
        const chunkText = chunk.text;
        if (chunkText) {
          sendEvent({ text: chunkText });
        }
      }

      sendEvent({ done: true, modelUsed: modelName });
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      sendEvent({ error: formatted.message, code: formatted.code });
      res.end();
    }
  });

  // 2. Image Generation & Editing API
  app.post('/api/image/generate', async (req, res) => {
    const body = req.body as {
      prompt?: string;
      aspectRatio?: string;
      imageSize?: '1K' | '2K' | '4K';
      plan?: PlanId;
      referenceImage?: ChatAttachment;
    };

    const prompt = body.prompt?.trim();
    const plan: PlanId = body.plan === 'pro' || body.plan === 'plus' ? body.plan : 'free';
    const aspectRatio = body.aspectRatio || '1:1';
    const imageSize = body.imageSize || '1K';

    if (!prompt) {
      res.status(400).json({ error: 'Please provide an image prompt.' });
      return;
    }

    if (plan === 'free') {
      res.status(403).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: 'Image Studio requires a Plus or Pro subscription.',
      });
      return;
    }

    if ((imageSize === '2K' || imageSize === '4K') && plan !== 'pro') {
      res.status(403).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: '2K and 4K Ultra-HD image generation requires a Pro subscription.',
      });
      return;
    }

    try {
      const ai = getGeminiClient();
      const useProImage = plan === 'pro';
      const modelName = useProImage ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image';

      const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
      if (body.referenceImage?.data && body.referenceImage?.mimeType) {
        parts.push({
          inlineData: {
            data: body.referenceImage.data,
            mimeType: body.referenceImage.mimeType,
          },
        });
      }
      parts.push({ text: prompt });

      const imageConfig: { aspectRatio: string; imageSize?: string } = {
        aspectRatio,
      };
      if (useProImage) {
        imageConfig.imageSize = imageSize;
      }

      const response = await ai.models.generateContent({
        model: modelName,
        contents: { parts },
        config: {
          imageConfig,
        },
      });

      let imageDataUrl = '';
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data && !imageDataUrl) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageDataUrl) {
        res.status(502).json({
          code: 'NO_IMAGE_RETURNED',
          error: caption || 'The model did not return an image for this prompt. Try rephrasing your prompt.',
        });
        return;
      }

      res.json({
        imageDataUrl,
        caption: caption.trim(),
        modelUsed: modelName,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  // 3. Video Generation API (Omni Flash via Interactions API)
  app.post('/api/video/generate', async (req, res) => {
    const body = req.body as {
      prompt?: string;
      aspectRatio?: '16:9' | '9:16';
      duration?: string;
      resolution?: '360p' | '720p' | '1080p';
      plan?: PlanId;
      referenceImage?: ChatAttachment;
    };

    const prompt = body.prompt?.trim();
    const plan: PlanId = body.plan === 'pro' || body.plan === 'plus' ? body.plan : 'free';

    if (!prompt) {
      res.status(400).json({ error: 'Please provide a video prompt.' });
      return;
    }

    if (plan !== 'pro') {
      res.status(403).json({
        code: 'SUBSCRIPTION_REQUIRED',
        error: 'Video AI Studio requires a Pro subscription.',
      });
      return;
    }

    const aspectRatio = body.aspectRatio === '9:16' ? '9:16' : '16:9';
    const duration = body.duration || '5s';
    const resolution = body.resolution || '720p';

    try {
      const ai = getGeminiClient();

      const inputPayload =
        body.referenceImage?.data && body.referenceImage?.mimeType
          ? [
              {
                type: 'image' as const,
                mime_type: body.referenceImage.mimeType,
                data: body.referenceImage.data,
              },
              {
                type: 'text' as const,
                text: prompt,
              },
            ]
          : prompt;

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputPayload,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
            duration,
            resolution,
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart || (!videoPart.data && !videoPart.uri)) {
        res.status(502).json({
          code: 'NO_VIDEO_RETURNED',
          error: 'Video generation completed without a playable video payload. Please try another prompt.',
        });
        return;
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      const videoDataUrl = videoPart.data
        ? `data:${mimeType};base64,${videoPart.data}`
        : (videoPart.uri ?? '');

      res.json({
        videoDataUrl,
        mimeType,
        modelUsed: 'gemini-omni-1.2-flash',
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`YourAI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
