"use client"

import { Button } from "@/components/ui/button"
import { CheckCircle2 } from "lucide-react"
import jsPDF from "jspdf"
import { useState, useEffect, useMemo } from "react"
import PdfPreviewer from "@/components/ui/pdf-previewer" // Import the new component

interface ClaimGeneratedScreenProps {
  onAnalyzeAnother: () => void
}

// Mock data (ideally from previous steps/global state)
const mockClaimData = {
  projectName: "Highway Extension Phase 2",
  contractorName: "EOT Construction Ltd.",
  clientName: "City Infrastructure Department",
  eotDays: 15,
  originalCompletion: "March 15, 2025",
  newCompletion: "March 30, 2025",
  delayCause: "Client - Late Approval/Decision for foundation rebar inspection in Zone 3.",
  delayPeriod: "March 1, 2024 - March 15, 2024",
  impactedActivity: "A1340 - Foundation Pour Zone 3 (Critical Path)",
  fidicClause: "8.4 & 8.5",
  evidence: ["Email Correspondence dated Feb 28, 2024", "Site Diary Entry March 1, 2024"],
}

const generateMockReportContent = (data: typeof mockClaimData): string => {
  return `
EXTENSION OF TIME CLAIM
------------------------------------------------------------------------------
Project: ${data.projectName}
Contractor: ${data.contractorName}
Client: ${data.clientName}
Date: ${new Date().toLocaleDateString()}
Claim Reference: EOT-001
Subject: Claim for Extension of Time - ${data.eotDays} Calendar Days
------------------------------------------------------------------------------

1. INTRODUCTION
This document constitutes a formal claim for an Extension of Time (EOT) of ${data.eotDays} calendar days to the Time for Completion for the ${data.projectName} project. This claim arises due to delays caused by ${data.delayCause}.

2. BASIS OF CLAIM
This claim is submitted in accordance with Clause ${data.fidicClause} of the Conditions of Contract. The delay event directly impacted activities on the critical path, necessitating an adjustment to the project completion date.

3. DELAY EVENT DESCRIPTION
The primary cause of delay was: ${data.delayCause}.
This delay occurred between ${data.delayPeriod}.

4. IMPACT ANALYSIS
The delay directly impacted the critical path activity: ${data.impactedActivity}.
As a result, the project's critical path has been extended by ${data.eotDays} days.
Original Completion Date: ${data.originalCompletion}
Requested New Completion Date: ${data.newCompletion}

5. EVIDENCE SUMMARY
The following evidence supports this claim:
${data.evidence.map((e) => `- ${e}`).join("\n")}
(Full evidence appended separately)

6. CONCLUSION
We formally request an Extension of Time of ${data.eotDays} calendar days, adjusting the Time for Completion to ${data.newCompletion}. We trust this claim provides sufficient detail and justification.

Sincerely,
${data.contractorName}
Project Management Team

--- Page Break (Example) ---

APPENDIX A: DETAILED TIMELINE ANALYSIS
[Placeholder for detailed timeline chart or data]

This section would typically include a Gantt chart snippet or a table showing the original vs. actual dates for key activities affected by the delay. For example:
Activity ID | Description                 | Original Start | Original Finish | Actual Start | Actual Finish | Delay (Days)
------------|-----------------------------|----------------|-----------------|--------------|---------------|-------------
A1340       | Foundation Pour Zone 3      | Mar 1, 2024    | Mar 10, 2024    | Mar 1, 2024  | Mar 25, 2024  | 15
A1350       | Rebar Installation Zone 3   | Feb 20, 2024   | Feb 28, 2024    | Feb 20, 2024 | Mar 15, 2024  | 15 (due to approval)
... more activities ...

The analysis demonstrates how the delay to A1350 (Rebar Inspection Approval) directly pushed out A1340 and subsequent critical path activities.

--- Page Break (Example) ---

APPENDIX B: SUPPORTING DOCUMENTATION LIST
1. Email from Client dated Feb 28, 2024, requesting additional design review prior to rebar inspection.
2. Site Diary Entry for March 1, 2024, noting inability to proceed with foundation pour due to pending approval.
3. Photographic evidence of site conditions during the delay period (if applicable).
4. Relevant sections of the project schedule (.xer file excerpt if needed, or critical path report).
5. Correspondence log related to the delay event.

(Actual documents would be attached in a full submission)
  `.trim()
}

export default function ClaimGeneratedScreen({ onAnalyzeAnother }: ClaimGeneratedScreenProps) {
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null)
  const [generatedAt] = useState(new Date()) // Set once on component mount

  const reportContent = useMemo(() => generateMockReportContent(mockClaimData), [])

  // Approximate page count based on lines (very rough estimate)
  const pageCount = useMemo(() => Math.max(1, Math.ceil(reportContent.split("\n").length / 50)), [reportContent])

  useEffect(() => {
    const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4" })
    doc.setFont("Helvetica", "normal")
    doc.setFontSize(10)

    const lines = doc.splitTextToSize(reportContent, 180)
    const pageHeight = doc.internal.pageSize.height - 20
    let y = 15

    lines.forEach((line: string, index: number) => {
      if (y + 7 > pageHeight && index < lines.length - 1) {
        // Check if new page is needed (7mm per line)
        doc.addPage()
        y = 15
      }
      doc.text(line, 15, y)
      y += 7
    })

    const pdfBlob = doc.output("blob")
    const url = URL.createObjectURL(pdfBlob)
    setPdfBlobUrl(url)

    return () => {
      if (url) {
        URL.revokeObjectURL(url)
      }
    }
  }, [reportContent])

  return (
    <>
      {/* Success Banner */}
      <div className="bg-success-banner-bg border border-success-banner-border rounded-lg p-16 mb-24 flex items-center">
        <CheckCircle2 className="w-24 h-24 text-success-banner-text mr-12" />
        <p className="text-body-lg font-medium text-success-banner-text">EOT claim generated successfully</p>
      </div>

      {/* New PDF Previewer */}
      {pdfBlobUrl ? (
        <PdfPreviewer
          pdfBlobUrl={pdfBlobUrl}
          title="Extension of Time Claim"
          pageCount={pageCount}
          generatedAt={generatedAt}
          reportContentForPreview={reportContent}
        />
      ) : (
        <div className="bg-white rounded-lg p-32 shadow-card mb-24 text-center">
          <p>Generating PDF preview...</p>
        </div>
      )}

      {/* Download Section (Simplified as download is now in PdfPreviewer header) */}
      <div className="bg-white border border-border-neutral rounded-lg p-24 md:p-32 shadow-card my-24">
        <h3 className="text-h3 font-semibold text-text-primary">Your EOT Claim is Ready</h3>
        <p className="text-body-reg text-text-secondary mb-16">{pageCount}-page professional claim document</p>
        <ul className="space-y-8 mb-16">
          {[
            "FIDIC-compliant format (mocked)",
            "Full contractual analysis (mocked)",
            "Detailed quantum calculation (mocked)",
            "Evidence summary included (mocked)",
          ].map((feature) => (
            <li key={feature} className="flex items-center text-body-reg text-text-primary">
              <CheckCircle2 className="w-16 h-16 text-success-green mr-8" />
              {feature}
            </li>
          ))}
        </ul>
        <p className="text-sm text-text-secondary">
          You can download the PDF using the "Download PDF" button in the document viewer above.
        </p>
      </div>

      {/* Next Steps Card */}
      <div className="bg-bg-neutral p-20 rounded-lg">
        <h4 className="text-h4 font-semibold text-text-primary mb-12">What&apos;s Next?</h4>
        <div className="flex flex-col sm:flex-row gap-12">
          <Button
            variant="link"
            onClick={onAnalyzeAnother}
            className="text-primary-blue p-0 h-auto justify-start sm:justify-center text-body-reg"
          >
            Analyze Another Delay
          </Button>
          <Button className="bg-primary-blue text-white hover:bg-primary-blue-hover px-16 py-8 text-body-reg rounded-md">
            Schedule Demo for Full Version
          </Button>
        </div>
      </div>
    </>
  )
}
