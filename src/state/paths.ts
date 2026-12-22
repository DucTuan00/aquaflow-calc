/** Đọc/ghi một trường của ProjectInput theo đường dẫn "a.b.0.c". */
export function getAt(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown> | null | undefined)?.[key], source);
}

/** Trả bản sao đã đổi giá trị; phần không đụng tới giữ nguyên tham chiếu. */
export function setAt<T>(source: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split('.');
  const copy = (Array.isArray(source) ? [...source] : { ...(source as object) }) as Record<string, unknown>;
  copy[head] = rest.length > 0 ? setAt(copy[head], rest.join('.'), value) : value;
  return copy as T;
}
