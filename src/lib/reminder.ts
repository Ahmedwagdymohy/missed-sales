// "Remind me every Sunday": a calendar file with a weekly event, since the app has no scheduled jobs.
// The phone's calendar does the reminding. Pure, so it runs under plain `node --test`.

export type ReminderInput = {
  /** Used in the event's id, so importing the file twice updates one event instead of adding two. */
  shopId: string;
  shopName: string;
  /** The owner's week, absolute. */
  url: string;
  title: string;
  description: string;
  now: Date;
};

/** The next Sunday at 9:00 local time, as a floating iCalendar date-time ("20261227T090000"); today if it is Sunday before 9. */
export function nextSundayNine(now: Date): string {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0);
  const daysToSunday = (7 - now.getDay()) % 7;
  at.setDate(at.getDate() + daysToSunday);
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 7);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}T090000`;
}

/** Text as an iCalendar value: backslash, semicolon, comma and newline escaped. */
export function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets folded with CRLF and a space, without splitting a character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function utcStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** The .ics file: one event, every Sunday at 9:00 local time, with a reminder when it starts. */
export function sundayReminderIcs(input: ReminderInput): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Missed Sales//Sunday reminder//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:sunday-${input.shopId.replace(/[^A-Za-z0-9-]/g, "")}@missed-sales`,
    `DTSTAMP:${utcStamp(input.now)}`,
    `DTSTART:${nextSundayNine(input.now)}`,
    "DURATION:PT15M",
    "RRULE:FREQ=WEEKLY;BYDAY=SU",
    `SUMMARY:${icsText(input.title)}`,
    `DESCRIPTION:${icsText(`${input.description}\n${input.url}`)}`,
    `URL:${input.url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(input.title)}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
