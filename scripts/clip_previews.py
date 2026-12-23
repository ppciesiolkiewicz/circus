#!/usr/bin/env python3
"""Previews and list for the performance clips on the Instagram page (public/social.html).

The videos live in sober-performance-vid/clips/ on the laptop only (gitignored, never pushed).
For every video there this makes data/previews/<file>.jpg (one frame, 480 px) and writes
data/clips.json (when it was filmed, length, size), both in sober-performance-vid/. The page reads them.
Exports of the crop tool go to edits/exports/; hand-made files sit in edits/other/.

Run after adding or deleting clips:  python3 scripts/clip_previews.py   (needs ffmpeg)
"""
import json, os, subprocess, sys

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sober-performance-vid')
ROOT = os.path.join(BASE, 'clips')
DATA = os.path.join(BASE, 'data')
PREV = os.path.join(DATA, 'previews')
VIDEO = ('.mov', '.mp4', '.m4v')


def probe(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', path],
                         capture_output=True, text=True, check=True).stdout
    info = json.loads(out)
    fmt = info['format']
    tags = fmt.get('tags', {})
    v = next(s for s in info['streams'] if s['codec_type'] == 'video')
    w, h = v['width'], v['height']
    rot = v.get('tags', {}).get('rotate') or next(
        (d.get('rotation') for d in v.get('side_data_list', []) if 'rotation' in d), 0)
    if abs(int(float(rot))) % 180 == 90:
        w, h = h, w
    # Phone time with its own offset (local time where it was filmed), else UTC, else file time.
    when = tags.get('com.apple.quicktime.creationdate') or tags.get('creation_time')
    return {
        'seconds': round(float(fmt['duration'])),
        'mb': round(int(fmt['size']) / 1048576),
        'recorded': when[:16] if when else None,
        'portrait': h > w,
        'phone': tags.get('com.apple.quicktime.model'),
    }


def main():
    if not os.path.isdir(ROOT):
        sys.exit('No sober-performance-vid/clips/ folder.')
    os.makedirs(PREV, exist_ok=True)
    clips = []
    for name in sorted(os.listdir(ROOT)):
        if not name.lower().endswith(VIDEO):
            continue
        path = os.path.join(ROOT, name)
        c = {'file': name, **probe(path)}
        if not c['recorded']:
            import datetime
            c['recorded'] = datetime.datetime.fromtimestamp(os.path.getmtime(path)).isoformat()[:16]
        jpg = os.path.join(PREV, name + '.jpg')
        if not os.path.exists(jpg):
            at = c['seconds'] * 0.3  # past the start: lighting up, walking in
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(at), '-i', path, '-frames:v', '1',
                            '-vf', 'scale=480:480:force_original_aspect_ratio=increase', '-q:v', '5', jpg], check=True)
            print('preview', name)
        clips.append(c)
    # Previews of deleted clips go too.
    keep = {c['file'] + '.jpg' for c in clips}
    for j in os.listdir(PREV):
        if j not in keep:
            os.remove(os.path.join(PREV, j))
    clips.sort(key=lambda c: c['recorded'])
    with open(os.path.join(DATA, 'clips.json'), 'w') as f:
        json.dump(clips, f, indent=1)
    print(len(clips), 'clips →', os.path.normpath(os.path.join(DATA, 'clips.json')))


if __name__ == '__main__':
    main()
