"""Rebuild locally cropped V4 logos and the synthetic statement PDF."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REFERENCES = ROOT / "references" / "v4"
LOGOS = ROOT / "public" / "logos"
LOGOS.mkdir(parents=True, exist_ok=True)
for name, source, bounds in [
    ("netflix", "A2.png", (31, 223, 114, 251)),
    ("spotify", "A2.png", (174, 216, 216, 259)),
    ("icloud", "A2.png", (174, 318, 216, 349)),
    ("papara", "A9.png", (34, 218, 82, 247)),
    ("app-store", "A2.png", None),
    ("google-play", "A19.png", (39, 295, 76, 333)),
]:
    if name == "app-store":
        source, bounds = "A19.png", (38, 213, 76, 252)
    with Image.open(REFERENCES / source) as screen:
        screen.crop(bounds).save(LOGOS / (name + ".png"))

def pdf_text(x, y, label, size=18, bold=False):
    escaped = label.replace(chr(92), chr(92) * 2).replace("(", chr(92) + "(").replace(")", chr(92) + ")")
    font = "F2" if bold else "F1"
    return f"BT /{font} {size} Tf 1 0 0 1 {x} {y} Tm ({escaped}) Tj ET"


# G4 sample on a single page, with selectable text and a two-column table.
lines = [
    pdf_text(50, 278, "Card A - November Statement", size=20, bold=True),
    "0.8 w 50 105 742 152 re S 566 105 m 566 257 l S",
    *(f"50 {y} m 792 {y} l S" for y in (219, 181, 143)),
    pdf_text(56, 232, "Payment", bold=True),
    pdf_text(572, 232, "Amount (TL)", bold=True),
]
for y, payment, amount in [(194, "EXXEN", "160"), (156, "DISNEY+", "249"), (118, "GOOGLE*", "79")]:
    lines.extend((pdf_text(56, y, payment), pdf_text(572, y, amount)))
stream = chr(10).join(lines).encode("ascii")
objects = [
    b"<< /Type /Catalog /Pages 2 0 R >>",
    b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 855 413] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
]
pdf = bytearray(b"%PDF-1.4\n")
offsets = [0]
for index, obj in enumerate(objects, start=1):
    offsets.append(len(pdf))
    pdf.extend(b"%d 0 obj\n" % index + obj + b"\nendobj\n")
xref = len(pdf)
pdf.extend(b"xref\n0 %d\n0000000000 65535 f \n" % len(offsets))
for offset in offsets[1:]:
    pdf.extend(b"%010d 00000 n \n" % offset)
pdf.extend(b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(offsets), xref))
(ROOT / "public" / "card_a_november.pdf").write_bytes(pdf)
(ROOT / "card_a_november.pdf").write_bytes(pdf)
