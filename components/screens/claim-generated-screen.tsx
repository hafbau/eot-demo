"use client"

import { Button } from "@/components/ui/button"
import { CheckCircle2, Download } from "lucide-react"
import jsPDF from "jspdf" // For PDF generation

interface ClaimGeneratedScreenProps {
  onAnalyzeAnother: () => void
  // Potentially pass data from previous steps here for a more dynamic report
  // For now, we'll use mock data within the component.
}

// Mock data that would ideally come from previous steps or a global state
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

const generateMockReportContent = (data: typeof mockClaimData) => {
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
  `.trim()
}

export default function ClaimGeneratedScreen({ onAnalyzeAnother }: ClaimGeneratedScreenProps) {
  const reportContent = generateMockReportContent(mockClaimData)
  const reportPreviewLines = reportContent.split("\n").slice(0, 15).join("\n") // Show first 15 lines for preview

  const handleDownloadPdf = () => {
    const doc = new jsPDF({
      orientation: "p",
      unit: "mm",
      format: "a4",
    })

    doc.setFont("Helvetica", "normal")
    doc.setFontSize(10)

    // Split content into lines and handle page breaks
    const lines = doc.splitTextToSize(reportContent, 180) // 180mm width within A4 margins
    const pageHeight = doc.internal.pageSize.height - 20 // Page height with margin
    let y = 15 // Initial Y position with margin

    lines.forEach((line: string) => {
      if (y + 5 > pageHeight) {
        // Check if new page is needed (5mm per line approx)
        doc.addPage()
        y = 15 // Reset Y for new page
      }
      doc.text(line, 15, y) // 15mm left margin
      y += 7 // Line height
    })

    doc.save("EOT_Claim_Report.pdf")
  }

  return (
    <>
      {/* Success Banner */}
      <div className="bg-success-banner-bg border border-success-banner-border rounded-lg p-16 mb-24 flex items-center">
        <CheckCircle2 className="w-24 h-24 text-success-banner-text mr-12" />
        <p className="text-body-lg font-medium text-success-banner-text">EOT claim generated successfully</p>
      </div>

      {/* Claim Preview Card */}
      <div className="bg-white border border-border-neutral rounded-lg p-24 md:p-32 shadow-card mb-24">
        <div className="h-auto md:h-300 border border-dashed border-border-neutral rounded-md flex flex-col items-center justify-start bg-gray-50 p-16 overflow-hidden relative">
          {/* Blurred overlay effect (optional, can be enhanced with CSS) */}
          {/* <div className="absolute inset-0 backdrop-blur-sm z-10"></div> */}

          <div className="w-full max-w-xl bg-white p-12 shadow-lg relative z-0">
            {" "}
            {/* Ensure content is above blur if used */}
            <div className="h-20 bg-gray-200 mb-8 flex items-center justify-center text-sm text-gray-500">
              [Your Company Letterhead Area]
            </div>
            <h1 className="text-center font-bold text-body-lg text-text-primary mb-2">EXTENSION OF TIME CLAIM</h1>
            <p className="text-center font-semibold text-body-reg text-primary-blue mb-8">
              {mockClaimData.eotDays} Calendar Days
            </p>
            <pre className="whitespace-pre-wrap break-words text-xs text-gray-700 leading-relaxed overflow-y-auto max-h-[180px] md:max-h-[none] p-4 bg-gray-50 rounded">
              {reportPreviewLines}
              {reportContent.split("\n").length > 15 && "\n..."}
            </pre>
          </div>
          <p className="mt-8 text-body-sm text-text-secondary">Mock PDF Preview</p>
        </div>
      </div>

      {/* Download Section */}
      <div className="bg-white border border-border-neutral rounded-lg p-24 md:p-32 shadow-card mb-24">
        <h3 className="text-h3 font-semibold text-text-primary">Your EOT Claim is Ready</h3>
        <p className="text-body-reg text-text-secondary mb-16">
          {/* Dynamically count pages (approximate) */}
          {Math.ceil(reportContent.length / 1500)}-page professional claim document
        </p>
        <ul className="space-y-8 mb-24">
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
        <Button
          onClick={handleDownloadPdf}
          className="w-full h-48 bg-primary-blue text-white hover:bg-primary-blue-hover text-body-lg font-medium rounded-md"
        >
          <Download className="w-20 h-20 mr-8" />
          Download EOT Claim (PDF)
        </Button>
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
