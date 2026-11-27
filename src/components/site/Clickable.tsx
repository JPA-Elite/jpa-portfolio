"use client";

import { createElement, type ElementType, type ReactNode } from "react";

type ClickableProps = {
  as?: ElementType;
  event?: "click" | "change" | "input" | "keydown" | "keyup" | "load" | "error";
  code: string;
  children?: ReactNode;
  [key: string]: unknown;
};

const HANDLER_NAMES = {
  click: "onClick",
  change: "onChange",
  input: "onInput",
  keydown: "onKeyDown",
  keyup: "onKeyUp",
  load: "onLoad",
  error: "onError",
} as const;

export function Clickable({
  as = "button",
  event = "click",
  code,
  children,
  ...props
}: ClickableProps) {
  const handler_name = HANDLER_NAMES[event];
  return createElement(
    as,
    {
      ...props,
      [handler_name]: (domEvent: { currentTarget: Element }) => {
        new Function("event", code).call(domEvent.currentTarget, domEvent);
      },
    },
    children,
  );
}
