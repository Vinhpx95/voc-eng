import { preview } from './site';
/** Cấu hình web của Firebase. Đây là thông tin công khai, dữ liệu được bảo vệ bằng firestore.rules.
 *  Để null thì web không có đăng nhập và mọi bài đều mở. */
type Config = { apiKey: string; authDomain: string; projectId: string; appId?: string };
const config = {
  apiKey: 'AIzaSyCH1AFu1QfR6LGyWwJBh1kl4I8n2Blv7e4',
  authDomain: 'voc-lang-eng.firebaseapp.com',
  projectId: 'voc-lang-eng',
  appId: '1:492613788077:web:d01583c717fc805aea0124',
} as Config | null;
const test = import.meta.env.PUBLIC_FIREBASE;
export const firebase: Config | null = preview ? null : test ? JSON.parse(test) : config;
