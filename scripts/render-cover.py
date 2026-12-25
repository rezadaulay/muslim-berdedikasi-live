"""Prepare 16:9 videotron artwork from the supplied cover."""
from pathlib import Path
from tempfile import TemporaryDirectory
from subprocess import run
from PIL import Image, ImageDraw, ImageFilter

root = Path(__file__).resolve().parent.parent
source = root / "design-assets/cover-jadwal-kajian.pdf"
out = root / "public/brand"
with TemporaryDirectory() as temp:
    prefix = Path(temp) / "cover"
    run(["pdftoppm", "-scale-to", "2700", "-png", "-singlefile", str(source), str(prefix)], check=True)
    cover = Image.open(str(prefix) + ".png").convert("RGB")
    if cover.size != (2160, 2700):
        raise ValueError("Ukuran sumber harus 2160 x 2700.")
    def crop(box):
        return cover.crop(tuple(round(n * 2) for n in box))
    def soft_paste(canvas, image, position, feather=12):
        mask = Image.new("L", image.size, 255)
        draw = ImageDraw.Draw(mask)
        draw.rectangle((0, 0, image.width-1, image.height-1), outline=0, width=feather)
        mask = mask.filter(ImageFilter.GaussianBlur(feather / 2))
        canvas.paste(image, position, mask)
    # The artwork occupies only the visible upper 70% of a 1920 x 1080 screen.
    visible = crop((0, 415, 1080, 740)).resize((1920, 756), Image.Resampling.LANCZOS)
    logo = crop((55, 20, 520, 140)).resize((570, 147), Image.Resampling.LANCZOS)
    soft_paste(visible, logo, (35, 12), 14)
    star = crop((645, 155, 900, 410)).resize((138, 138), Image.Resampling.LANCZOS)
    alpha = Image.new("L", star.size)
    alpha.putdata([max(0, min(255, (min(r, g, b)-185)*4)) for r, g, b in star.getdata()])
    star.putalpha(alpha)
    visible.paste(star, (780, 62), star)
    # Leave room for the visitor QR beside the illustration.
    art = crop((0, 740, 1080, 1120)).resize((680, 300), Image.Resampling.LANCZOS)
    soft_paste(visible, art, (0, 420), 30)
    visible.save(out / "cover-kajian-landscape.webp", "WEBP", quality=94, method=6)
    footer = Image.new("RGB", (1920, 324), "#20211d")
    sponsors = crop((630, 1120, 1080, 1230)).resize((540, 132), Image.Resampling.LANCZOS)
    supporters = crop((30, 1230, 1080, 1350)).resize((1260, 144), Image.Resampling.LANCZOS)
    footer.paste(sponsors, (45, 96))
    footer.paste(supporters, (625, 90))
    footer.save(out / "cover-kajian-sponsors.webp", "WEBP", quality=94, method=6)
