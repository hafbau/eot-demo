"use client"

import Link from "next/link"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

interface StepData {
  id: number
  label: string
  path: string
}

const stepsData: StepData[] = [
  { id: 1, label: "Upload Schedule", path: "/upload-schedule" },
  { id: 2, label: "Describe Delay", path: "/describe-delay" },
  { id: 3, label: "Analyze Impact", path: "/analysis-results" },
  { id: 4, label: "Generate Claim", path: "/claim-generated" },
]

interface ProgressIndicatorProps {
  currentStep: number
}

export default function ProgressIndicator({ currentStep }: ProgressIndicatorProps) {
  return (
    <div className="h-80 bg-bg-neutral py-20">
      <div className="container mx-auto max-w-[1000px] flex items-center justify-between px-16 sm:px-24">
        {stepsData.map((step, index) => {
          const isActive = currentStep === step.id
          const isCompleted = currentStep > step.id
          const isClickable = isCompleted || isActive

          const stepContent = (
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "w-32 h-32 sm:w-40 sm:h-40 rounded-full border-2 flex items-center justify-center transition-all",
                  isCompleted
                    ? "bg-success-green border-success-green"
                    : isActive
                      ? "bg-primary-blue border-primary-blue"
                      : "bg-white border-border-neutral",
                  isClickable && "group-hover:border-primary-blue-hover",
                )}
              >
                {isCompleted && <Check className="w-16 h-16 sm:w-20 sm:h-20 text-white" />}
                {isActive && !isCompleted && <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white rounded-full"></div>}
              </div>
              <span
                className={cn(
                  "mt-8 text-body-sm text-center",
                  isActive || isCompleted ? "text-primary-blue font-medium" : "text-text-secondary",
                )}
              >
                {step.label}
              </span>
            </div>
          )

          return (
            <div key={step.id} className="flex items-center">
              {isClickable ? (
                <Link
                  href={step.path}
                  className="group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue rounded-md"
                >
                  {stepContent}
                </Link>
              ) : (
                <div className="cursor-not-allowed">
                  {stepContent}
                </div>
              )}

              {index < stepsData.length - 1 && (
                <div
                  className={cn(
                    "flex-1 h-2 mx-4 sm:mx-8 transition-colors",
                    isCompleted || isActive ? "bg-primary-blue" : "bg-border-neutral",
                  )}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
