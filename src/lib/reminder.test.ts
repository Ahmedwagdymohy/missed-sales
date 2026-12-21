import { test } from "node:test";
import assert from "node:assert/strict";
import { foldLine, icsText, nextSundayNine, sundayReminderIcs } from "./reminder.ts";

test("nextSundayNine: the coming Sunday at 9, or today when it is Sunday before 9", () => {
  assert.equal(nextSundayNine(new Date(2026, 11, 21, 15, 0)), "20261227T090000"); // Monday
  assert.equal(nextSundayNine(new Date(2026, 11, 27, 8, 30)), "20261227T090000"); // Sunday morning
  assert.equal(nextSundayNine(new Date(2026, 11, 27, 9, 0)), "20270103T090000"); // Sunday at 9: next week
  assert.equal(nextSundayNine(new Date(2026, 11, 26, 23, 59)), "20261227T090000"); // Saturday night
});

test("icsText escapes what iCalendar reserves", () => {
  assert.equal(icsText("Café Nour; Maadi, Cairo\nline 2 \\ end"), "Café Nour\\; Maadi\\, Cairo\\nline 2 \\\\ end");
});

test("foldLine keeps every line within 75 octets and never splits a character", () => {
  const long = `SUMMARY:${"ماذا فات مقهى نور هذا الأسبوع ".repeat(4)}`;
  const folded = foldLine(long);
  for (const part of folded.split("\r\n")) assert.ok(new TextEncoder().encode(part).length <= 75, part);
  assert.equal(folded.split("\r\n ").join(""), long);
});

test("sundayReminderIcs: one weekly event on Sundays, CRLF lines, the link and a stable id", () => {
  const ics = sundayReminderIcs({
    shopId: "00000000-0000-4000-8000-000000000001",
    shopName: "Café Nour",
    url: "https://missed-sales.amplify.app/demo",
    title: "Check what Café Nour turned away",
    description: "Open the owner's week:",
    now: new Date(2026, 11, 21, 10, 0),
  });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(ics));
  assert.match(ics, /\r\nRRULE:FREQ=WEEKLY;BYDAY=SU\r\n/);
  assert.match(ics, /\r\nDTSTART:20261227T090000\r\n/);
  assert.match(ics, /\r\nUID:sunday-00000000-0000-4000-8000-000000000001@missed-sales\r\n/);
  assert.match(ics, /\r\nURL:https:\/\/missed-sales\.amplify\.app\/demo\r\n/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 1);
});
