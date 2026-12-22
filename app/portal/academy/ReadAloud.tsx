"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useRef, useState } from "react";

/**
 * Reads the lesson out loud with the phone's built-in voice (no data used). Text is queued paragraph by
 * paragraph because some Android browsers stop long utterances part-way. Hidden where unsupported.
 */
export function ReadAloud({ paragraphs }: { paragraphs: string[] }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [rate, setRate] = useState(0.95);
  const cancelled = useRef(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  if (!supported) return null;

  function voice() {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang === "en-NG") ??
      voices.find((v) => v.lang === "en-GB") ??
      voices.find((v) => v.lang.startsWith("en")) ??
      null
    );
  }

  function play() {
    const synth = window.speechSynthesis;
    synth.cancel();
    cancelled.current = false;
    const v = voice();
    paragraphs.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      if (v) u.voice = v;
      u.lang = v?.lang ?? "en-GB";
      u.rate = rate;
      if (i === paragraphs.length - 1) u.onend = () => !cancelled.current && setState("idle");
      synth.speak(u);
    });
    setState("playing");
  }

  function stop() {
    cancelled.current = true;
    window.speechSynthesis.cancel();
    setState("idle");
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-full border border-line bg-white px-2 py-1.5 text-[14px] font-bold" role="group" aria-label="Listen to this lesson">
      {state === "idle" && (
        <button type="button" onClick={play} className="flex items-center gap-2 rounded-full px-3 py-1 text-brand-dark hover:bg-brand-50">
          <Icon name="volume" className="h-5 w-5" /> Listen to this lesson
        </button>
      )}
      {state === "playing" && (
        <button type="button" onClick={() => { window.speechSynthesis.pause(); setState("paused"); }} className="rounded-full px-3 py-1 text-brand-dark hover:bg-brand-50">
          <span className="inline-flex items-center gap-1.5"><Icon name="pause" />Pause</span>
        </button>
      )}
      {state === "paused" && (
        <button type="button" onClick={() => { window.speechSynthesis.resume(); setState("playing"); }} className="rounded-full px-3 py-1 text-brand-dark hover:bg-brand-50">
          <span className="inline-flex items-center gap-1.5"><Icon name="play" />Resume</span>
        </button>
      )}
      {state !== "idle" && (
        <button type="button" onClick={stop} className="rounded-full px-3 py-1 text-muted hover:bg-mist"><span className="inline-flex items-center gap-1.5"><Icon name="stop" />Stop</span></button>
      )}
      <label className="flex items-center gap-1 pr-2 text-[13px] font-semibold text-muted">
        Speed
        <select value={rate} onChange={(e) => setRate(Number(e.target.value))} disabled={state !== "idle"} className="rounded border border-line bg-white px-1 py-0.5">
          <option value={0.8}>Slow</option>
          <option value={0.95}>Normal</option>
          <option value={1.15}>Fast</option>
        </select>
      </label>
    </div>
  );
}
