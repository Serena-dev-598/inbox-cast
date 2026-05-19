import fs from "node:fs/promises";
import path from "node:path";

import getMP3Duration from "get-mp3-duration";

import { env } from "@/lib/env";
import { getOpenAIClient } from "@/server/ai/openai";

export type GeneratedAudio = {
  objectKey: string;
  publicUrl: string;
  sizeBytes: number;
  durationSecs: number | null;
};

export function mp3DurationSeconds(buffer: Buffer): number | null {
  const ms = getMP3Duration(buffer);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  return Math.max(1, Math.round(ms / 1000));
}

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
  const filePath = audioFilePath(objectKey);
  const dir = path.dirname(filePath);
  await ensureDir(dir);
  await fs.writeFile(filePath, buffer);

  return {
    objectKey,
    publicUrl: `/audio/${objectKey}`,
    sizeBytes: buffer.length,
    durationSecs: mp3DurationSeconds(buffer),
  };
}

function audioFilePath(objectKey: string) {
  const dir = path.isAbsolute(env.AUDIO_STORAGE_DIR)
    ? env.AUDIO_STORAGE_DIR
    : path.join(process.cwd(), env.AUDIO_STORAGE_DIR);
  return path.join(dir, objectKey);
}

export async function deleteAudioFile(objectKey: string): Promise<void> {
  try {
    await fs.unlink(audioFilePath(objectKey));
  } catch {
    // file may not exist
  }
}

export async function readAudioFile(objectKey: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(audioFilePath(objectKey));
  } catch {
    return null;
  }
}
