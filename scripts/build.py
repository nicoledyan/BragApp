"""Build public website files for GitHub Pages."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'dist'
if OUTPUT.exists():
    shutil.rmtree(OUTPUT)
OUTPUT.mkdir()
# Only public files enter the artifact. Never copy .env or Git history.
for name in ['index.html', 'pages.css', 'CNAME', 'robots.txt', 'sitemap.xml', 'images', 'assets', 'downloads', 'features', 'pricing', 'blog', 'links', 'brag-book', 'track-your-wins', 'performance-review-accomplishments', 'privacy', 'terms', 'support']:
    source = ROOT / name
    if source.is_dir():
        shutil.copytree(source, OUTPUT / name)
    else:
        shutil.copy2(source, OUTPUT / name)
(OUTPUT / '.nojekyll').touch()
print('Website built in dist/.')
