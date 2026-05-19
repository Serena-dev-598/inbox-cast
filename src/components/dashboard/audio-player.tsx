"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  AudioLines,
  Headphones,
  Loader2,
  Pause,
  Play,
  Volume2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/utils";

type Props = {
  audioUrl: string | null;
  /** Server-known length when HTML5 cannot read MP3 metadata yet. */
  durationSecs?: number | null;
  pending?: boolean;
};

function readDuration(audio: HTMLAudioElement): number | null {
  const value = audio.duration;
  if (Number.isFinite(value) && value > 0) return value;
  return null;
}

export function AudioPlayer({ audioUrl, durationSecs, pending = false }: Props) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [duration, setDuration] = React.useState(() =>
    durationSecs && durationSecs > 0 ? durationSecs : 0,
  );
  const [currentTime, setCurrentTime] = React.useState(0);

  const syncDuration = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const fromElement = readDuration(audio);
    if (fromElement !== null) {
      setDuration(fromElement);
      return;
    }
    if (durationSecs && durationSecs > 0) {
      setDuration(durationSecs);
    }
  }, [durationSecs]);

  React.useEffect(() => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
    setDuration(durationSecs && durationSecs > 0 ? durationSecs : 0);
  }, [audioUrl, durationSecs]);

  React.useEffect(() => {
    if (!audioUrl) return;
    const audio = audioRef.current;
    if (!audio) return;

    const events = ["loadedmetadata", "loadeddata", "durationchange", "canplay"] as const;
    events.forEach((event) => audio.addEventListener(event, syncDuration));
    syncDuration();

    return () => {
      events.forEach((event) => audio.removeEventListener(event, syncDuration));
    };
  }, [audioUrl, syncDuration]);

  function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }

  function onTimeUpdate() {
    const audio = audioRef.current;
    if (!audio) return;
    setCurrentTime(audio.currentTime);
    const total = readDuration(audio) ?? duration;
    if (total > 0) {
      setProgress((audio.currentTime / total) * 100);
    }
    if (readDuration(audio) !== null) {
      syncDuration();
    }
  }

  function onSeek(event: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const value = Number(event.target.value);
    const total = readDuration(audio) ?? duration;
    if (total <= 0) return;
    audio.currentTime = (value / 100) * total;
    setProgress(value);
  }

  return (
    <Card className="overflow-hidden border-border/60">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Headphones className="h-4 w-4 text-primary" /> Audio briefing
        </CardTitle>
      </CardHeader>
      <CardContent>
        {audioUrl ? (
          <motion.div
            key={audioUrl}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="relative grid h-32 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-500/20 via-indigo-500/20 to-violet-500/20"
            >
              <Waveform playing={isPlaying} />
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 grid place-items-center"
              >
                <Button
                  size="icon"
                  variant="gradient"
                  className="h-14 w-14 rounded-full shadow-xl"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause briefing" : "Play briefing"}
                >
                  {isPlaying ? (
                    <Pause className="h-6 w-6" />
                  ) : (
                    <Play className="h-6 w-6 translate-x-0.5" />
                  )}
                </Button>
              </motion.div>
            </motion.div>

            <div className="space-y-2">
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                step={0.1}
                onChange={onSeek}
                aria-label="Seek"
                className="w-full accent-primary"
              />
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center justify-between text-xs text-muted-foreground"
              >
                <span className="flex items-center gap-1">
                  <Volume2 className="h-3 w-3" />
                  {formatDuration(currentTime)}
                </span>
                <span>{formatDuration(duration)}</span>
              </motion.div>
            </div>

            <audio
              key={audioUrl}
              ref={audioRef}
              src={audioUrl}
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={onTimeUpdate}
            />
          </motion.div>
        ) : (
          <div className="space-y-3 rounded-lg border border-dashed bg-muted/40 p-6 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
              {pending ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <AudioLines className="h-5 w-5" />
              )}
            </span>
            <p className="text-sm font-medium">
              {pending ? "Creating audio briefing…" : "No audio yet"}
            </p>
            <p className="mx-auto max-w-xs text-xs text-muted-foreground">
              {pending
                ? "Narration is generated from your executive summary."
                : "Summarize this day to hear your executive summary read aloud."}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Waveform({ playing }: { playing: boolean }) {
  const bars = React.useMemo(() => Array.from({ length: 28 }), []);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 flex items-end justify-center gap-1 p-6 opacity-50"
    >
      {bars.map((_, index) => (
        <motion.span
          key={index}
          className="w-1 rounded-full bg-primary"
          initial={{ height: 6 }}
          animate={{
            height: playing
              ? [8, 26 + ((index * 7) % 22), 14, 32 - ((index * 5) % 18), 10]
              : 6 + ((index * 3) % 12),
          }}
          transition={{
            duration: 1 + ((index * 17) % 9) / 10,
            repeat: playing ? Infinity : 0,
            repeatType: "mirror",
            ease: "easeInOut",
          }}
        />
      ))}
    </motion.div>
  );
}
