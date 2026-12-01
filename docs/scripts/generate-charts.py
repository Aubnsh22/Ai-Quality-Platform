"""Render small, dependency-free SVG charts from saved benchmark artifacts."""
import json
from pathlib import Path
from statistics import mean
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'backend/evaluation/results'
OUT = ROOT / 'docs/assets/charts'
OUT.mkdir(parents=True, exist_ok=True)
COLORS = {'keyword': '#99a7af', 'hybrid': '#59b5d8', 'semantic': '#b8ed00', 'baseline': '#99a7af'}


def svg_chart(name, title, subtitle, labels, values, maximum, suffix='', precision=1):
    width, height = 940, 138 + len(labels) * 74
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-labelledby="t d">',
             f'<title id="t">{escape(title)}</title><desc id="d">{escape(subtitle)}</desc>',
             f'<rect width="{width}" height="{height}" rx="20" fill="#101b28"/>',
             f'<text x="36" y="49" fill="#f7faf2" font-family="Arial,sans-serif" font-size="25" font-weight="700">{escape(title)}</text>',
             f'<text x="36" y="78" fill="#a8b9c0" font-family="Arial,sans-serif" font-size="15">{escape(subtitle)}</text>']
    for i, (label, value) in enumerate(zip(labels, values)):
        y = 126 + i * 74
        color = COLORS.get(label.lower(), '#b8ed00')
        parts += [f'<text x="36" y="{y + 20}" fill="#d7e4e4" font-family="Arial,sans-serif" font-size="18">{escape(label.title())}</text>',
                  f'<rect x="210" y="{y}" width="590" height="24" rx="6" fill="#293847"/>',
                  f'<rect x="210" y="{y}" width="{590 * max(0, min(1, value / maximum)):.1f}" height="24" rx="6" fill="{color}"/>',
                  f'<text x="822" y="{y + 20}" fill="#f7faf2" font-family="Arial,sans-serif" font-size="18" font-weight="700">{value:.{precision}f}{suffix}</text>']
    parts.append('</svg>')
    (OUT / name).write_text('\n'.join(parts) + '\n', encoding='utf8')


tune = json.loads((RESULTS / 'retrieval-tuning-v3.json').read_text(encoding='utf8'))
labels = ['keyword', 'hybrid', 'semantic']
svg_chart('retrieval-development.svg', 'Retrieval Recall@3', 'V3 development · 26 labeled buggy synthetic PRs · higher is better', labels,
          [tune['summary'][x]['recall3'] * 100 for x in labels], 100, '%')
svg_chart('retrieval-development-at5.svg', 'Retrieval Recall@5', 'V3 development · 26 labeled buggy synthetic PRs · higher is better', labels,
          [tune['summary'][x]['recall5'] * 100 for x in labels], 100, '%')

v4 = [json.loads(line) for line in (RESULTS / 'retrieval-v4-untouched.jsonl').read_text(encoding='utf8').splitlines()]
v4 = [row for row in v4 if row.get('kind') == 'retrieval' and row.get('strategies') and row['strategies']['keyword'].get('recall3') is not None]
svg_chart('retrieval-v4.svg', 'First V4 retrieval run', '6 labeled buggy synthetic PRs · first frozen run; later analysis is exploratory', labels,
          [mean(row['strategies'][x]['recall3'] for row in v4) * 100 for x in labels], 100, '%')

paired = [json.loads(line) for line in (RESULTS / 'reviews-v4-baseline-semantic-800.jsonl').read_text(encoding='utf8').splitlines()]
paired = [row for row in paired if row.get('kind') == 'review' and not row.get('error')]
for field, title, unit, divisor, filename in [
    ('latencyMs', 'Local model inference', ' s', 1000, 'inference-latency.svg'),
    ('promptTokens', 'Prompt consumption', ' tokens', 1, 'prompt-tokens.svg'),
]:
    modes = ['baseline', 'semantic']
    vals = [mean(row[field] for row in paired if row['mode'] == mode and row.get(field) is not None) / divisor for mode in modes]
    svg_chart(filename, title, 'V4 corrected 800-token paired run · 24 calls per mode · mean; inference excludes indexing', modes, vals,
              25 if field == 'latencyMs' else 500, unit)
print('Generated 5 SVG charts from saved benchmark artifacts.')
