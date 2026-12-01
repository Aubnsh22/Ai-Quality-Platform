"""Check local documentation links, SVG syntax, and captured PNG dimensions."""
import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote

root = Path(__file__).resolve().parents[2]
files = [root / 'README.md', root / 'CONTRIBUTING.md',
         *sorted(path for path in (root / 'docs').rglob('*.md') if '.capture-tools' not in path.parts)]
errors = []
for path in files:
    text = path.read_text(encoding='utf8')
    for target in re.findall(r'(?<!!)\[[^]]+\]\(([^)]+)\)|!\[[^]]*\]\(([^)]+)\)', text):
        href = next((x for x in target if x), '').split('#', 1)[0]
        if not href or href.startswith(('http:', 'https:', 'mailto:')):
            continue
        if not (path.parent / unquote(href)).exists():
            errors.append(f'{path.relative_to(root)}: missing {href}')
    for href in re.findall(r'(?:src|href)="([^"]+)"', text):
        if href.startswith(('http:', 'https:', '#')):
            continue
        if not (path.parent / unquote(href)).exists():
            errors.append(f'{path.relative_to(root)}: missing {href}')
for path in (root / 'docs/assets').rglob('*.svg'):
    try:
        ET.parse(path)
    except ET.ParseError as exc:
        errors.append(f'{path.relative_to(root)}: invalid SVG: {exc}')
for path in (root / 'docs/assets/screenshots').glob('*.png'):
    data = path.read_bytes()[:24]
    if data[:8] != b'\x89PNG\r\n\x1a\n' or struct.unpack('>II', data[16:24]) != (2400, 1500):
        errors.append(f'{path.relative_to(root)}: unexpected PNG or viewport')
if errors:
    raise SystemExit('\n'.join(errors))
print(f'Validated {len(files)} Markdown files, SVG syntax, and screenshot dimensions.')
