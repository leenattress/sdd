import type { Entry } from './model';

export interface Folder {
  name: string;
  entries: Entry[];
  // Set when the browser can write back to the specs folder.
  dir?: FileSystemDirectoryHandle;
}

const SPEC_FILE = /\.(feature|ya?ml)$/i;
const SKIP = (name: string) => name.startsWith('.') || name === 'node_modules';

export const canWrite = typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

// Asks for a folder with read and write access. Returns undefined if the user cancels.
export async function pickSpecsFolder(): Promise<Folder | null | undefined> {
  let root: FileSystemDirectoryHandle;
  try {
    root = await window.showDirectoryPicker!({ id: 'specs', mode: 'readwrite' });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return undefined;
    throw e;
  }
  const dir = root.name === 'specs' ? root : await findSpecs(root);
  if (!dir) return null;
  const entries: Entry[] = [];
  await readDir(dir, '', entries);
  return { name: root.name, entries, dir };
}

// The shallowest folder called specs, looking at most 3 levels down.
async function findSpecs(root: FileSystemDirectoryHandle): Promise<FileSystemDirectoryHandle | null> {
  let level = [root];
  for (let depth = 0; depth < 3 && level.length; depth++) {
    const next: FileSystemDirectoryHandle[] = [];
    for (const d of level) {
      for await (const [name, h] of d.entries()) {
        if (h.kind !== 'directory' || SKIP(name)) continue;
        if (name === 'specs') return h as FileSystemDirectoryHandle;
        next.push(h as FileSystemDirectoryHandle);
      }
    }
    level = next;
  }
  return null;
}

async function readDir(dir: FileSystemDirectoryHandle, prefix: string, out: Entry[]) {
  for await (const [name, h] of dir.entries()) {
    if (SKIP(name)) continue;
    if (h.kind === 'directory') await readDir(h as FileSystemDirectoryHandle, `${prefix}${name}/`, out);
    else if (SPEC_FILE.test(name)) out.push({ path: prefix + name, text: await (await (h as FileSystemFileHandle).getFile()).text() });
  }
}

export async function writeSpecFile(dir: FileSystemDirectoryHandle, name: string, text: string) {
  const file = await dir.getFileHandle(name, { create: true });
  const w = await file.createWritable();
  await w.write(text);
  await w.close();
}

// For browsers that can't write to a folder: hand the file over as a download.
export function downloadFile(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/yaml' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Finds the shallowest specs folder in a picked folder and reads its spec files.
export async function readSpecsFolder(files: File[]): Promise<Folder | null> {
  const candidates = files
    .map(f => {
      const segs = f.webkitRelativePath.split('/');
      return { f, segs, at: segs.indexOf('specs') };
    })
    .filter(x => x.at >= 0 && /\.(feature|ya?ml)$/i.test(x.f.name));
  if (!candidates.length) return null;
  const depth = Math.min(...candidates.map(x => x.at));
  const root = candidates.find(x => x.at === depth)!.segs.slice(0, depth + 1).join('/');
  const chosen = candidates.filter(x => x.segs.slice(0, depth + 1).join('/') === root);
  const entries = await Promise.all(chosen.map(async x => ({ path: x.segs.slice(depth + 1).join('/'), text: await x.f.text() })));
  return { name: files[0].webkitRelativePath.split('/')[0], entries };
}
