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
  // Extended fields for TIA
  originalDuration?: number;
  remainingDuration?: number;
  plannedStart?: Date;
  plannedFinish?: Date;
  earlyStart?: Date;
  earlyFinish?: Date;
  lateStart?: Date;
  lateFinish?: Date;
  freeFloat?: number;
  calendarId?: string;
  wbsCode?: string;
  constraints?: Constraint[];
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

// Time Impact Analysis (TIA) Types

export interface Constraint {
  type: 'MUST_START_ON' | 'MUST_FINISH_ON' | 'START_NO_EARLIER_THAN' | 'START_NO_LATER_THAN' | 'FINISH_NO_EARLIER_THAN' | 'FINISH_NO_LATER_THAN';
  date: Date;
}

export enum RelationshipType {
  FINISH_TO_START = 'FS',
  START_TO_START = 'SS',
  FINISH_TO_FINISH = 'FF',
  START_TO_FINISH = 'SF'
}

export interface Relationship {
  id: string;
  predecessorId: string;
  successorId: string;
  type: RelationshipType;
  lag: number; // in days, can be negative
}

export interface Calendar {
  id: string;
  name: string;
  workingDays: number[]; // 0-6, where 0 is Sunday
  holidays: Date[];
  exceptions: CalendarException[];
}

export interface CalendarException {
  date: Date;
  isWorking: boolean;
  workingHours?: number;
}

export interface Schedule {
  id: string;
  projectName: string;
  dataDate: Date;
  activities: Map<string, Activity>;
  relationships: Relationship[];
  calendars: Map<string, Calendar>;
  metadata: ScheduleMetadata;
}

export interface ScheduleMetadata {
  createdDate: Date;
  lastModifiedDate: Date;
  version: string;
  source: 'P6' | 'MSP' | 'OTHER';
  exportDate?: Date;
}

export interface DelayEvent {
  id: string;
  description: string;
  startDate: Date;
  endDate: Date;
  impactedActivityIds: string[];
  responsibilityType: 'CLIENT' | 'CONTRACTOR' | 'NEUTRAL' | 'CONCURRENT';
  sourceDocuments: Document[];
  fragnet?: DelayFragnet;
}

export interface Document {
  id: string;
  name: string;
  type: string;
  url: string;
  uploadedAt: Date;
}

export interface DelayFragnet {
  id: string;
  activities: Activity[];
  relationships: Relationship[];
  insertionPoint: string; // Activity ID where fragnet connects
}

// Impact Analysis Results
export interface ImpactResult {
  id: string;
  analysisDate: Date;
  delayEventId: string;
  preImpactCompletion: Date;
  postImpactCompletion: Date;
  impactDays: number;
  criticalPathChanges: CriticalPathChange[];
  concurrentDelays: ConcurrentDelay[];
  affectedActivities: AffectedActivity[];
  calculationSnapshots: CalculationSnapshot[];
}

export interface CriticalPathChange {
  activityId: string;
  preImpactCritical: boolean;
  postImpactCritical: boolean;
  floatChange: number;
}

export interface ConcurrentDelay {
  delayEventId: string;
  overlapDays: number;
  impactPercentage: number;
}

export interface AffectedActivity {
  activityId: string;
  activityName: string;
  dateShift: number;
  floatConsumption: number;
}

export interface CalculationSnapshot {
  timestamp: Date;
  stage: 'PRE_IMPACT' | 'FRAGNET_INSERTED' | 'POST_IMPACT';
  scheduleState: ScheduleState;
  criticalPath: string[]; // Activity IDs
  completionDate: Date;
  checksum: string; // For integrity verification
}

export interface ScheduleState {
  activities: Record<string, ActivityState>;
  totalFloat: number;
  criticalPathLength: number;
}

export interface ActivityState {
  earlyStart: Date;
  earlyFinish: Date;
  lateStart: Date;
  lateFinish: Date;
  totalFloat: number;
  isCritical: boolean;
}

// Calculation Results
export interface ScheduleCalculationResult {
  activities: Map<string, Activity>;
  projectCompletion: Date;
  calculationTime: number;
}

export interface FloatValues {
  totalFloat: number;
  freeFloat: number;
  interferingFloat: number;
}

// Audit Trail
export interface AuditEntry {
  id: string;
  addCalculation(calc: CalculationAudit): void;
  complete(result: any): void;
  fail(error: any): void;
}

export interface CalculationAudit {
  activityId: string;
  calculation: string;
  inputs: Record<string, any>;
  outputs: Record<string, any>;
  timestamp: Date;
}

export interface AnalysisAudit {
  analysisId: string;
  type: string;
  inputs: Record<string, any>;
  outputs: any;
  duration: number;
  timestamp: Date;
}

export interface IntegrityCheckResult {
  valid: boolean;
  reason?: string;
  recordId?: string;
}