"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { animate, useReducedMotion } from "motion/react";
import { EASE_OUT } from "../ui";

export type FeedHandle = { toBottom: (smooth?: boolean) => void; toMessage: (id: string) => boolean };

/**
 * Лента, прижатая к низу. column-reverse: отсчёт прокрутки идёт снизу, поэтому старые сообщения,
 * подгруженные сверху, ничего не сдвигают. Новое снизу: внизу лента плавно подъезжает,
 * а если человек читает выше, место под глазами остаётся на месте.
 */
export function Feed({
  ref, lastId, firstId, label, onTop, onBottom, children,
}: {
  ref?: Ref<FeedHandle>;
  lastId: string | undefined;
  firstId: string | undefined;
  label: string;
  /** Подъехали к началу загруженного. Пусто = раньше ничего нет. */
  onTop?: () => void;
  onBottom?: (atBottom: boolean) => void;
  children: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const last = useRef({ id: lastId, first: firstId, height: 0, bottom: true });
  const reduce = useReducedMotion();
  const [day, setDay] = useState({ text: "", on: false });
  const hide = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hide.current), []);

  // День, который сейчас под верхним краем, если его собственная подпись уже уехала.
  const showDay = (el: HTMLElement) => {
    const edge = el.getBoundingClientRect().top;
    const section = [...el.querySelectorAll<HTMLElement>("[data-day]")].findLast((s) => s.getBoundingClientRect().top < edge - 24);
    const text = section?.dataset.day ?? "";
    setDay((d) => (d.text === (text || d.text) && d.on === Boolean(text) ? d : { text: text || d.text, on: Boolean(text) }));
    clearTimeout(hide.current);
    hide.current = setTimeout(() => setDay((d) => (d.on ? { ...d, on: false } : d)), 1200);
  };
  const callbacks = useRef({ onTop, onBottom });
  useEffect(() => {
    callbacks.current = { onTop, onBottom };
  });

  useLayoutEffect(() => {
    const el = scroller.current!;
    const was = last.current;
    const grown = el.scrollHeight - was.height;
    if (was.height && lastId !== was.id && firstId === was.first && grown > 0) {
      if (!was.bottom) el.scrollTop -= grown;
      else if (!reduce && inner.current) animate(inner.current, { y: [Math.min(grown, 160), 0] }, { duration: 0.32, ease: EASE_OUT });
    }
    last.current = { ...was, id: lastId, first: firstId, height: el.scrollHeight };
  });

  useImperativeHandle(ref, () => ({
    toBottom: (smooth) => scroller.current?.scrollTo({ top: 0, behavior: smooth && !reduce ? "smooth" : "instant" }),
    toMessage: (id) => {
      const el = scroller.current?.querySelector(`[data-id="${CSS.escape(id)}"]`);
      el?.scrollIntoView({ block: "center" });
      return Boolean(el);
    },
  }));

  useEffect(() => {
    if (!top.current || !onTop) return;
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && callbacks.current.onTop?.(), {
      root: scroller.current, rootMargin: "500px 0px 0px",
    });
    observer.observe(top.current);
    return () => observer.disconnect();
    // Новый наблюдатель после каждой загрузки: если начало всё ещё на экране, грузим дальше.
  }, [firstId, Boolean(onTop)]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div
        ref={scroller} role="log" aria-label={label} aria-live="off" tabIndex={0} className="cz-feed hub-scroll"
        onScroll={(e) => {
          showDay(e.currentTarget);
          const bottom = e.currentTarget.scrollTop > -40;
          if (bottom === last.current.bottom) return;
          last.current.bottom = bottom;
          onBottom?.(bottom);
        }}
      >
        <div ref={inner}>
          <div ref={top} aria-hidden />
          {children}
        </div>
      </div>
      <div aria-hidden data-on={day.on} className="hub-float cz-day-float">{day.text}</div>
    </>
  );
}
