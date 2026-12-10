"""Create local side-by-side sheets using the V4 references and browser captures."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

QA = Path(__file__).resolve().parent
REFERENCES = QA.parent / "references" / "v4"
PAIRS = (
    ("A1.png", "A1.png"),
    ("A1 - Onboarding 1.png", "A1-Onboarding-1.png"),
    ("A2.png", "A2.png"),
    ("A3.png", "A3.png"),
    ("A5.png", "A5.png"),
    ("A6.png", "A6.png"),
    ("A12 - Checkbox 2/2.png", "A12-Checkbox-2-of-2.png"),
    ("A13.png", "A13.png"),
    ("A14.png", "A14.png"),
    ("A13 - Automatic Compare Results.png", "A13-Automatic-Compare-Results.png"),
    ("A13 - Automatic Compare Difference.png", "A13-Automatic-Compare-Difference.png"),
    ("A18-1.png", "A18-1.png"),
)
out = QA / "comparisons"
out.mkdir(exist_ok=True)
for index in range(0, len(PAIRS), 3):
    sheet = Image.new("RGB", (1440, 574), "#e1e8f2")
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=12)
    for column, (reference, browser) in enumerate(PAIRS[index:index + 3]):
        x = 480 * column
        draw.text((x + 6, 8), reference.removesuffix(".png")[:37], fill="#253149", font=font)
        draw.text((x + 246, 8), "Browser", fill="#253149", font=font)
        for offset, filename in ((0, REFERENCES / reference), (240, QA / "screenshots" / browser)):
            with Image.open(filename) as image:
                image.thumbnail((234, 535), Image.Resampling.LANCZOS)
                sheet.paste(image.convert("RGB"), (x + 4 + offset, 30))
    sheet.save(out / ("comparison-" + str(index // 3 + 1) + ".png"))
