import { Sheet, fromImage } from './sprite';

export type AssetType = 'sprite' | 'script' | 'clip' | 'controller';
export interface Asset { id: string; name: string; type: AssetType; data: any }

/** Asset database. Sprites are decoded and uploaded lazily; scripts and clips are plain data. */
export class AssetStore {
  items = new Map<string, Asset>(); private sheets = new Map<string, Sheet>(); private loading = new Set<string>(); rev = 0;
  onChange: () => void = () => {};
  constructor(private gl: WebGL2RenderingContext) {}
  get(id: string | null | undefined): Asset | undefined { return id ? this.items.get(id) : undefined; }
  list(t?: AssetType): Asset[] { return [...this.items.values()].filter((a) => !t || a.type === t); }
  byName(name: string, t?: AssetType): Asset | undefined { return this.list(t).find((a) => a.name === name); }
  add(type: AssetType, name: string, data: any, id?: string): Asset {
    let nm = name, n = 1; while (this.byName(nm, type)) nm = `${name} ${++n}`;
    const a: Asset = { id: id ?? type[0] + Math.random().toString(36).slice(2, 9), name: nm, type, data }; this.items.set(a.id, a); this.rev++; this.onChange(); return a;
  }
  remove(id: string) { const s = this.sheets.get(id); if (s) this.gl.deleteTexture(s.tex); this.sheets.delete(id); this.items.delete(id); this.rev++; this.onChange(); }
  touch(id: string) { const a = this.items.get(id); if (a?.type === 'sprite') { const s = this.sheets.get(id); if (s) this.gl.deleteTexture(s.tex); this.sheets.delete(id); } this.rev++; this.onChange(); }
  /** Returns the GPU sheet, or null while the image is still decoding. */
  sheet(id: string | null): Sheet | null {
    if (!id) return null; const s = this.sheets.get(id); if (s) return s;
    const a = this.items.get(id); if (!a || a.type !== 'sprite' || this.loading.has(id)) return null;
    this.loading.add(id); const img = new Image();
    img.onload = () => { this.loading.delete(id); if (this.items.get(id) === a) this.sheets.set(id, fromImage(this.gl, img, a.data.fw, a.data.fh)); };
    img.onerror = () => this.loading.delete(id); img.src = a.data.url; return null;
  }
  toJSON(): Asset[] { return this.list(); }
  load(list: Asset[]) { for (const id of [...this.items.keys()]) this.remove(id); for (const a of list) this.items.set(a.id, a); this.rev++; this.onChange(); }
}
