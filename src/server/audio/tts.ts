import fs from "node:fs/promises";
import path from "node:path";

import { env } from "@/lib/env";
import { getOpenAIClient } from "@/server/ai/openai";

export type GeneratedAudio = {
  objectKey: string;
  publicUrl: string;
  sizeBytes: number;
};

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

export async function generateSpeech(input: {
  summaryId: string;
  script: string;
  voice?: string;
}): Promise<GeneratedAudio> {
  const client = getOpenAIClient();
  const speech = await client.audio.speech.create({
    model: env.OPENAI_TTS_MODEL,
    voice: input.voice ?? env.OPENAI_TTS_VOICE,
    input: input.script.slice(0, 4000),
    response_format: "mp3",
  });

  const buffer = Buffer.from(await speech.arrayBuffer());
  const objectKey = `${input.summaryId}.mp3`;
  const dir = path.isAbsolute(env.AUDIO_STORAGE_DIR)
    ? env.AUDIO_STORAGE_DIR
    : path.join(process.cwd(), env.AUDIO_STORAGE_DIR);
  await ensureDir(dir);
  await fs.writeFile(path.join(dir, objectKey), buffer);

  return {
    objectKey,
    publicUrl: `/audio/${objectKey}`,
    sizeBytes: buffer.length,
  };
}

export async function readAudioFile(objectKey: string): Promise<Buffer | null> {
  const dir = path.isAbsolute(env.AUDIO_STORAGE_DIR)
    ? env.AUDIO_STORAGE_DIR
    : path.join(process.cwd(), env.AUDIO_STORAGE_DIR);
  const filePath = path.join(dir, objectKey);
  try {
    return await fs.readFile(filePath);
  } catch {
    return null;
  }
}
