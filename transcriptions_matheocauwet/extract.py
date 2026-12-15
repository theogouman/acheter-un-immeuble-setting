"""Extrait les transcriptions (sous-titres YouTube) de toutes les vidéos d'une chaîne.

Prérequis :  pip install -U yt-dlp
Usage     :  python extract.py            (chaîne par défaut)
             python extract.py https://www.youtube.com/@autrechaine
Sortie    :  un .txt par vidéo dans ./transcriptions/
"""
import glob, os, re, subprocess, sys

CHANNEL = sys.argv[1] if len(sys.argv) > 1 else "https://www.youtube.com/@matheocauwet"
OUT = "transcriptions"
TMP = os.path.join(OUT, "_vtt")
os.makedirs(TMP, exist_ok=True)

subprocess.run([
    sys.executable, "-m", "yt_dlp",
    "--skip-download", "--write-subs", "--write-auto-subs",
    "--sub-langs", "fr-orig,fr,en-orig,en", "--sub-format", "vtt",
    "--sleep-subtitles", "2", "--sleep-requests", "1",
    "--download-archive", os.path.join(OUT, "done.txt"),
    "-o", os.path.join(TMP, "%(upload_date)s_%(id)s_%(title).80B.%(ext)s"),
    CHANNEL.rstrip("/") + "/videos",
])


def vtt_to_text(path):
    lines, prev = [], ""
    for l in open(path, encoding="utf-8"):
        l = l.strip()
        if not l or "-->" in l or l.startswith(("WEBVTT", "Kind:", "Language:")):
            continue
        l = re.sub(r"<[^>]+>", "", l).strip()
        if l and l != prev:
            lines.append(l)
            prev = l
    txt = []
    for l in lines:
        if txt and l.startswith(txt[-1]):
            txt[-1] = l
        elif l not in txt[-3:]:
            txt.append(l)
    return " ".join(txt)


# une seule langue par vidéo, par ordre de préférence
pref = ["fr-orig", "fr", "en-orig", "en"]
best = {}
for f in glob.glob(os.path.join(TMP, "*.vtt")):
    base, lang = f[:-4].rsplit(".", 1)
    if lang in pref and (base not in best or pref.index(lang) < pref.index(best[base][0])):
        best[base] = (lang, f)

for base, (lang, f) in best.items():
    name = os.path.basename(base) + ".txt"
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(vtt_to_text(f))
    print("OK", name, f"({lang})")
