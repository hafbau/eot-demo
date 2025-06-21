"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ProgressIndicator from "@/components/layout/progress-indicator";
import FileUploadScreen from "@/components/shared/file-upload-screen";
import DelayInputScreen from "@/components/analysis/delay-input-screen";
import ResultsScreen from "@/components/analysis/results-screen";
import ClaimDocumentScreen from "@/components/analysis/claim-document-screen";

const stepOrder = ["upload-schedule", "describe-delay", "analysis-results", "claim-generated"];

export default function WizardClient() {
  const params = useParams();
  const router = useRouter();
  const [currentStepId, setCurrentStepId] = useState(1);

  useEffect(() => {
    const currentPath = params.step?.[0] || "upload-schedule";
    const stepIndex = stepOrder.indexOf(currentPath);
    if (stepIndex !== -1) {
      setCurrentStepId(stepIndex + 1);
    } else {
      // Redirect to the first step if the path is invalid
      router.replace("/upload-schedule");
    }
  }, [params.step, router]);

  const navigateToStep = (stepPath: string) => {
    router.push(`/${stepPath}`);
  };

  const renderScreen = () => {
    const currentPath = params.step?.[0] || "upload-schedule";
    switch (currentPath) {
      case "upload-schedule":
        return <FileUploadScreen onContinue={() => navigateToStep("describe-delay")} />;
      case "describe-delay":
        return (
          <DelayInputScreen
            onBack={() => navigateToStep("upload-schedule")}
            onContinue={() => navigateToStep("analysis-results")}
          />
        );
      case "analysis-results":
        return (
          <ResultsScreen
            onBack={() => navigateToStep("describe-delay")}
            onContinue={() => navigateToStep("claim-generated")}
          />
        );
      case "claim-generated":
        return <ClaimDocumentScreen onAnalyzeAnother={() => navigateToStep("upload-schedule")} />;
      default:
        return <FileUploadScreen onContinue={() => navigateToStep("describe-delay")} />;
    }
  };

  return (
    <div className="pt-64">
      <ProgressIndicator currentStep={currentStepId} />
      <div className="container mx-auto max-w-[1200px] py-32 px-16 md:px-24 lg:px-32">
        {renderScreen()}
      </div>
    </div>
  );
}