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
  Wand2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDuration } from "@/lib/utils";

type Props = {
  audioUrl: string | null;
  loading: boolean;
  onGenerate: () => void;
};

export function AudioPlayer({ audioUrl, loading, onGenerate }: Props) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);

  React.useEffect(() => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
  }, [audioUrl]);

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
    if (audio.duration > 0) {
      setProgress((audio.currentTime / audio.duration) * 100);
    }
  }

  function onLoadedMetadata() {
    const audio = audioRef.current;
    if (!audio) return;
    setDuration(audio.duration);
  }

  function onSeek(event: React.ChangeEvent<HTMLInputElement>) {
    const audio = audioRef.current;
    if (!audio) return;
    const value = Number(event.target.value);
    audio.currentTime = (value / 100) * audio.duration;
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
          <div className="space-y-4">
            <div className="relative grid h-32 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-blue-500/20 via-indigo-500/20 to-violet-500/20">
              <Waveform playing={isPlaying} />
              <div className="absolute inset-0 grid place-items-center">
                <Button
                  size="icon"
                  variant="gradient"
                  className="h-14 w-14 rounded-full shadow-xl"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause briefing" : "Play briefing"}
                >
                  {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6 translate-x-0.5" />}
                </Button>
              </div>
            </div>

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
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Volume2 className="h-3 w-3" />
                  {formatDuration(currentTime)}
                </span>
                <span>{formatDuration(duration)}</span>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={onGenerate}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Regenerating audio…
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" /> Regenerate audio
                </>
              )}
            </Button>

            <audio
              ref={audioRef}
              src={audioUrl}
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={onTimeUpdate}
              onLoadedMetadata={onLoadedMetadata}
            />
          </div>
        ) : (
          <div className="space-y-3 rounded-lg border border-dashed bg-muted/40 p-6 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
              <AudioLines className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium">No audio yet</p>
            <p className="mx-auto max-w-xs text-xs text-muted-foreground">
              Generate a natural spoken briefing from your AI summary in one tap.
            </p>
            <Button onClick={onGenerate} disabled={loading} variant="gradient" size="sm">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Generating…
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4" /> Generate audio briefing
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Waveform({ playing }: { playing: boolean }) {
  const bars = React.useMemo(() => Array.from({ length: 28 }), []);
  return (
    <div className="absolute inset-0 flex items-end justify-center gap-1 p-6 opacity-50">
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
    </div>
  );
}
