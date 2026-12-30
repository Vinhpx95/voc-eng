/** Thu âm tại chỗ, tự dừng sau `ms`. Bản thu không rời khỏi máy. */
export interface Recording { stop(): void; result: Promise<string | null> }
export async function record(ms = 10_000): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || !('MediaRecorder' in globalThis)) throw new Error('unsupported');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  try {
    const rec = new MediaRecorder(stream), parts: Blob[] = [];
    const stop = () => { if (rec.state !== 'inactive') rec.stop(); };
    const limit = setTimeout(stop, ms);
    const result = new Promise<string | null>((ok) => {
      rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      rec.onstop = () => { clearTimeout(limit); off(); ok(parts.length ? URL.createObjectURL(new Blob(parts, { type: rec.mimeType })) : null); };
    });
    rec.start();
    return { stop, result };
  } catch (e) { off(); throw e; }
}
