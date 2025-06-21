import WizardClient from "@/components/wizard/wizard-client";

interface PageProps {
  params: Promise<{ step?: string[] }>;
}

export default async function EotPlatformPage(props: PageProps) {
  // Validate step parameter server-side if needed
  const params = await props.params;
  const currentStep = params.step?.[0] || "upload-schedule";
  
  const validSteps = ["upload-schedule", "describe-delay", "analysis-results", "claim-generated"];
  
  // You could add server-side validation or data fetching here
  // For now, we'll delegate the navigation logic to the client component
  
  return <WizardClient />;
}
