# Builds FallenLineage-Setup.exe from the current game files.  Run:  python installer/build.py   (needs Pillow for the icon)
import io, os, subprocess, tempfile, zipfile
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
csc = r'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
ico = os.path.join(here, 'icon.ico')
if not os.path.exists(ico):
    S = 1024; im = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((20, 20, S-20, S-20), 200, fill='#1c1828', outline='#e8c46e', width=36)
    k = Image.new('RGBA', (S, S)); q = ImageDraw.Draw(k)
    q.polygon([(512, 90), (592, 230), (592, 600), (432, 600), (432, 230)], fill='#dfe6f0'); q.polygon([(512, 90), (592, 230), (592, 600), (512, 600)], fill='#98a6bc')
    q.rounded_rectangle((350, 596, 674, 660), 28, fill='#e8c46e'); q.rounded_rectangle((462, 656, 562, 880), 30, fill='#7a3e2a'); q.ellipse((452, 850, 572, 960), fill='#e8c46e')
    k = k.rotate(-45, Image.BICUBIC); im.alpha_composite(k)
    im.resize((256, 256), Image.LANCZOS).save(ico, sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
with tempfile.TemporaryDirectory() as t:
    exe = os.path.join(t, 'FallenLineage.exe'); pay = os.path.join(t, 'payload.zip'); out = os.path.join(root, 'FallenLineage-Setup.exe')
    run = lambda *a: subprocess.run([csc, '/nologo', '/target:winexe', '/optimize+', '/codepage:65001', '/win32icon:' + ico, *a], check=True)
    run('/out:' + exe, os.path.join(here, 'Launcher.cs'))
    with zipfile.ZipFile(pay, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(exe, 'FallenLineage.exe')
        for f in ['index.html', 'style.css']: z.write(os.path.join(root, f), 'game/' + f)
        for f in sorted(os.listdir(os.path.join(root, 'js'))):
            if f.endswith('.js'): z.write(os.path.join(root, 'js', f), 'game/js/' + f)
    run('/out:' + out, '/resource:' + pay + ',payload.zip', '/r:System.IO.Compression.dll', '/r:System.IO.Compression.FileSystem.dll', '/r:Microsoft.CSharp.dll', os.path.join(here, 'Setup.cs'))
    print('built', out, os.path.getsize(out))
