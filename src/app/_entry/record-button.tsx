"use client";

import { useOffline } from "next/offline";
import { useEffect, useRef, useState } from "react";
import { MAX_RECORDING_SECONDS } from "@/server/journal/speech";
import { transcribeRecording } from "./actions";

type Props = {
  disabled: boolean;
  // Gets the words from each recording, to add to the text box.
  onTranscribed: (words: string) => void;
};

type Status = { state: "idle" } | { state: "recording"; seconds: number } | { state: "transcribing" };

// iPhones record MP4 and Chrome WebM; the first one this browser can make is used.
const FORMATS = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"];
// Small enough that ten minutes still fits in one request to the server.
const BITS_PER_SECOND = 32_000;

// The big Record button. Audio stays in this device's memory until it is sent to be turned into
// words, and is dropped as soon as the words come back. It is never stored.
export function RecordButton({ disabled, onTranscribed }: Props) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const offline = useOffline();
  // The words arrive after the recording stops, so they go to the latest text box, including
  // anything typed meanwhile.
  const addWords = useRef(onTranscribed);
  useEffect(() => {
    addWords.current = onTranscribed;
  });

  // Recording needs browser features the server can't check for, so this waits until it runs here.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser support after mount
    setSupported(typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia);
  }, []);

  // Counts the seconds while recording, and stops at the limit.
  useEffect(() => {
    if (status.state !== "recording") return;
    if (status.seconds >= MAX_RECORDING_SECONDS) {
      recorder.current?.stop();
      return;
    }
    const tick = setTimeout(() => setStatus({ state: "recording", seconds: status.seconds + 1 }), 1000);
    return () => clearTimeout(tick);
  }, [status]);

  // Leaving the screen mid-recording lets go of the microphone.
  useEffect(() => () => recorder.current?.stream.getTracks().forEach((track) => track.stop()), []);

  if (!supported) return null;

  async function start() {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("The microphone is off for this app. Allow it in your device's settings, or type instead.");
      return;
    }
    const mimeType = FORMATS.find((format) => MediaRecorder.isTypeSupported(format));
    const media = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: BITS_PER_SECOND });
    const chunks: Blob[] = [];
    media.ondataavailable = (event) => chunks.push(event.data);
    media.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      recorder.current = null;
      void transcribe(new Blob(chunks, { type: media.mimeType }));
    };
    recorder.current = media;
    media.start();
    setStatus({ state: "recording", seconds: 0 });
  }

  async function transcribe(audio: Blob) {
    setStatus({ state: "transcribing" });
    const form = new FormData();
    form.append("audio", audio);
    const result = await transcribeRecording(form).catch(() => null);
    setStatus({ state: "idle" });
    if (result?.status === "transcribed") addWords.current(result.words);
    else setError(result?.message ?? "Couldn't turn that into words. Check your signal and try again, or type instead.");
  }

  const recording = status.state === "recording";
  return (
    <div className="record">
      <button
        type="button"
        className="record-button"
        data-recording={recording || undefined}
        disabled={disabled || status.state === "transcribing"}
        onClick={() => (recording ? recorder.current?.stop() : start())}
      >
        {recording ? `■ Stop · ${clock(status.seconds)}` : status.state === "transcribing" ? "Turning it into words…" : "● Record"}
      </button>
      <p role="status" className="muted">
        {recording
          ? "Recording. Tap Stop when you're done."
          : status.state === "transcribing" && offline
            ? "No signal. It will be turned into words when the connection is back."
            : ""}
      </p>
      {error && <p role="alert" className="error">{error}</p>}
    </div>
  );
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
