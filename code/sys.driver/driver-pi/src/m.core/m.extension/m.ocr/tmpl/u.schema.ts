import type { JsonSchema } from './t.ts';

export const inspectPdfPageParameters = {
  type: 'object',
  additionalProperties: false,
  required: ['path', 'page'],
  properties: {
    path: {
      type: 'string',
      description: 'Readable PDF path, relative to cwd or absolute inside a readable sandbox root.',
    },
    receipt: { type: 'boolean', description: 'Return a source receipt for transcribing this page.' },
    page: {
      type: 'integer',
      minimum: 1,
      description: 'One physical page number, starting at 1. Not a printed page label.',
    },
  },
} as const satisfies JsonSchema;

const path = { type: 'string', description: 'Exact readable source PDF.' };
const directory = { type: 'string', description: 'Existing authorized destination directory.' };
const page = inspectPdfPageParameters.properties.page;

export const pngParameters: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['path', 'page', 'directory'],
  properties: { path, page, directory },
};

export const companionParameters: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['bundle', 'page'],
  properties: { bundle: { type: 'string' }, page },
};

const transcription: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['page', 'receipt', 'markdown'],
  properties: {
    page,
    receipt: { type: 'string' },
    markdown: { type: 'string' },
    keepPng: { type: 'boolean' },
  },
};

export const bundleParameters: JsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['path', 'directory', 'copyWholeSource', 'selection', 'pages'],
  properties: {
    path,
    directory,
    copyWholeSource: { type: 'boolean', description: 'True only when the entire PDF copy is authorized.' },
    selection: { type: 'array', items: page },
    pages: { type: 'array', items: transcription },
  },
};

export const ocrPdfParameters = {
  type: 'object',
  additionalProperties: false,
  required: ['path'],
  properties: {
    path: {
      type: 'string',
      description:
        'Readable PDF path to OCR, relative to cwd or absolute inside a configured readable sandbox root.',
    },
    receipt: { type: 'boolean', description: 'Request a receipt; set pageStart and pageEnd to the same physical page.' },
    pageStart: {
      type: 'integer',
      minimum: 1,
      description: 'First 1-based page to OCR. Defaults to 1.',
    },
    pageEnd: {
      type: 'integer',
      minimum: 1,
      description:
        'Last 1-based page to OCR. Defaults to the bounded page window allowed by policy.',
    },
    language: {
      type: 'string',
      description: 'OCR language code. Must be one of the active OCR policy languages.',
    },
  },
} as const satisfies JsonSchema;
