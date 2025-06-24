export type ActivityStatus = 'TK_Complete' | 'TK_Active' | 'TK_NotStart';

export interface Activity {
  id: string; // Internal UUID/database ID
  taskCode: string; // Parsed task code from XER file
  name: string;
  startDate: Date;
  endDate: Date;
  isCritical: boolean;
  totalFloat: number;
  duration?: number;
  wbs?: string;
  predecessors?: string[];
  successors?: string[];
  actualStart?: Date;
  actualEnd?: Date;
  percentComplete?: number;
  status?: ActivityStatus;
  activityCodes?: {
    area?: string;
    discipline?: string;
    phase?: string;
    responsibility?: string;
  };
  resourceIds?: string[];
}

export interface WBSNode {
  id: string;
  code: string;
  name: string;
  level: number;
  parent?: string;
  activities: string[]; // Activity IDs
}

export interface ScheduleSummary {
  projectName: string;
  startDate: Date;
  endDate: Date;
  dataDate: Date;
  activities: Activity[];
  wbsNodes: WBSNode[];
  criticalPath: string[];
  totalFloat?: number;
  // Additional properties for UI display
  totalActivities?: number;
  criticalActivities?: number;
  projectDuration?: number;
  // Enhanced properties from improved parser
  projectId?: string;
  calendarName?: string;
  projectPercentComplete?: number;
  currentPhase?: string; // Derived from active work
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

export interface QuickDelayAnalysis {
  likelyStartDate: string; // ISO date
  likelyEndDate: string; // ISO date
  isDatesCertain: boolean;
  dateAssumptions?: string;
  dateValidationNotes?: string; // Any adjustments made
  wbsLevel1: string[]; // Extracted WBS areas
  wbsLevel2?: string[]; // More specific if mentioned
  keywords: string[]; // Specific work keywords
  locationKeywords: string[]; // Zone 3, North area, etc.
  delayOngoing: boolean; // True if delay extends to data date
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