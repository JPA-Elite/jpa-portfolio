"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

export type BookingServiceOption = {
  value: string;
  icon: string;
  title: string;
  description: string;
};

export type BookingLabels = {
  title: string;
  subtitle: string;
  servicesTitle: string;
  sending: string;
  submit: string;
  invalidEmail: string;
  retryIn: string;
  genericError: string;
  networkError: string;
  fullName: string;
  fullNamePlaceholder: string;
  emailAddress: string;
  emailPlaceholder: string;
  preferredDate: string;
  selectDate: string;
  preferredTime: string;
  selectTime: string;
  message: string;
  messagePlaceholder: string;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function date_string(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function format_date(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

function parse_date(value: string): Date | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

type DateTimePickerProps = {
  id: string;
  name: string;
  label: string;
  icon: string;
  type: "date" | "time";
  placeholder: string;
  value: string;
  displayValue: string;
  selectedDate: string;
  onChange: (value: string, display: string) => void;
};

function DateTimePicker({
  id,
  name,
  label,
  icon,
  type,
  placeholder,
  value,
  displayValue,
  selectedDate,
  onChange,
}: DateTimePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedSlotRef = useRef<HTMLButtonElement>(null);
  const [open, set_open] = useState(false);
  const [view, set_view] = useState(() => {
    const base = parse_date(value) ?? new Date();
    return { year: base.getFullYear(), month: base.getMonth() };
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    const on_document_pointer = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        set_open(false);
      }
    };
    document.addEventListener("mousedown", on_document_pointer);
    return () => document.removeEventListener("mousedown", on_document_pointer);
  }, [open]);

  useEffect(() => {
    if (open && type === "time") {
      selectedSlotRef.current?.scrollIntoView({ block: "center" });
    }
  }, [open, type]);

  const toggle = useCallback(() => {
    set_open((current) => {
      if (current) {
        return false;
      }
      const base = parse_date(value) ?? new Date();
      set_view({ year: base.getFullYear(), month: base.getMonth() });
      return true;
    });
  }, [value]);

  const choose = useCallback(
    (next_value: string, next_display: string) => {
      onChange(next_value, next_display);
      set_open(false);
    },
    [onChange],
  );

  const today = useMemo(() => new Date(), [open]);
  const today_start = useMemo(
    () => new Date(today.getFullYear(), today.getMonth(), today.getDate()),
    [today],
  );

  const calendar = useMemo(() => {
    if (type !== "date") {
      return null;
    }
    const first_day = new Date(view.year, view.month, 1).getDay();
    const days_in_month = new Date(view.year, view.month + 1, 0).getDate();
    const days_in_prev = new Date(view.year, view.month, 0).getDate();
    const is_past_view =
      new Date(view.year, view.month, 1) <
      new Date(today_start.getFullYear(), today_start.getMonth(), 1);
    const today_string = date_string(today_start);
    const cells: Array<{ key: string; label: number; date: string | null; past: boolean; today: boolean; selected: boolean }> = [];
    for (let index = first_day - 1; index >= 0; index -= 1) {
      cells.push({ key: `prev-${index}`, label: days_in_prev - index, date: null, past: true, today: false, selected: false });
    }
    for (let day = 1; day <= days_in_month; day += 1) {
      const date = new Date(view.year, view.month, day);
      const string_value = date_string(date);
      cells.push({
        key: string_value,
        label: day,
        date: string_value,
        past: date < today_start,
        today: string_value === today_string,
        selected: Boolean(value) && string_value === value,
      });
    }
    const total_cells = first_day + days_in_month;
    const remaining = (7 - (total_cells % 7)) % 7;
    for (let index = 1; index <= remaining; index += 1) {
      cells.push({ key: `next-${index}`, label: index, date: null, past: true, today: false, selected: false });
    }
    return { cells, days_in_month, is_past_view };
  }, [type, view, today_start, value]);

  const time_slots = useMemo(() => {
    if (type !== "time") {
      return null;
    }
    const selected_date = parse_date(selectedDate);
    const is_today =
      Boolean(selected_date) &&
      selected_date!.getFullYear() === today.getFullYear() &&
      selected_date!.getMonth() === today.getMonth() &&
      selected_date!.getDate() === today.getDate();
    const current_minutes = today.getHours() * 60 + today.getMinutes();
    const slots: Array<{ label: string; value: string; past: boolean }> = [];
    for (let hour = 8; hour <= 23; hour += 1) {
      for (let minute = 0; minute < 60; minute += 30) {
        const ampm = hour >= 12 ? "PM" : "AM";
        const hour_12 = hour % 12 || 12;
        const slot_minutes = hour * 60 + minute;
        slots.push({
          label: `${hour_12}:${pad(minute)} ${ampm}`,
          value: `${pad(hour)}:${pad(minute)}`,
          past: is_today && slot_minutes < current_minutes,
        });
      }
    }
    slots.push({ label: "12:00 AM", value: "00:00", past: is_today && current_minutes > 0 });
    return slots;
  }, [type, selectedDate, today]);

  const shift_month = useCallback((delta: number) => {
    set_view((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  }, []);

  return (
    <div className="dtp-field" data-type={type} ref={containerRef}>
      <label className="dtp-label" htmlFor={id}>
        <ion-icon name={icon} />
        {label} <span className="required-star">*</span>
      </label>
      <div className="dtp-input-wrap">
        <input
          type="text"
          id={id}
          className="dtp-input"
          readOnly
          placeholder={placeholder}
          required
          autoComplete="off"
          value={displayValue}
          onClick={toggle}
          onChange={() => undefined}
        />
        <input type="hidden" name={name} className="dtp-hidden" value={value} readOnly />
        <ion-icon
          className="dtp-icon"
          name={type === "date" ? "calendar-outline" : "time-outline"}
          onClick={toggle}
        />
      </div>
      <div className={open ? "dtp-dropdown open" : "dtp-dropdown"}>
        {open && calendar ? (
          <>
            <div className="dtp-calendar-header">
              <span className="dtp-calendar-month">
                {MONTHS[view.month]} {view.year}
              </span>
              <div className="dtp-calendar-nav">
                <button
                  type="button"
                  className="dtp-nav-btn"
                  disabled={calendar.is_past_view}
                  style={calendar.is_past_view ? { opacity: 0.3 } : undefined}
                  onClick={() => shift_month(-1)}
                >
                  <ion-icon name="chevron-back-outline" />
                </button>
                <button type="button" className="dtp-nav-btn" onClick={() => shift_month(1)}>
                  <ion-icon name="chevron-forward-outline" />
                </button>
              </div>
            </div>
            <div className="dtp-calendar-weekdays">
              {WEEKDAYS.map((day) => (
                <span key={day} className="dtp-weekday">
                  {day}
                </span>
              ))}
            </div>
            <div className="dtp-calendar-days">
              {calendar.cells.map((cell) =>
                cell.date ? (
                  <button
                    key={cell.key}
                    type="button"
                    className={[
                      "dtp-day",
                      cell.today ? "today" : "",
                      cell.selected ? "selected" : "",
                      cell.past ? "past" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    data-date={cell.date}
                    disabled={cell.past}
                    onClick={() => choose(cell.date!, format_date(new Date(`${cell.date}T12:00:00`)))}
                  >
                    {cell.label}
                  </button>
                ) : (
                  <button key={cell.key} type="button" className="dtp-day other-month" disabled>
                    {cell.label}
                  </button>
                ),
              )}
            </div>
          </>
        ) : null}
        {open && time_slots ? (
          <div className="dtp-time-grid">
            {time_slots.map((slot) => {
              const is_selected = value === slot.value && !slot.past;
              return (
                <button
                  key={slot.value}
                  ref={is_selected ? selectedSlotRef : undefined}
                  type="button"
                  className={["dtp-time-slot", slot.past ? "past" : "", is_selected ? "selected" : ""]
                    .filter(Boolean)
                    .join(" ")}
                  data-value={slot.value}
                  disabled={slot.past}
                  onClick={() => choose(slot.value, slot.label)}
                >
                  {slot.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

type StatusState = { message: string; type: "" | "success" | "error" };

export function BookingForm({
  labels,
  services,
  hcaptchaEnabled,
  hcaptchaSiteKey,
}: {
  labels: BookingLabels;
  services: BookingServiceOption[];
  hcaptchaEnabled: boolean;
  hcaptchaSiteKey: string;
}) {
  const [service, set_service] = useState("");
  const [name, set_name] = useState("");
  const [email, set_email] = useState("");
  const [message, set_message] = useState("");
  const [date, set_date] = useState("");
  const [date_label, set_date_label] = useState("");
  const [time, set_time] = useState("");
  const [time_label, set_time_label] = useState("");
  const [status, set_status] = useState<StatusState>({ message: "", type: "" });
  const [retry_seconds, set_retry_seconds] = useState<number | null>(null);
  const [sending, set_sending] = useState(false);

  useEffect(() => {
    if (retry_seconds === null) {
      return;
    }
    if (retry_seconds <= 0) {
      set_retry_seconds(null);
      return;
    }
    const timer = setTimeout(() => {
      set_retry_seconds((current) => (current === null ? null : current - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [retry_seconds]);

  const trimmed_name = name.trim();
  const trimmed_email = email.trim();
  const trimmed_message = message.trim();
  const email_valid = trimmed_email.length === 0 || EMAIL_PATTERN.test(trimmed_email);
  const form_valid =
    trimmed_name.length > 0 &&
    trimmed_name.length <= 50 &&
    trimmed_email.length > 0 &&
    email_valid &&
    Boolean(date) &&
    Boolean(time) &&
    trimmed_message.length > 0 &&
    trimmed_message.length <= 500;
  const blocked = retry_seconds !== null;
  const submit_disabled = !form_valid || blocked || sending;

  const clear_status = useCallback(() => {
    set_status({ message: "", type: "" });
  }, []);

  const select_service = useCallback(
    (value: string) => {
      set_service(value);
      clear_status();
    },
    [clear_status],
  );

  const handle_submit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (submit_disabled) {
        return;
      }
      clear_status();
      set_sending(true);
      const captcha = (window as unknown as { hcaptcha?: { getResponse?: () => string; reset?: () => void } }).hcaptcha;
      const captcha_token = captcha?.getResponse?.() ?? "";
      try {
        const response = await fetch("/api/booking/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmed_name,
            email: trimmed_email,
            preferred_date: date,
            preferred_time: time,
            message: trimmed_message,
            service,
            hcaptcha_token: captcha_token,
          }),
        });
        let data: Record<string, unknown> | null = null;
        try {
          data = (await response.json()) as Record<string, unknown>;
        } catch {
          data = null;
        }
        if (data?.ok) {
          set_status({ message: String(data.message ?? ""), type: "success" });
          set_service("");
          set_name("");
          set_email("");
          set_message("");
          set_date("");
          set_date_label("");
          set_time("");
          set_time_label("");
          captcha?.reset?.();
        } else if (response.status === 429) {
          const retry_after = Number(data?.retry_after_seconds) || 3600;
          set_status({ message: String(data?.message ?? ""), type: "error" });
          set_retry_seconds(retry_after);
        } else {
          set_status({
            message: String(data?.message ?? "") || labels.genericError,
            type: "error",
          });
        }
      } catch {
        set_status({ message: labels.networkError, type: "error" });
      } finally {
        set_sending(false);
      }
    },
    [submit_disabled, clear_status, trimmed_name, trimmed_email, date, time, trimmed_message, service, labels],
  );

  return (
    <section id="booking">
      <div className="booking-header">
        <div className="booking-icon">
          <ion-icon name="book-outline" />
        </div>
        <h1>{labels.title}</h1>
        <p>{labels.subtitle}</p>
      </div>

      <div className="booking-services">
        <h3 className="booking-services-title">{labels.servicesTitle}</h3>
        <div className="booking-services-grid">
          {services.map((option) => (
            <button
              key={option.value}
              type="button"
              className={service === option.value ? "service-card selected" : "service-card"}
              data-service={option.value}
              onClick={() => select_service(option.value)}
            >
              <ion-icon name={option.icon} />
              <span className="service-card-title">{option.title}</span>
              <span className="service-card-desc">{option.description}</span>
            </button>
          ))}
        </div>
        <input type="hidden" id="serviceInput" name="service" value={service} readOnly />
      </div>

      <div className="booking-form-wrapper">
        <form id="bookingForm" className="booking-form" onSubmit={handle_submit}>
          <div className="form-group">
            <label htmlFor="name">
              {labels.fullName} <span className="required-star">*</span>
            </label>
            <input
              type="text"
              id="name"
              name="name"
              maxLength={50}
              required
              placeholder={labels.fullNamePlaceholder}
              value={name}
              onChange={(event) => {
                set_name(event.target.value);
                clear_status();
              }}
            />
            <span className="field-counter">
              <span id="nameCount" style={name.length > 50 ? { color: "#e74c3c" } : undefined}>
                {name.length}
              </span>
              /50
            </span>
          </div>
          <div className="form-group">
            <label htmlFor="email">
              {labels.emailAddress} <span className="required-star">*</span>
            </label>
            <input
              type="email"
              id="email"
              name="email"
              required
              placeholder={labels.emailPlaceholder}
              value={email}
              onChange={(event) => {
                set_email(event.target.value);
                clear_status();
              }}
            />
            <span
              className="field-msg"
              id="emailMsg"
              style={!email_valid ? { color: "#e74c3c" } : undefined}
            >
              {!email_valid ? labels.invalidEmail : ""}
            </span>
          </div>
          <div className="form-group">
            <DateTimePicker
              id="date"
              name="date"
              label={labels.preferredDate}
              icon="calendar-outline"
              type="date"
              placeholder={labels.selectDate}
              value={date}
              displayValue={date_label}
              selectedDate={date}
              onChange={(next, display) => {
                set_date(next);
                set_date_label(display);
                clear_status();
              }}
            />
          </div>
          <div className="form-group">
            <DateTimePicker
              id="time"
              name="time"
              label={labels.preferredTime}
              icon="time-outline"
              type="time"
              placeholder={labels.selectTime}
              value={time}
              displayValue={time_label}
              selectedDate={date}
              onChange={(next, display) => {
                set_time(next);
                set_time_label(display);
                clear_status();
              }}
            />
          </div>
          <div className="form-group">
            <label htmlFor="message">
              {labels.message} <span className="required-star">*</span>
            </label>
            <textarea
              id="message"
              name="message"
              maxLength={500}
              rows={4}
              placeholder={labels.messagePlaceholder}
              value={message}
              onChange={(event) => {
                set_message(event.target.value);
                clear_status();
              }}
            />
            <span className="field-counter">
              <span
                id="messageCount"
                style={message.length > 500 ? { color: "#e74c3c" } : undefined}
              >
                {message.length}
              </span>
              /500
            </span>
          </div>
          {hcaptchaEnabled ? (
            <div className="form-group">
              <div className="captcha-wrapper">
                <div
                  className="h-captcha"
                  data-sitekey={hcaptchaSiteKey}
                  suppressHydrationWarning
                />
              </div>
            </div>
          ) : null}
          <div
            id="bookingStatus"
            className={status.type ? `booking-status booking-status--${status.type}` : "booking-status"}
          >
            {status.message}
            {retry_seconds !== null ? (
              <div className="booking-retry-countdown">
                {labels.retryIn} {Math.floor(retry_seconds / 60)}m {retry_seconds % 60}s
              </div>
            ) : null}
          </div>
          <button type="submit" className="booking-submit" id="submitBtn" disabled={submit_disabled}>
            <ion-icon
              name={sending ? "hourglass-outline" : "paper-plane-outline"}
              id="submitIcon"
            />
            <span id="submitText">{sending ? labels.sending : labels.submit}</span>
          </button>
        </form>
      </div>
    </section>
  );
}
