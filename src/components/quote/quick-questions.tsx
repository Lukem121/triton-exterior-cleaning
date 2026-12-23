"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Drawing } from "./drawings";
import { answer, recap, unsure, UNSURE, type Answers, type Question, type QuestionId } from "./questions";
import css from "./quote.module.css";

export type Step = QuestionId | "done";
const quiet = "font-display min-h-12 px-4 font-semibold text-navy underline decoration-triton decoration-2 underline-offset-4 hover:text-blue";
const columns: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" };

export const answered = (q: Question, a: Answers) => !!a[q.id]?.length;

/** One small question at a time, each answered with a tap. All of it can be skipped. */
export function QuickQuestions({ questions, answers, step, onAnswer, onStep }: {
  questions: Question[]; answers: Answers; step: Step;
  onAnswer: (id: QuestionId, value: string[]) => void; onStep: (step: Step) => void;
}) {
  const at = questions.findIndex((q) => q.id === step);
  const q = questions[at];
  const heading = useRef<HTMLHeadingElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const touch = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  // After a move, take keyboards and screen readers (and the page, if needed) to the new question.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    heading.current?.focus({ preventScroll: true });
    deck.current?.scrollIntoView({ block: "nearest" });
  }, [step]);

  const go = (to: Step) => { clearTimeout(timer.current); moved.current = true; onStep(to); };
  const next = () => go(questions.slice(at + 1).find((x) => !answered(x, answers))?.id ?? "done");
  // The timer must see the answers as they are when it fires, not when it was set.
  const nextNow = useRef(next);
  useEffect(() => { nextNow.current = next; });

  const pick = (id: string) => onAnswer(q.id, answer(q, answers[q.id], id));
  /** A tap on a single choice is the whole answer, so move on. Arrow keys only browse, so they wait for Next. */
  const tapped = () => {
    clearTimeout(timer.current);
    if (!touch.current || q.many) return;
    timer.current = window.setTimeout(() => nextNow.current(), q.id === "cars" ? 800 : 450);
  };

  let body: ReactNode;
  if (!q) {
    body = (
      <div className={css.ask}>
        <h3 ref={heading} tabIndex={-1} className="text-navy outline-none">That’s the questions done.</h3>
        <p className="mt-1 text-[16px] text-muted">Tap an answer to change it.</p>
        <ul className="mt-4 flex flex-wrap gap-2 sm:gap-2.5">
          {questions.map((x) => {
            const said = recap(x, answers);
            return (
              <li key={x.id}>
                <button type="button" onClick={() => go(x.id)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-left text-[15px] sm:gap-2 sm:px-4 sm:text-[16px] leading-tight text-navy shadow-[inset_0_0_0_2px_rgb(16_56_96/.18)] hover:shadow-[inset_0_0_0_2px_var(--color-blue)]">
                  <span className="sr-only">{x.about}: {x.ask}</span>
                  {said ? <><Icon name="Check" className="size-4 text-blue" />{said}</> : <span className="text-muted">{x.about}: skipped</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  } else {
    const has = answers[q.id] ?? [];
    const type = q.many ? "checkbox" : "radio";
    body = (
      <div key={q.id} className={css.ask}>
        <fieldset aria-labelledby={`ask-${q.id}`} onPointerDown={() => { touch.current = true; }} onKeyDown={() => { touch.current = false; }}>
          <p className="font-medium text-blue">{q.about}</p>
          <h3 id={`ask-${q.id}`} ref={heading} tabIndex={-1} className="text-navy outline-none">
            {q.ask} {q.many && <span className="font-sans text-[16px] font-normal text-muted">Tap all that apply</span>}
          </h3>
          <div className={`mt-4 grid gap-2.5 sm:gap-4 ${columns[q.options.length]}`}>
            {q.options.map((o) => (
              <label key={o.id} className={`${css.option} group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl bg-white shadow-[inset_0_0_0_2px_rgb(16_56_96/.14),0_3px_0_rgb(16_56_96/.16)] transition duration-150 hover:-translate-y-0.5 has-checked:translate-y-0.5 has-checked:shadow-[0_0_0_3px_var(--color-blue)] has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-triton`}>
                <input type={type} name={`ask-${q.id}`} value={o.id} checked={has.includes(o.id)} onChange={() => pick(o.id)} onClick={tapped} className="sr-only" />
                <span className="block overflow-hidden"><Drawing q={q.id} id={o.id} answers={answers} /></span>
                <span className="font-display flex grow flex-col items-center justify-center px-1.5 py-2 text-center text-[15px] leading-tight font-semibold text-navy group-has-checked:bg-blue group-has-checked:text-white sm:text-[16px]">
                  {o.label}{q.id === "cars" && <span className="sr-only">{o.id === "1" ? " car" : " cars"}</span>}
                  {o.hint && <span className="mt-0.5 font-sans text-[14px] font-normal">{o.hint}</span>}
                </span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-2">
            {at > 0 ? <button type="button" onClick={() => go(questions[at - 1].id)} className={`${quiet} -ml-4`}>Back</button> : <span />}
            <div className="flex items-center gap-2 sm:gap-3">
              <label className="font-display flex min-h-12 cursor-pointer items-center rounded-full bg-white px-4 font-semibold text-navy shadow-[inset_0_0_0_2px_rgb(16_56_96/.18)] hover:shadow-[inset_0_0_0_2px_var(--color-blue)] has-checked:bg-navy has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-triton">
                <input type={type} name={`ask-${q.id}`} value={UNSURE} checked={has.includes(UNSURE)} onChange={() => pick(UNSURE)} onClick={tapped} className="sr-only" />
                {unsure.label}
              </label>
              <button type="button" onClick={next} className={has.length ? "btn !min-h-12" : quiet}>{has.length ? "Next" : "Skip"}</button>
            </div>
          </div>
        </fieldset>
      </div>
    );
  }

  return (
    <div ref={deck} className="scroll-mb-24 overflow-hidden rounded-card bg-foam p-4 sm:p-6 lg:scroll-mb-6">
      <div aria-hidden="true" className="mb-4 flex gap-1.5">
        {questions.map((x) => <span key={x.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${answered(x, answers) ? "bg-blue" : x.id === step ? "bg-triton" : "bg-navy/15"}`} />)}
      </div>
      {body}
    </div>
  );
}
