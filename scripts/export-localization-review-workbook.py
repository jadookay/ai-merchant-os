from pathlib import Path
import json
from collections import Counter
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parents[1]
VERSION = "V14.5.0-rc.6"
inventory = json.loads((ROOT / "locales/source-inventory.v14.5.0-rc.6.json").read_text(encoding="utf-8"))
packs = {code: json.loads((ROOT / f"locales/{code}.v14.5.0-rc.6.json").read_text(encoding="utf-8")) for code in ("fr", "rw", "sw")}
documents = json.loads((ROOT / "locales/document-output-translation-draft.v14.5.0-rc.4.json").read_text(encoding="utf-8"))
doc_audit = json.loads((ROOT / "locales/document-output-implementation-audit.v14.5.0-rc.6.json").read_text(encoding="utf-8"))
reconciliation = json.loads((ROOT / "locales/dynamic-surface-reconciliation.v14.5.0-rc.6.json").read_text(encoding="utf-8"))
dynamic = reconciliation["userFacingReconciliation"]
exceptions = reconciliation["exceptionPaths"]
callsite = reconciliation["existingTranslationCallsites"]
editorial_qa = json.loads((ROOT / "locales/editorial-qa-log.v14.5.0-rc.6.json").read_text(encoding="utf-8"))

keys = inventory["keys"]
required = inventory["counts"]["requiredKeys"]
assert len(keys) == required, f"Source inventory declares {required} keys but contains {len(keys)}"
for code, pack in packs.items():
    assert pack["locale"] == code and pack["status"] == "draft" and pack["complete"] is False
    assert pack["version"] == "14.5.0-rc.6" and len(pack["translations"]) == required
    assert set(pack["translations"]) == {item["key"] for item in keys}
    assert all(isinstance(v, str) and v.strip() for v in pack["translations"].values())

wb = Workbook()
overview = wb.active
overview.title = "Overview"
overview.append(["AIBOSX LANGUAGE REVIEW WORKBOOK", VERSION])
overview.append(["Field", "Evidence / value"])
overview_rows = [
    ["Source branch", "feature/rendered-document-validation-ci-2026-12-14"],
    ["Pull request", "PR #106 — preview-only, draft, not merged"],
    ["Required source keys", required],
    ["Canonical baseline keys", inventory["counts"]["canonicalBaselineKeys"]],
    ["Dynamic candidate records", inventory["counts"]["dynamicCandidateRecords"]],
    ["Additional document-output keys", inventory["counts"]["documentOutputUniqueKeysAdded"]],
    ["French pack", f'{len(packs["fr"]["translations"]):,} draft translations; complete=false; native review pending'],
    ["Kinyarwanda pack", f'{len(packs["rw"]["translations"]):,} draft translations; complete=false; native review pending'],
    ["Kiswahili pack", f'{len(packs["sw"]["translations"]):,} draft translations; complete=false; native and voice review pending'],
    ["Production activation", "English only. Draft French, Kinyarwanda and Kiswahili packs are selectable only in the isolated review preview; not enabled in production."],
    ["Document surfaces", f'{doc_audit["documentCoverage"]["activeSurfaces"]} active surfaces; {doc_audit["documentCoverage"]["labelOccurrences"]} label occurrences'],
    ["Editorial cleanup", f'{editorial_qa["summary"]["total"]} conservative wording/casing fixes logged; native review still required'],
    ["Dynamic reconciliation", f'{dynamic["uniqueCovered"]}/{dynamic["candidateCount"]} unique candidates covered; {dynamic["excludedCompositeCandidates"]} composite excluded; {dynamic["unresolvedUserFacingCandidates"]} unresolved'],
    ["Existing translation callsites", f'{callsite["candidateCount"]} checked: {callsite["sourceCallsiteFound"]} exact matches, {callsite["candidateCount"]-callsite["sourceCallsiteFound"]} contextual-only; 0 placeholder mismatches'],
    ["Exception propagation", f'{exceptions["candidateCount"]} statically traced; {exceptions["rawMessageExposureCount"]} raw merchant-facing exposures; runtime failure injection pending'],
    ["Offline packs", "Versioned IndexedDB cache and atomic rollback; 8 browser failure-injection scenarios and offline outbox restart recovery passed; physical-device offline validation pending."],
    ["Document rendering", "Chromium PDF, Word-compatible HTML .doc, Excel, CSV and 58/80 mm receipt-PDF simulations passed; physical-printer and desktop/Android checks remain pending."],
    ["Safety", "No production merge/deploy. No transaction, payment, inventory, journal, accounting formula or sync/idempotency logic changed."],
    ["Workbook contents", f'Complete {required:,}-key English/French/Kinyarwanda/Kiswahili inventory, document-output occurrences, namespace summary, editorial QA log and release gates.'],
]
for row in overview_rows:
    overview.append(row)

sheet = wb.create_sheet(f"All {required:,} Translations")
sheet.append(["Source key", "English source", "Namespace", "Source origins", "French draft (fr)", "Kinyarwanda draft (rw)", "Kiswahili draft (sw)", "FR decision", "RW decision", "SW decision", "Reviewer", "Review date", "Reviewer notes"])
for item in keys:
    key = item["key"]
    sheet.append([key, item.get("source") or key, item["namespace"], "; ".join(item.get("origins", [])),
                  packs["fr"]["translations"][key], packs["rw"]["translations"][key], packs["sw"]["translations"][key],
                  "Pending", "Pending", "Pending", "", "", ""])

namespace = wb.create_sheet("Namespace Summary")
namespace.append(["Namespace", "Required keys"])
counts = Counter(item["namespace"] for item in keys)
for name in sorted(counts):
    namespace.append([name, counts[name]])
namespace.append(["TOTAL", sum(counts.values())])

doc_review = wb.create_sheet("Document Output Review")
doc_review.append(["Active output surface", "English source", "French draft", "Kinyarwanda draft", "Kiswahili draft", "FR decision", "RW decision", "SW decision", "Reviewer notes"])
for surface in documents.get("surfaces", []):
    for entry in surface.get("entries", []):
        doc_review.append([surface["surface"], entry["source"], entry.get("fr", ""), entry.get("rw", ""), entry.get("sw", ""), "Pending", "Pending", "Pending", ""])

qa_sheet = wb.create_sheet("Editorial QA Notes")
qa_sheet.append(["Locale", "English source key", "Previous draft", "Editorial revision", "Reason", "Review status", "Native reviewer", "Native reviewer notes"])
for change in editorial_qa["changes"]:
    qa_sheet.append([change["locale"], change["key"], change["before"], change["after"], change["reason"], "Native review required", "", ""])
qa_sheet.freeze_panes = "F2"
qa_sheet.auto_filter.ref = qa_sheet.dimensions
for i, width in enumerate([14, 48, 48, 52, 70, 24, 24, 55], 1):
    qa_sheet.column_dimensions[get_column_letter(i)].width = width
for r in range(2, qa_sheet.max_row + 1):
    qa_sheet.row_dimensions[r].height = 42
    qa_sheet.cell(r, 6).fill = PatternFill("solid", fgColor="FFF2CC")

gates = wb.create_sheet("Release Gates")
gates.append(["Gate", "Current status", "Evidence / remaining work"])
for row in [
    ["Key parity", "Passed statically", f"All three draft packs contain exactly {required:,} inventory keys."],
    ["Dynamic user-facing strings", "Draft coverage complete", f'{dynamic["newDynamicDrafts"]} new drafts plus {dynamic["preExistingTranslations"]} existing translations; {dynamic["unresolvedUserFacingCandidates"]} unresolved; native semantic review remains.'],
    ["Exception propagation", "Static trace complete", f'{exceptions["candidateCount"]} paths traced; {exceptions["rawMessageExposureCount"]} raw merchant-facing exposures; runtime failure injection remains.'],
    ["Document source localization", "Browser simulations passed", f'{doc_audit["documentCoverage"]["activeSurfaces"]} active surfaces; {doc_audit["documentCoverage"]["labelOccurrences"]} labels; physical printer and device validation remain.'],
    ["Native terminology review", "Not started", "Review every translation and approve/revise each locale."],
    ["Shericeri voice review", "Not approved", "Check spoken phrasing, STT/TTS availability, pronunciation and fallbacks."],
    ["Atomic offline pack failure injection", "Passed in browser simulation", "8 browser failure-injection scenarios and offline outbox restart recovery passed; physical-device offline validation remains."],
    ["Physical devices", "Pending", "Verify Android and desktop browsers, reload persistence, offline use and generated output."],
    ["Enablement", "Blocked", "Do not enable any non-English locale until every release gate passes."]
]:
    gates.append(row)

readme = wb.create_sheet("Reviewer Instructions")
readme.append(["Step", "Instructions"])
for row in [
    ["1. Review the complete inventory", f"Use 'All {required:,} Translations'. Filter by namespace or search the English source."],
    ["2. Review each language independently", "Choose Approved or Needs revision in each locale decision column. Check meaning and screen context, not just literal wording."],
    ["2a. Check editorial QA notes", "Review every item in Editorial QA Notes. These conservative edits are not native-speaker approvals; accept or revise them in context."],
    ["3. Record corrections", "Enter suggested wording and context in Reviewer notes. Preserve placeholders, amounts, dates, identifiers and merchant-entered content."],
    ["4. Review documents separately", "Use 'Document Output Review' for receipts, invoices, payment receipts, supplier bills, statements and inventory reports."],
    ["5. Check context in preview", "Open preview-live/language-review.html on the isolated preview. It loads draft packs side-by-side without enabling them in the merchant app."],
    ["6. Return feedback", "Save the reviewed workbook and share it. The review workbench also exports CSV/JSON feedback."],
    ["7. Preserve release safety", "Do not enable languages or merge/deploy PR #106. Native and voice approvals are release gates."]
]:
    readme.append(row)

navy, gold, pale, light = "17365D", "D6B25E", "FFF2CC", "EAF0F6"
thin = Side(style="thin", color="D9E1F2")
for ws in wb.worksheets:
    ws.sheet_view.showGridLines = False
    ws.freeze_panes = "A3" if ws.title == "Overview" else "A2"
    for cell in ws[1]:
        cell.fill = PatternFill("solid", fgColor=navy)
        cell.font = Font(color="FFFFFF", bold=True, size=11)
        cell.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[1].height = 30
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            cell.border = Border(bottom=thin)

overview.column_dimensions["A"].width = 38
overview.column_dimensions["B"].width = 110
for r in range(2, overview.max_row + 1):
    overview.row_dimensions[r].height = 36
    overview.cell(r, 1).font = Font(bold=True, color=navy)

widths = [46, 46, 20, 34, 46, 50, 46, 18, 20, 18, 22, 18, 55]
for i, width in enumerate(widths, 1):
    sheet.column_dimensions[get_column_letter(i)].width = width
sheet.freeze_panes = "E2"
sheet.auto_filter.ref = sheet.dimensions
for r in range(2, sheet.max_row + 1):
    sheet.row_dimensions[r].height = 42
    for c in range(1, 5):
        sheet.cell(r, c).fill = PatternFill("solid", fgColor=light)
    for c in range(8, 11):
        sheet.cell(r, c).fill = PatternFill("solid", fgColor=pale)
tab = Table(displayName="AllLocaleTranslations", ref=f"A1:M{sheet.max_row}")
tab.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
sheet.add_table(tab)

namespace.column_dimensions["A"].width = 28
namespace.column_dimensions["B"].width = 18
for r in range(2, namespace.max_row + 1):
    if namespace.cell(r, 1).value == "TOTAL":
        for cell in namespace[r]:
            cell.font = Font(bold=True)
            cell.fill = PatternFill("solid", fgColor=gold)

for i, width in enumerate([32, 48, 48, 52, 48, 18, 18, 18, 55], 1):
    doc_review.column_dimensions[get_column_letter(i)].width = width
doc_review.freeze_panes = "F2"
doc_review.auto_filter.ref = doc_review.dimensions
for r in range(2, doc_review.max_row + 1):
    doc_review.row_dimensions[r].height = 42
    for c in range(6, 9):
        doc_review.cell(r, c).fill = PatternFill("solid", fgColor=pale)

for col, width in {"A":32, "B":22, "C":100}.items():
    gates.column_dimensions[col].width = width
for r in range(2, gates.max_row + 1):
    gates.row_dimensions[r].height = 42
readme.column_dimensions["A"].width = 30
readme.column_dimensions["B"].width = 110
for r in range(2, readme.max_row + 1):
    readme.row_dimensions[r].height = 48

out = ROOT / "AIBOSX_Language_Review_Workbook_V14.5.0-rc.6.xlsx"
wb.save(out)
print(f"Created {out}")
print(f"Translation rows: {sheet.max_row - 1}")
print(f"Document output occurrences: {doc_review.max_row - 1}")
print(f"Namespace keys: {sum(counts.values())}")
