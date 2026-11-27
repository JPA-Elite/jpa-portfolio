const PH_OFFSET_HOURS = 8;

export function toPhilippines(value: Date | null | undefined): Date | null {
  if (!value || Number.isNaN(new Date(value).getTime())) {
    return null;
  }
  return new Date(new Date(value).getTime() + PH_OFFSET_HOURS * 60 * 60 * 1000);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateTimePH(value: Date | null | undefined): string {
  if (!value || Number.isNaN(new Date(value).getTime())) {
    return "";
  }
  const date = new Date(value);
  let hours = date.getUTCHours();
  const meridiem = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) {
    hours = 12;
  }
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    hours,
  )}:${pad(date.getUTCMinutes())} ${meridiem}`;
}

export function formatDatePH(value: Date | null | undefined): string {
  if (!value || Number.isNaN(new Date(value).getTime())) {
    return "";
  }
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export type PhilippinesNow = {
  visit_date: string;
  timestamp: string;
  occurred_at: string;
};

export function philippinesNow(now: Date = new Date()): PhilippinesNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const lookup: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      lookup[part.type] = part.value;
    }
  }

  const year = lookup.year;
  const month = lookup.month;
  const day = lookup.day;
  const hour24 = Number.parseInt(lookup.hour, 10) % 24;
  const minute = lookup.minute;
  const second = lookup.second;

  const meridiem = hour24 >= 12 ? "PM" : "AM";
  let hour12 = hour24 % 12;
  if (hour12 === 0) {
    hour12 = 12;
  }

  return {
    visit_date: `${year}-${month}-${day}`,
    timestamp: `${month}/${day}/${year} - ${pad(hour12)}:${minute} ${meridiem}`,
    occurred_at: `${year}-${month}-${day}T${pad(hour24)}:${minute}:${second}+08:00`,
  };
}

export function parseDateValue(value: unknown): Date | null {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}
