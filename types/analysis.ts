export interface Activity {
  id: string; // Internal UUID/database ID
  taskCode: string; // Parsed task code from XER file
  name: string;
  startDate: Date;
  endDate: Date;
  isCritical: boolean;
  totalFloat: number;
  // Additional properties for compatibility with xer-parser
  duration?: number;
  wbs?: string;
  predecessors?: string[];
  successors?: string[];
}

export interface ScheduleSummary {
  projectName: string;
  startDate: Date;
  endDate: Date;
  activities: Activity[];
  criticalPath: string[];
  // Additional properties for UI display
  totalActivities?: number;
  criticalActivities?: number;
  projectDuration?: number;
}

export interface DelayInput {
  description: string;
  startDate: Date;
  endDate: Date;
  affectedActivities: string[];
}

export interface ExtractedDelayData {
  delays: DelayInput[];
  confidence: number;
  reasoning: string;
}

export interface ImpactAnalysis {
  projectDelay: number;
  criticalPathImpact: string;
  costImpact: number;
  recommendations: string[];
}

export interface ClaimDocument {
  id: string;
  analysisId: string;
  url: string;
  generatedAt: Date;
}

// Session-related types for API compatibility
export interface AnalysisSession {
  id: string;
  scheduleFileUrl: string;
  scheduleFileName: string;
  scheduleFileSize: number;
  scheduleSummary?: ScheduleSummary;
  currentStep?: string;
  createdAt?: Date;
}

export interface DelayAnalysisRequest {
  sessionId: string;
  description: string;
}

// Use const maps instead of enums as per CLAUDE.md
export const DELAY_TYPES = {
  CLIENT_APPROVAL: 'client_approval',
  CLIENT_CHANGE: 'client_change',
  CLIENT_ACCESS: 'client_access',
  WEATHER: 'weather',
  PERMIT: 'permit',
  UNFORESEEN: 'unforeseen',
  FORCE_MAJEURE: 'force_majeure',
} as const;

export type DelayType = typeof DELAY_TYPES[keyof typeof DELAY_TYPES];

// Extended types for internal processing
export interface ExtractedDelay {
  startDate: Date;
  endDate: Date;
  duration: number;
  delayType: DelayType;
  affectedActivities: string[];
  cause: string;
  contractClause: string;
  confidence: number;
}