import { test } from "node:test";
import assert from "node:assert/strict";
import { pickSpeechLang, SPEECH_LANGS } from "./speech-lang.ts";

test("pickSpeechLang prefers an exact match, then the same language, else en-US", () => {
  assert.equal(pickSpeechLang("en-GB", SPEECH_LANGS), "en-US");
  assert.equal(pickSpeechLang("es-MX", SPEECH_LANGS), "es-ES");
  assert.equal(pickSpeechLang("pt-PT", SPEECH_LANGS), "pt-BR");
  assert.equal(pickSpeechLang("ar-SA", SPEECH_LANGS), "ar-EG");
  assert.equal(pickSpeechLang("zh-CN", SPEECH_LANGS), "en-US");
  assert.equal(pickSpeechLang("", SPEECH_LANGS), "en-US");
  assert.equal(pickSpeechLang("hi-IN", SPEECH_LANGS), "hi-IN");
});

test("pickSpeechLang ignores case and a bare language tag", () => {
  assert.equal(pickSpeechLang("FR", SPEECH_LANGS), "fr-FR");
  assert.equal(pickSpeechLang("tr-tr", SPEECH_LANGS), "tr-TR");
});

test("SPEECH_LANGS codes are unique", () => {
  const codes = SPEECH_LANGS.map((entry) => entry.code);
  assert.equal(new Set(codes).size, codes.length);
});
