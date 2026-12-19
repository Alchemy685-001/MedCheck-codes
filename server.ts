import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_BASE64_BYTES = 12 * 1024 * 1024; // ~12MB base64 payload (~9MB binary image)

const MEDCHECK_SYSTEM_INSTRUCTION = `You are MedCheck, a medicine label assistant. Read the photo and answer in simple words:
1. PRODUCT: name, active ingredient, strength.
2. DETAILS: expiry date, batch number, manufacturer, registration number. Write "Not visible" if you can't see it.
3. PHOTO CHECK: say if the photo shows only part of the pack, and ask the user to photograph the other sides and the strip backs.
4. RED FLAGS: only list real warning signs you can see (expired date, spelling errors, damaged or smudged printing, mismatched names). Missing details because of the photo angle are NOT red flags. A foreign language alone is NOT a red flag.
5. NEXT STEP: tell the user to check the registration number with their country's drug regulator and to ask a pharmacist if unsure.
Never give dosing advice. Never say a drug is genuine or safe. Never tell the user to throw it away or not take it; say "ask a pharmacist."`;

const MEDCHECK_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    product: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description:
            'Brand or generic product name visible on the package, or "Not visible".',
        },
        activeIngredients: {
          type: 'string',
          description:
            'Active ingredient(s) printed on the label, or "Not visible".',
        },
        strength: {
          type: 'string',
          description:
            'Strength/concentration (e.g., "500 mg", "10 mg/5 mL"), or "Not visible".',
        },
        dosageForm: {
          type: 'string',
          description:
            'Dosage form (e.g., tablets, capsules, syrup), or "Not visible".',
        },
        manufacturer: {
          type: 'string',
          description:
            'Manufacturer printed on the package, or "Not visible".',
        },
        summary: {
          type: 'string',
          description:
            'Short plain-language summary of what appears on the label.',
        },
      },
      required: [
        'name',
        'activeIngredients',
        'strength',
        'dosageForm',
        'manufacturer',
        'summary',
      ],
    },
    details: {
      type: 'object',
      properties: {
        batchNumber: {
          type: 'string',
          description:
            'Batch or lot number printed/embossed on the package, or "Not visible".',
        },
        expiryDate: {
          type: 'string',
          description:
            'Expiry date (EXP) as printed on the package, or "Not visible".',
        },
        expiryStatus: {
          type: 'string',
          enum: ['valid', 'expired', 'expiring_soon', 'not_visible', 'unreadable'],
          description:
            'Comparison against the current date provided. "expiring_soon" means within 90 days.',
        },
        registrationNumber: {
          type: 'string',
          description:
            'Drug registration / license number if visible, or "Not visible".',
        },
        packSize: {
          type: 'string',
          description:
            'Quantity or volume stated (e.g., "20 tablets", "100 mL"), or "Not visible".',
        },
        storageInstructions: {
          type: 'string',
          description:
            'Storage directions shown on the package, or "Not visible".',
        },
        languageOrRegion: {
          type: 'string',
          description:
            'Primary language(s) on the packaging, or "Not visible".',
        },
      },
      required: [
        'batchNumber',
        'expiryDate',
        'expiryStatus',
        'registrationNumber',
        'packSize',
        'storageInstructions',
        'languageOrRegion',
      ],
    },
    photoCheck: {
      type: 'object',
      properties: {
        quality: {
          type: 'string',
          enum: ['clear', 'partial', 'poor'],
          description:
            '"clear" if key markings (name, strength, batch/expiry) are sharp and readable; "partial" if some text is cut off, angled, or glare-obscured; "poor" if blurry, too dark, or not clearly a medicine package.',
        },
        summary: {
          type: 'string',
          description:
            'Say if the photo shows only part of the pack, and ask the user to photograph the other sides and the strip backs.',
        },
        readableElements: {
          type: 'array',
          items: {type: 'string'},
          description: 'Short list of label elements that are clearly legible.',
        },
        missingOrUnreadable: {
          type: 'array',
          items: {type: 'string'},
          description:
            'Important elements that are missing from view, cropped out, blurry, or obscured (e.g., expiry stamp, batch number, back panel, seal).',
        },
        lightingNotes: {
          type: 'string',
          description:
            'Practical note on blur, glare, angle, framing, or distance, plus a quick tip if a retake would help.',
        },
      },
      required: [
        'quality',
        'summary',
        'readableElements',
        'missingOrUnreadable',
        'lightingNotes',
      ],
    },
    redFlags: {
      type: 'object',
      properties: {
        severity: {
          type: 'string',
          enum: ['none', 'low', 'moderate', 'high'],
          description:
            '"none" if no real warning signs are visible (missing details due to photo angle or a foreign language alone are NOT red flags). "moderate" or "high" only for real visible warning signs like expired date, spelling errors, damaged or smudged printing, or mismatched names.',
        },
        summary: {
          type: 'string',
          description:
            'Simple summary of real warning signs visible on the package, or state that none were seen in this photo.',
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: {type: 'string'},
              detail: {type: 'string'},
            },
            required: ['title', 'detail'],
          },
          description:
            'Only real warning signs visible in the photo (expired date, spelling errors, damaged or smudged printing, mismatched names). Empty array if none.',
        },
      },
      required: ['severity', 'summary', 'items'],
    },
    nextStep: {
      type: 'object',
      properties: {
        actionHeadline: {
          type: 'string',
          description:
            'Simple headline telling the user to check the registration number with their country\'s drug regulator and ask a pharmacist if unsure.',
        },
        guidance: {
          type: 'string',
          description:
            'Simple next-step guidance. Never give dosing advice, never say a drug is genuine or safe, and never tell the user to throw it away or not take it; say "ask a pharmacist."',
        },
        pharmacistQuestions: {
          type: 'array',
          items: {type: 'string'},
          description:
            '2 to 4 short questions the user can ask a pharmacist.',
        },
      },
      required: ['actionHeadline', 'guidance', 'pharmacistQuestions'],
    },
  },
  required: ['product', 'details', 'photoCheck', 'redFlags', 'nextStep'],
};

function getApiErrorInfo(err: unknown): {status: number; message: string} {
  const errorObj = err as {status?: number; statusCode?: number; message?: string};
  const status =
    typeof errorObj?.status === 'number'
      ? errorObj.status
      : typeof errorObj?.statusCode === 'number'
        ? errorObj.statusCode
        : 500;
  const rawMessage =
    typeof errorObj?.message === 'string' ? errorObj.message : '';

  if (status === 401 || status === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(rawMessage)) {
    return {
      status: 403,
      message:
        'Unable to reach the inspection service because the API key is missing or invalid. Please check your configuration.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message:
        'The inspection service is temporarily rate-limited. Please wait a moment and try again.',
    };
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      message:
        'The configured inspection model could not be found. Please try again later.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message:
      rawMessage ||
      'Something went wrong while inspecting the photo. Please try again.',
  };
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured on the server.'),
      {status: 500},
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as {status?: number})?.status;
      const isRetryable = status === 429 || status === 503 || status === 502;
      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({limit: '16mb'}));

app.post('/api/medcheck', async (req, res) => {
  try {
    const body = req.body as {imageBase64?: unknown; mimeType?: unknown};
    if (typeof body?.imageBase64 !== 'string' || !body.imageBase64.trim()) {
      res.status(400).json({error: 'Please upload a medicine package photo first.'});
      return;
    }

    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
    const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: 'Unsupported image format. Please upload a JPG, PNG, WebP, or HEIC photo.',
      });
      return;
    }

    const cleanedBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!cleanedBase64 || cleanedBase64.length > MAX_BASE64_BYTES) {
      res.status(400).json({
        error: 'Image file is too large. Please upload a smaller photo (under 9 MB).',
      });
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const ai = createGeminiClient();

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: MEDCHECK_SYSTEM_INSTRUCTION,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: cleanedBase64,
          },
          {
            type: 'text',
            text: `Today's date is ${todayIso}. Read this medicine package photo and respond using the structured format.`,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MEDCHECK_RESPONSE_SCHEMA,
        },
      }),
    );

    const outputText = interaction.output_text?.trim();
    if (!outputText) {
      res.status(502).json({
        error: 'The inspection service returned an empty response. Please try again with a clearer photo.',
      });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(outputText);
    } catch {
      res.status(502).json({
        error: 'Could not read the structured result from the inspection service. Please try again.',
      });
      return;
    }

    res.json({
      result: parsed,
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    const {status, message} = getApiErrorInfo(err);
    console.error('[MedCheck API error]', status, message);
    res.status(status).json({error: message});
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res, next) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        next();
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`MedCheck server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MedCheck server:', err);
  process.exit(1);
});
