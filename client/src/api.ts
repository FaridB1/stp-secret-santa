const mk = (key: string, store: Storage) => ({
  get token() { try { return store.getItem(key) || ''; } catch { return ''; } },
  set(t: string) { try { t ? store.setItem(key, t) : store.removeItem(key); } catch { /* ignore */ } },
  async call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const r = await fetch('/api' + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.token },
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Xəta baş verdi');
    return d as T;
  },
});
// İştirakçı bir dəfə daxil olur, 7 gün qalır (localStorage). Admin yalnız tab açıq olanda (sessionStorage).
export const P = mk('stp-p', localStorage), A = mk('stp-a', sessionStorage);
