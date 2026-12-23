"""Demo bölümünü siteden kaldırır: assets/demo klasörü ve sayfalardaki DEMO işaretli satırlar.

    python araclar/demo-kaldir.py             yalnızca ne yapılacağını gösterir
    python araclar/demo-kaldir.py --uygula    kaldırır
"""
import pathlib
import re
import shutil
import sys

KOK = pathlib.Path(__file__).resolve().parent.parent
SAYFALAR = ['index.html', 'firma.html', 'sw.js']
ISARET = re.compile(r'[ \t]*(?:<!-- DEMO -->.*?<!-- /DEMO -->|/\* DEMO \*/.*?/\* /DEMO \*/)[ \t]*\r?\n?', re.S)


def temizle(metin):
    return ISARET.subn('', metin)


def calistir(kok, uygula):
    klasor = kok / 'assets' / 'demo'
    if not klasor.is_dir():
        return ['Demo bölümü zaten kaldırılmış.']
    out = [('silinecek: ' if not uygula else 'silindi: ') + str(p.relative_to(kok)) for p in sorted(klasor.iterdir())]
    for ad in SAYFALAR:
        p = kok / ad
        metin = p.read_bytes().decode('utf-8')
        yeni, n = temizle(metin)
        if n == 0 or 'assets/demo/' in yeni:
            raise SystemExit(f'{ad}: DEMO işaretleri beklendiği gibi değil, hiçbir şey değiştirilmedi.')
        out.append(f"{ad}: {n} bölüm {'çıkarıldı' if uygula else 'çıkarılacak'}")
    if uygula:
        for ad in SAYFALAR:
            p = kok / ad
            p.write_bytes(temizle(p.read_bytes().decode('utf-8'))[0].encode('utf-8'))
        shutil.rmtree(klasor)
    return out


if __name__ == '__main__':
    uygula = '--uygula' in sys.argv[1:]
    print('\n'.join(calistir(KOK, uygula)))
    if not uygula:
        print('\nHiçbir şey değiştirilmedi. Kaldırmak için: python araclar/demo-kaldir.py --uygula')