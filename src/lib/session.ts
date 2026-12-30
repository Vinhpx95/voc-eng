import type { Lesson, Line, Phrase, State } from './types';
import { grade, passed, reviewSoon } from './progress';

export type Step = 'listen' | 'cards' | 'role' | 'done';

/** Một buổi học: một bài, hoặc một lượt ôn. Không đụng tới giao diện. */
export class Session {
  step: Step;
  queue: string[] = [];
  flipped = false;
  turn = 0;
  said: string[] = [];
  hard: string[] = [];
  /** Câu không nhớ ở lần hỏi đầu tiên của buổi. */
  forgot: string[] = [];
  readonly ids: string[];
  private first = new Set<string>();
  private tries: Record<string, number> = {};
  /** Lượt của người học trong hội thoại đóng vai. */
  readonly turns: number[] = [];
  /** Bản để nghe và bản để đóng vai. Khác nhau khi bài có talk2, để không chỉ thuộc kịch bản. */
  readonly heard: Line[] = [];
  readonly acted: Line[] = [];

  constructor(private st: State, readonly phrases: Map<string, Phrase>, readonly lesson?: Lesson, reviewIds: string[] = []) {
    if (!lesson) {
      this.ids = [...reviewIds];
      this.queue = [...reviewIds];
      this.step = 'cards';
      return;
    }
    this.ids = lesson.phrases.map((p) => p.id);
    const todo = this.ids.filter((i) => !passed(st, i));
    const redo = !todo.length && !!st.done[lesson.id];
    const other = lesson.talk2 ?? lesson.talk;
    [this.heard, this.acted] = redo ? [other, lesson.talk] : [lesson.talk, other];
    this.acted.forEach((t, i) => { if ('phrase' in t) this.turns.push(i); });
    this.queue = redo ? [...this.ids] : todo;
    // Bài dở vào thẳng câu chưa qua; đủ câu mà chưa đóng vai thì vào đóng vai.
    this.step = redo || todo.length === this.ids.length ? 'listen' : todo.length ? 'cards' : 'role';
  }
  get review() { return !this.lesson; }
  get card(): Phrase { return this.phrases.get(this.queue[0])!; }
  get again() { return this.first.has(this.queue[0]); }
  get line(): Line | undefined { return this.acted[this.turns[this.turn]]; }
  get reply(): Phrase { return this.phrases.get((this.line as { phrase: string }).phrase)!; }

  startCards() { this.step = 'cards'; this.flipped = false; }

  rate(ok: boolean, now: Date) {
    const id = this.queue.shift()!;
    grade(this.st, id, ok, now, { first: !this.first.has(id), review: this.review });
    if (!ok && !this.first.has(id)) this.forgot.push(id);
    this.first.add(id);
    this.tries[id] = (this.tries[id] ?? 0) + 1;
    // Chưa nhớ thì gặp lại sau 4 câu khác, tối đa 3 lần một buổi.
    if (!ok && this.tries[id] <= 3) this.queue.splice(Math.min(4, this.queue.length), 0, id);
    this.flipped = false;
    if (!this.queue.length) this.step = this.review ? 'done' : 'role';
  }
  answer(ok: boolean, now: Date) {
    const id = this.reply.id;
    (ok ? this.said : this.hard).push(id);
    if (!ok) reviewSoon(this.st, id, now);
    this.flipped = false;
    if (++this.turn >= this.turns.length) { this.step = 'done'; this.st.done[this.lesson!.id] = +now; }
  }
  /** Bản chụp để hoàn tác một lần bấm nhầm. */
  snapshot() {
    const { step, queue, flipped, turn, said, hard, forgot, first, tries } = this;
    const copy = structuredClone({ step, queue, flipped, turn, said, hard, forgot, first, tries });
    return () => { Object.assign(this, copy); };
  }
}
