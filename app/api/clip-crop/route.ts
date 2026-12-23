import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Cut a performance clip for Instagram (social.html, Clips → big view → crop).
 *
 * Laptop only: runs ffmpeg on sober-performance-vid/clips/<file> and writes
 * sober-performance-vid/edits/exports/<name>-<ratio>/<name>-<ratio>.mp4 (a new folder per export). The videos are never deployed,
 * so outside `npm run dev` this route is a 404.
 *
 * Body: { file, ratio: "4x5" | "3x4" | "1x1" | "9x16" | "full", x, y, w, h (crop box as
 * fractions of the upright picture), start, end, cover (seconds, optional),
 * overlays: [{ png: "data:image/png;base64,…", until?: seconds, fps?, in?: [png…], out?: [png…] }] (optional) }.
 * The overlays (frame, hook text) are drawn by the page at the output size and
 * burned in on top. Without `until` one stays for the whole cut. With it, the overlay
 * is its `in` frames, then `png` held, then its `out` frames (at `fps`), gone at `until`
 * seconds: that is how the hook text animates in and out. `cover` (optional) is what the
 * overlay looks like on the cover JPG, when it differs (the text placed elsewhere there).
 *
 * Next to the video, in the same folder, it writes <folder>-cover.jpg: the frame at `cover` (default: the start
 * of the cut) with every overlay's still on top, full brightness, in SDR.
 */

export const dynamic = "force-dynamic";

const ROOT = path.join(process.cwd(), "sober-performance-vid");
const DIR = path.join(ROOT, "clips");  // the originals
const OUT = 1080;  // short side of the output
const RATIOS: Record<string, number> = { "4x5": 4 / 5, "3x4": 3 / 4, "1x1": 1, "9x16": 9 / 16 };

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args);
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("error", reject);
    p.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim().split("\n").slice(-3).join("\n")))));
  });
}

type Overlay = { png: string; cover?: string; until?: number; fps?: number; in?: string[]; out?: string[] };
const isPng = (p: unknown) => typeof p === "string" && p.startsWith("data:image/png;base64,");

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const b = await req.json().catch(() => null);
  const nums = [b?.x, b?.y, b?.w, b?.h].map(Number);
  const overlays: Overlay[] = Array.isArray(b?.overlays) ? b.overlays : [];
  // Only a file that is in the folder, by its exact name: no paths.
  if (!b || typeof b.file !== "string" || !readdirSync(DIR).includes(b.file) ||
      !(b.ratio in RATIOS || b.ratio === "full") || nums.some((n) => !(n >= 0 && n <= 1)) ||
      overlays.length > 4 || overlays.some((o) => !isPng(o?.png) || (o.cover != null && !isPng(o.cover)) ||
        [o.in ?? [], o.out ?? []].some((q) => !Array.isArray(q) || q.length > 120 || !q.every(isPng))))
    return Response.json({ error: "Bad request" }, { status: 400 });
  const [x, y, w, h] = nums;

  // Upright size and colour of the source.
  const probe = JSON.parse(await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-print_format", "json",
    "-show_entries", "stream=width,height,pix_fmt,color_transfer:stream_side_data=rotation", path.join(DIR, b.file)]));
  const v = probe.streams[0];
  const rot = Math.abs(Number(v.side_data_list?.find((d: { rotation?: number }) => "rotation" in d)?.rotation || 0));
  const [W, H] = rot % 180 === 90 ? [v.height, v.width] : [v.width, v.height];
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  const cw = Math.min(even(w * W), W), ch = Math.min(even(h * H), H);
  const cx = Math.min(Math.round(x * W), W - cw), cy = Math.min(Math.round(y * H), H - ch);
  // Short side 1080, as the page draws the overlays (outSize in social.html).
  const ratio = RATIOS[b.ratio] ?? cw / ch;
  const [outW, outH] = ratio <= 1 ? [OUT, even(OUT / ratio)] : [even(OUT * ratio), OUT];

  // iPhone clips are HDR (HLG, 10-bit): keep them HDR in HEVC, as the phone does. Others: plain H.264.
  const hdr = v.color_transfer === "arib-std-b67" || v.color_transfer === "smpte2084";
  const enc = hdr
    ? ["-c:v", "hevc_videotoolbox", "-profile:v", "main10", "-b:v", "20M", "-tag:v", "hvc1",
       "-color_primaries", "bt2020", "-color_trc", v.color_transfer, "-colorspace", "bt2020nc"]
    : ["-c:v", "libx264", "-preset", "medium", "-crf", "18"];

  // Overlays: PNG → YUV with the video's own matrix. On HDR, white is brought down to
  // HLG reference white (75 %), or the text would glare at full HDR peak.
  const tmp = mkdtempSync(path.join(os.tmpdir(), "clip-fx-"));
  const inputs: string[] = [];
  const put = (file: string, png: string) => writeFileSync(path.join(tmp, file), Buffer.from(png.slice(png.indexOf(",") + 1), "base64"));
  let graph = `[0:v]crop=${cw}:${ch}:${cx}:${cy},scale=${outW}:${outH}:flags=lanczos,format=${hdr ? "yuv420p10le" : "yuv420p"}[b0]`;
  let nIn = 1, nb = 0;
  overlays.forEach((o, i) => {
    const until = Number(o.until) || 0, fps = Math.min(Math.max(Number(o.fps) || 30, 1), 60);
    const pin = o.in ?? [], pout = o.out ?? [];
    put(`o${i}.png`, o.png);
    put(`c${i}.png`, o.cover ?? o.png);
    // Its parts, one input each: in frames, the still, out frames. Strung together below.
    const parts: string[] = [];
    const add = (args: string[]) => { inputs.push(...args); parts.push(`[${nIn++}:v]`); };
    const seq = (pngs: string[], tag: string) => {
      if (!pngs.length) return;
      pngs.forEach((p, n) => put(`o${i}${tag}${String(n).padStart(3, "0")}.png`, p));
      add(["-framerate", String(fps), "-i", path.join(tmp, `o${i}${tag}%03d.png`)]);
    };
    if (until > 0) {
      seq(pin, "i");
      const hold = until - (pin.length + pout.length) / fps;
      if (hold > .001) add(["-loop", "1", "-framerate", String(fps), "-t", hold.toFixed(3), "-i", path.join(tmp, `o${i}.png`)]);
      seq(pout, "o");
    } else add(["-i", path.join(tmp, `o${i}.png`)]);
    if (!parts.length) return;
    const src = parts.length > 1
      ? parts.map((p, k) => `${p}format=rgba,setsar=1[p${i}_${k}]`).join(";") + ";" +
        parts.map((_, k) => `[p${i}_${k}]`).join("") + `concat=n=${parts.length}:v=1:a=0,`
      : parts[0];
    graph += `;${src}scale=${outW}:${outH},format=rgba` + (hdr ? ",colorchannelmixer=rr=.75:gg=.75:bb=.75" : "") +
      `,scale=out_color_matrix=${hdr ? "bt2020" : "bt709"}:out_range=tv,format=${hdr ? "yuva420p10le" : "yuva420p"}[o${i}]` +
      `;[b${nb}][o${i}]overlay=0:0:format=${hdr ? "yuv420p10" : "yuv420"}${until > 0 ? ":eof_action=pass" : ""}[b${nb + 1}]`;
    nb++;
  });
  graph += `;[b${nb}]format=${hdr ? "p010le" : "yuv420p"}[v]`;

  const start = Math.max(0, Number(b.start) || 0), end = Number(b.end) || 0;
  const coverAt = b.cover == null ? start : Math.max(0, Number(b.cover) || 0);
  const edits = path.join(ROOT, "edits", "exports");
  mkdirSync(edits, { recursive: true });
  const base = `${b.file.replace(/\.\w+$/, "")}-${b.ratio}${overlays.length ? "-fx" : ""}`;
  // One folder per export: edits/<base>/, then <base>-2/, <base>-3/ …; the video and its cover go inside.
  let folder = base;
  for (let n = 2; existsSync(path.join(edits, folder)); n++) folder = `${base}-${n}`;
  mkdirSync(path.join(edits, folder));
  const name = `${folder}/${folder}.mp4`;
  const cover = `${folder}/${folder}-cover.jpg`;

  try {
    await run("ffmpeg", ["-v", "error", "-y",
      ...(start ? ["-ss", String(start)] : []), ...(end > start ? ["-t", String(end - start)] : []),
      "-i", path.join(DIR, b.file), ...inputs, "-filter_complex", graph, "-map", "[v]", "-map", "0:a:0?",  // first audio: iPhones add a spatial (APAC) track ffmpeg can't decode
     
      ...enc, "-fpsmax", "60", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", path.join(edits, name)]);
    // The cover: same crop at the cover frame, HDR brought to SDR (HLG read as bt2020 10-bit gamma), stills on top.
    let cg = `[0:v]crop=${cw}:${ch}:${cx}:${cy},scale=${outW}:${outH}:flags=lanczos` +
      (hdr ? ",format=yuv420p10le,colorspace=all=bt709:iall=bt2020:itrc=bt2020-10:format=yuv420p" : "") + ",format=rgb24[c0]";
    overlays.forEach((_, i) => { cg += `;[${i + 1}:v]scale=${outW}:${outH},format=rgba[s${i}];[c${i}][s${i}]overlay=0:0:format=rgb[c${i + 1}]`; });
    await run("ffmpeg", ["-v", "error", "-y", ...(coverAt ? ["-ss", String(coverAt)] : []), "-i", path.join(DIR, b.file),
      ...overlays.flatMap((_, i) => ["-i", path.join(tmp, `c${i}.png`)]),
      "-filter_complex", cg, "-map", `[c${overlays.length}]`, "-frames:v", "1", "-q:v", "2", path.join(edits, cover)]);
  } catch (e) {
    rmSync(path.join(edits, folder), { recursive: true, force: true });  // no half-made export left behind
    return Response.json({ error: String((e as Error).message) }, { status: 500 });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return Response.json({ file: `edits/exports/${name}`, cover: `edits/exports/${cover}`, folder: `edits/exports/${folder}`, width: outW, height: outH });
}
