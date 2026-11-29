"use client";

import { createElement, type ElementType, type ReactNode, type MouseEvent, type ChangeEvent, type KeyboardEvent, type FocusEvent, type FormEvent, type SyntheticEvent } from "react";

type ClickableProps = {
  as?: ElementType;
  event?: "click" | "change" | "input" | "keydown" | "keyup" | "focus" | "blur" | "submit" | "load" | "error";
  onAction?: (event: SyntheticEvent<Element>) => void;
  code?: string;
  children?: ReactNode;
  [key: string]: unknown;
};

const HANDLER_NAMES: Record<string, string> = {
  click: "onClick",
  change: "onChange",
  input: "onInput",
  keydown: "onKeyDown",
  keyup: "onKeyUp",
  focus: "onFocus",
  blur: "onBlur",
  submit: "onSubmit",
  load: "onLoad",
  error: "onError",
} as const;

const COMPILED = new Map<string, (this: Element, event: Event) => void>();

function compiled_handler(code: string): (this: Element, event: Event) => void {
  const cached = COMPILED.get(code);
  if (cached) return cached;
  const handler = new Function("event", code) as (this: Element, event: Event) => void;
  COMPILED.set(code, handler);
  return handler;
}

export function Clickable({
  as = "button",
  event = "click",
  onAction,
  code,
  children,
  ...props
}: ClickableProps) {
  const handlerName = HANDLER_NAMES[event] ?? "onClick";

  const handleEvent = (domEvent: SyntheticEvent<Element>) => {
    onAction?.(domEvent);
    if (typeof code === "string" && code.trim() && domEvent.currentTarget) {
      compiled_handler(code).call(domEvent.currentTarget, domEvent.nativeEvent);
    }
  };

  return createElement(
    as,
    {
      ...props,
      [handlerName]: handleEvent,
    },
    children,
  );
}
