import raw from '../generated/index.json';
import type { Lesson, LessonMeta } from './types';

export const lessons = raw as LessonMeta[];
export const levels = [
  { n: 1, cefr: 'A1', name: 'Câu ngắn dùng ngay' },
  { n: 2, cefr: 'A2', name: 'Nói rõ việc của mình' },
  { n: 3, cefr: 'B1', name: 'Trao đổi ý kiến' },
  { n: 4, cefr: 'B2', name: 'Thuyết phục và gỡ việc khó' },
  { n: 5, cefr: 'C1', name: 'Nói tinh tế, đúng sắc thái' },
];
export const packs = [
  { id: 'phong-van', name: 'Phỏng vấn xin việc' },
  { id: 'hop-hanh', name: 'Họp hành' },
  { id: 'trinh-bay', name: 'Thuyết trình công việc' },
];
export const groupName = { chung: 'Dùng chung', hoc: 'Đi học', lam: 'Đi làm' };
export const lessonById = (id: string) => lessons.find((l) => l.id === id);
export const lessonOf = (phrase: string) => lessons.find((l) => l.phrases.includes(phrase));

// Mỗi bài là một file riêng, chỉ tải khi cần.
const files = import.meta.glob<{ default: Lesson }>('../../content/lessons/*.json');
export async function loadLesson(id: string): Promise<Lesson> {
  const get = files[`../../content/lessons/${id}.json`];
  if (!get) throw new Error(`Không có bài ${id}`);
  return (await get()).default;
}
