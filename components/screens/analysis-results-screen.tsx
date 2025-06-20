"use client"

import type React from "react"

import { Button } from "@/components/ui/button"
import { AlertTriangle, Download } from "lucide-react"

interface AnalysisResultsScreenProps {
  onBack: () => void
  onContinue: () => void
}

interface KeyFindingCardProps {
  value: string
  label: string
  badge?: string
  valueColor?: string
  badgeBg?: string
  badgeColor?: string
}

const KeyFindingCard: React.FC<KeyFindingCardProps> = ({
  value,
  label,
  badge,
  valueColor = "text-text-primary",
  badgeBg,
  badgeColor,
}) => (
  <div className="bg-white border border-border-neutral rounded-lg p-20">
    {badge ? (
      <span className={`inline-block px-12 py-4 rounded-full text-body-sm font-semibold ${badgeBg} ${badgeColor}`}>
        {badge}
      </span>
    ) : (
      <p className={`text-h1 font-bold ${valueColor}`}>{value}</p>
    )}
    <p className="text-body-reg text-text-secondary mt-4">{label}</p>
  </div>
)

export default function AnalysisResultsScreen({ onBack, onContinue }: AnalysisResultsScreenProps) {
  return (
    <>
      {/* Impact Summary Card */}
      <div className="bg-gradient-to-r from-alert-yellow-start to-alert-yellow-end border border-alert-yellow-border rounded-lg p-24 mb-24">
        <div className="flex items-center">
          <AlertTriangle className="w-24 h-24 text-alert-yellow-icon mr-12" />
          <h2 className="text-h3 font-semibold text-alert-yellow-text">Critical Path Impact Detected</h2>
        </div>
      </div>

      {/* Key Findings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16 mb-24">
        <KeyFindingCard value="15" label="Days of Extension" valueColor="text-primary-blue" />
        <KeyFindingCard value="Mar 30, 2025" label="New Completion Date" valueColor="text-text-primary" />
        <KeyFindingCard value="$750,000" label="Potential LD Exposure" valueColor="text-alert-red" />
        <KeyFindingCard value="" label="" badge="HIGH CONFIDENCE" badgeBg="bg-success-green" badgeColor="text-white" />
      </div>

      {/* Detailed Analysis Section */}
      <div className="bg-white rounded-lg p-32 shadow-card">
        <h3 className="text-h3 font-semibold text-text-primary mb-16">Critical Path Analysis</h3>
        <div className="space-y-16">
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Impacted Activities</h4>
            <ul className="list-disc list-inside text-body-reg text-text-secondary space-y-4 pl-8">
              <li>A1340 - Foundation Pour Zone 3</li>
              <li>A1380 - Underground Services Sector B</li>
              <li>C2050 - Structural Steel Phase 1</li>
            </ul>
          </div>
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Downstream Effects</h4>
            <div className="text-body-reg text-text-secondary p-16 border border-dashed border-border-neutral rounded-md h-100 flex items-center justify-center">
              [Simple Timeline Visualization Placeholder]
            </div>
          </div>
          <div>
            <h4 className="text-h4 font-medium text-text-primary mb-8">Contractual Basis</h4>
            <div className="bg-bg-neutral p-16 border-l-4 border-primary-blue rounded-r-md">
              <p className="text-body-reg text-text-secondary italic">
                &quot;The Contractor shall be entitled subject to Sub-Clause 20.1 [Contractor’s Claims] to an extension
                of the Time for Completion if and to the extent that completion for the purposes of Sub-Clause 10.1
                [Taking Over of the Works and Sections] is or will be delayed by any of the following causes...&quot; -
                FIDIC Red Book, Clause 8.4
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-32 flex flex-col sm:flex-row justify-end gap-12">
        <Button
          variant="outline"
          onClick={() => console.log("Download Analysis PDF clicked")}
          className="bg-white border-border-neutral text-text-secondary hover:bg-gray-50 px-24 py-12 text-body-reg font-medium rounded-md hover:translate-y-[-1px] transition-all duration-200 ease-out hover:shadow-button-hover"
        >
          <Download className="w-16 h-16 mr-8" />
          Download Analysis (PDF)
        </Button>
        <Button
          onClick={onContinue}
          className="bg-success-green text-white hover:bg-success-green-darker px-24 py-12 text-body-reg font-medium rounded-md active:scale-95 transform transition-transform hover:translate-y-[-1px] hover:shadow-button-hover"
        >
          Generate EOT Claim →
        </Button>
      </div>
    </>
  )
}
