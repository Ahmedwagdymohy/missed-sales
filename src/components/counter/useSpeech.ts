"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { pickSpeechLang, SPEECH_LANGS } from "@/lib/speech-lang";

// The browser's own speech recognition (free, on the device's browser). Hidden where unsupported.
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecognitionConstructor = new () => Recognition;

export function useSpeech(onHeard: (text: string) => void) {
  const supported = useSyncExternalStore(noSubscribe, hasRecognition, () => false);
  const [listening, setListening] = useState(false);
  // The staff member's choice wins; until then, follow the browser's language.
  const [chosen, setLang] = useState<string | null>(null);
  const fallback = useSyncExternalStore(noSubscribe, browserSpeechLang, () => "en-US");
  const lang: string = chosen ?? fallback;
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  const start = useCallback(() => {
    const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
    const Constructor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Constructor) return;
    const instance = new Constructor();
    instance.lang = lang;
    instance.interimResults = false;
    instance.maxAlternatives = 1;
    instance.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript ?? "";
      if (text) heard.current(text);
    };
    instance.onerror = (event) => {
      setError(
        event.error === "not-allowed"
          ? "The microphone is blocked. Allow it in the browser, or type instead."
          : event.error === "no-speech"
            ? "Didn't hear anything. Press Say it and speak after the beep."
            : "Couldn't listen just now. Type it instead.",
      );
    };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    setError(null);
    setListening(true);
    instance.start();
  }, [lang]);

  const stop = useCallback(() => {
    recognition.current?.stop();
    setListening(false);
  }, []);

  return { supported, listening, lang, setLang, start, stop, error };
}

function noSubscribe() {
  return () => {};
}

function browserSpeechLang(): string {
  return pickSpeechLang(navigator.language, SPEECH_LANGS);
}

function hasRecognition(): boolean {
  const scope = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return Boolean(scope.SpeechRecognition ?? scope.webkitSpeechRecognition);
}
