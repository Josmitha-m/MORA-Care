from datetime import datetime
from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas


class PDFService:
    def generate_report_pdf(self, title: str, sections: list[tuple[str, str]]) -> bytes:
        buffer = BytesIO()
        pdf = canvas.Canvas(buffer, pagesize=A4)
        width, height = A4

        y = height - 25 * mm
        pdf.setFont("Helvetica-Bold", 16)
        pdf.drawString(20 * mm, y, "MORA Care")
        y -= 8 * mm
        pdf.setFont("Helvetica-Bold", 13)
        pdf.drawString(20 * mm, y, title)
        y -= 6 * mm
        pdf.setFont("Helvetica", 9)
        pdf.drawString(20 * mm, y, f"Generated: {datetime.utcnow().isoformat()} UTC")
        y -= 10 * mm

        for heading, body in sections:
            if y < 35 * mm:
                pdf.showPage()
                y = height - 25 * mm
            pdf.setFont("Helvetica-Bold", 11)
            pdf.drawString(20 * mm, y, heading)
            y -= 5 * mm
            pdf.setFont("Helvetica", 10)
            text_obj = pdf.beginText(20 * mm, y)
            for line in body.split("\n"):
                text_obj.textLine(line[:120])
                y -= 4.5 * mm
                if y < 30 * mm:
                    pdf.drawText(text_obj)
                    pdf.showPage()
                    y = height - 25 * mm
                    text_obj = pdf.beginText(20 * mm, y)
            pdf.drawText(text_obj)
            y -= 6 * mm

        pdf.setFont("Helvetica-Oblique", 8)
        pdf.drawString(20 * mm, 15 * mm, "Confidential Health Report")
        pdf.save()
        return buffer.getvalue()
