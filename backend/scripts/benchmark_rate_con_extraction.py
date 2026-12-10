import sys
import time
from decimal import Decimal
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.modules.documents.domain.ai_parser import RateConfirmationParser
from app.modules.documents.presentation.schemas import ParsedRateConfirmation

# Pricing reference ($ / 1M tokens for Flash-Lite tier)
INPUT_USD_PER_M = 0.10
OUTPUT_USD_PER_M = 0.40

BENCHMARK_CASES = [
    {
        "lines": [
            "TQL - Total Quality Logistics Rate Confirmation",
            "Load / Reference #: RC-104821",
            "Broker MC: MC-322572",
            "Pickup: Dallas, TX 75201 on 2026-12-12 08:00",
            "Delivery: Atlanta, GA 30301 on 2026-12-13 17:00",
            "Equipment: Dry Van | Commodity: Packaged Beverages | Weight: 41000 lbs | Miles: 781",
            "Linehaul Rate: $2,150.00 | Fuel Surcharge: $250.00",
        ],
        "expected": {
            "reference_number": "RC-104821",
            "origin_city": "Dallas",
            "origin_state": "TX",
            "destination_city": "Atlanta",
            "destination_state": "GA",
            "rate_amount": Decimal("2150.00"),
        },
    },
    {
        "lines": [
            "C.H. Robinson Worldwide Load Confirmation #CHR-88412",
            "MC Number: MC-140602",
            "Origin: Salinas, CA 93901 - 2026-12-14 06:00",
            "Destination: Chicago, IL 60601 - 2026-12-17 14:00",
            "Equipment Type: Reefer (34F) | Commodity: Fresh Produce | Weight: 38500 lbs | 2120 miles",
            "Agreed Rate: $4,600.00 | Fuel: $400.00",
        ],
        "expected": {
            "reference_number": "CHR-88412",
            "origin_city": "Salinas",
            "origin_state": "CA",
            "destination_city": "Chicago",
            "destination_state": "IL",
            "rate_amount": Decimal("4600.00"),
        },
    },
    {
        "lines": [
            "Coyote Logistics Carrier Rate Confirmation",
            "Order #: COY-559201 | MC-594188",
            "Shipper: Pittsburgh, PA 15201 (2026-12-11 09:30)",
            "Consignee: Detroit, MI 48201 (2026-12-11 18:00)",
            "Trailer: Flatbed | Freight: Steel Coils | 44000 lbs | 286 miles",
            "Total Linehaul: $1,250.00 | Fuel Surcharge: $125.00",
        ],
        "expected": {
            "reference_number": "COY-559201",
            "origin_city": "Pittsburgh",
            "origin_state": "PA",
            "destination_city": "Detroit",
            "destination_state": "MI",
            "rate_amount": Decimal("1250.00"),
        },
    },
    {
        "lines": [
            "Landstar Ranger Rate Agreement #LSR-77319",
            "Broker Authority: MC-166960",
            "Origin: Houston, TX 77002 | Pickup: 2026-12-15 07:00",
            "Destination: Denver, CO 80202 | Delivery: 2026-12-16 19:00",
            "Equipment: Step Deck | Commodity: Industrial Valves | Weight: 36000 lbs | Miles: 1020",
            "Rate: $2,850.00 | FSC: $310.00",
        ],
        "expected": {
            "reference_number": "LSR-77319",
            "origin_city": "Houston",
            "origin_state": "TX",
            "destination_city": "Denver",
            "destination_state": "CO",
            "rate_amount": Decimal("2850.00"),
        },
    },
    {
        "lines": [
            "RXO Capacity Solutions Load Sheet",
            "Reference Number: RXO-301944 | MC-126799",
            "From: Columbus, OH 43215 - 2026-12-12 10:00",
            "To: Charlotte, NC 28202 - 2026-12-13 11:00",
            "Equipment: 53ft Dry Van | Commodity: Retail Apparel | Weight: 29000 lbs | 430 miles",
            "Linehaul: $1,380.00 | Fuel: $140.00",
        ],
        "expected": {
            "reference_number": "RXO-301944",
            "origin_city": "Columbus",
            "origin_state": "OH",
            "destination_city": "Charlotte",
            "destination_state": "NC",
            "rate_amount": Decimal("1380.00"),
        },
    },
    {
        "lines": [
            "J.B. Hunt ICS Carrier Confirmation",
            "Load ID: JBH-918273 | MC-135797",
            "Origin: Bentonville, AR 72712 | 2026-12-14 08:00",
            "Destination: Kansas City, MO 64106 | 2026-12-14 16:30",
            "Equipment: Dry Van | Commodity: Household Goods | Weight: 34000 lbs | 215 miles",
            "Rate Amount: $875.00 | Fuel Surcharge: $75.00",
        ],
        "expected": {
            "reference_number": "JBH-918273",
            "origin_city": "Bentonville",
            "origin_state": "AR",
            "destination_city": "Kansas City",
            "destination_state": "MO",
            "rate_amount": Decimal("875.00"),
        },
    },
    {
        "lines": [
            "Echo Global Logistics Rate Confirmation",
            "Shipment #: ECH-664012 | MC-536932",
            "Pickup Location: Minneapolis, MN 55401 | 2026-12-16 07:30",
            "Drop Location: Indianapolis, IN 46204 | 2026-12-17 15:00",
            "Trailer Type: Reefer | Commodity: Dairy Products | Weight: 40500 lbs | Miles: 590",
            "Linehaul Rate: $1,790.00 | Fuel: $180.00",
        ],
        "expected": {
            "reference_number": "ECH-664012",
            "origin_city": "Minneapolis",
            "origin_state": "MN",
            "destination_city": "Indianapolis",
            "destination_state": "IN",
            "rate_amount": Decimal("1790.00"),
        },
    },
    {
        "lines": [
            "Schneider FreightPower Load Confirmation",
            "Pro / Ref #: SCH-442910 | MC-133655",
            "Origin: Green Bay, WI 54301 - 2026-12-13 06:00",
            "Destination: Nashville, TN 37201 - 2026-12-14 14:00",
            "Equipment: Dry Van | Commodity: Paper Rolls | Weight: 43200 lbs | 675 miles",
            "Freight Rate: $1,920.00 | Fuel Surcharge: $195.00",
        ],
        "expected": {
            "reference_number": "SCH-442910",
            "origin_city": "Green Bay",
            "origin_state": "WI",
            "destination_city": "Nashville",
            "destination_state": "TN",
            "rate_amount": Decimal("1920.00"),
        },
    },
    {
        "lines": [
            "Uber Freight Carrier Rate Confirmation",
            "Load Reference: UFR-700815 | MC-987135",
            "Pickup: Seattle, WA 98101 | 2026-12-18 09:00",
            "Delivery: Salt Lake City, UT 84101 | 2026-12-19 18:00",
            "Equipment: Dry Van | Commodity: Electronics | Weight: 26000 lbs | 830 miles",
            "Base Rate: $2,300.00 | Fuel: $210.00",
        ],
        "expected": {
            "reference_number": "UFR-700815",
            "origin_city": "Seattle",
            "origin_state": "WA",
            "destination_city": "Salt Lake City",
            "destination_state": "UT",
            "rate_amount": Decimal("2300.00"),
        },
    },
    {
        "lines": [
            "Nolan Transportation Group (NTG) Rate Con",
            "NTG Load #: NTG-119405 | MC-552130",
            "Origin: Savannah, GA 31401 | 2026-12-15 11:00",
            "Destination: Orlando, FL 32801 | 2026-12-15 19:30",
            "Equipment: Dry Van | Commodity: Port Container Freight | Weight: 37800 lbs | 280 miles",
            "Rate: $950.00 | Fuel Surcharge: $90.00",
        ],
        "expected": {
            "reference_number": "NTG-119405",
            "origin_city": "Savannah",
            "origin_state": "GA",
            "destination_city": "Orlando",
            "destination_state": "FL",
            "rate_amount": Decimal("950.00"),
        },
    },
]


def _build_pdf(lines: list[str]) -> bytes:
    ops = ["BT", "/F1 11 Tf", "48 745 Td", "15 TL"]
    for idx, line in enumerate(lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        ops.append(f"({escaped}) Tj" if idx == 0 else f"T* ({escaped}) Tj")
    ops.append("ET")
    stream = ("\n".join(ops) + "\n").encode("ascii")

    objs = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        f"<< /Length {len(stream)} >>\nstream\n".encode("ascii") + stream + b"endstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    buf = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = []
    for i, obj in enumerate(objs, start=1):
        offsets.append(len(buf))
        buf.extend(f"{i} 0 obj\n".encode("ascii") + obj + b"\nendobj\n")
    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets:
        buf.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    buf.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(buf)


def main() -> None:
    parser = RateConfirmationParser()
    print(f"Running 10-Rate-Con Gemini Extraction Benchmark (model={parser._model})...\n")
    print(
        f"{'#':<3} {'Ref #':<12} {'Accuracy':<12} {'Latency':<9} {'In Tok':<8} {'Out Tok':<8} {'Est Cost':<10}"
    )
    print("-" * 70)

    clean_docs = 0
    total_latency = 0.0
    total_in_tokens = 0
    total_out_tokens = 0
    total_cost_usd = 0.0

    for idx, case in enumerate(BENCHMARK_CASES, start=1):
        pdf_bytes = _build_pdf(case["lines"])
        t0 = time.perf_counter()
        response = parser._generate_with_retry(file_bytes=pdf_bytes, mime_type="application/pdf")
        elapsed = time.perf_counter() - t0

        parsed = (
            ParsedRateConfirmation.model_validate(response.parsed)
            if response.parsed is not None
            else ParsedRateConfirmation.model_validate_json(response.text or "{}")
        )

        expected = case["expected"]
        matched = 0
        for field, exp_val in expected.items():
            actual = getattr(parsed, field)
            if isinstance(exp_val, str) and isinstance(actual, str):
                if actual.strip().lower() == exp_val.strip().lower():
                    matched += 1
            elif actual == exp_val:
                matched += 1

        field_acc = matched / len(expected)
        if field_acc == 1.0:
            clean_docs += 1

        usage = getattr(response, "usage_metadata", None)
        in_tok = int(getattr(usage, "prompt_token_count", 0) or 0)
        out_tok = int(getattr(usage, "candidates_token_count", 0) or 0)
        cost = (in_tok / 1_000_000) * INPUT_USD_PER_M + (out_tok / 1_000_000) * OUTPUT_USD_PER_M

        total_latency += elapsed
        total_in_tokens += in_tok
        total_out_tokens += out_tok
        total_cost_usd += cost

        print(
            f"{idx:<3} {expected['reference_number']:<12} "
            f"{matched}/{len(expected)} ({field_acc * 100:3.0f}%)  "
            f"{elapsed:6.2f}s   {in_tok:<8} {out_tok:<8} ${cost:.6f}"
        )

    print("-" * 70)
    print(f"Clean Documents (100% core fields): {clean_docs}/10 (Gate A target >= 8/10)")
    print(f"Average Latency / Document:         {total_latency / 10:.2f}s")
    print(
        f"Average Tokens / Document:          {total_in_tokens // 10} in / {total_out_tokens // 10} out"
    )
    print(f"Average Est. Cost / Document:       ${total_cost_usd / 10:.6f}")


if __name__ == "__main__":
    main()
