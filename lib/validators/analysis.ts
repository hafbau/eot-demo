import { z } from 'zod';

export const DelayInputSchema = z.object({
  description: z.string().min(10).max(1000),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  affectedActivities: z.array(z.string()).min(1)
});

export const ScheduleSummarySchema = z.object({
  projectName: z.string(),
  dataDate: z.string().or(z.date()).transform(val => new Date(val)),
  startDate: z.string().or(z.date()).transform(val => new Date(val)),
  endDate: z.string().or(z.date()).transform(val => new Date(val)),
  activities: z.array(z.object({
    id: z.string(),
    taskCode: z.string(),
    wbs: z.string(),
    name: z.string(),
    startDate: z.string().or(z.date()).transform(val => new Date(val)),
    endDate: z.string().or(z.date()).transform(val => new Date(val)),
    isCritical: z.boolean(),
    totalFloat: z.number()
  })),
  wbsNodes: z.array(z.object({
    code: z.string(),
    name: z.string(),
    level: z.number(),
    activities: z.array(z.string()),
    parent: z.string().optional()
  })),
  criticalPath: z.array(z.string()),
  totalActivities: z.number().optional(),
  criticalActivities: z.number().optional()
})

export const DelayAnalysisRequestSchema = z.object({
  sessionId: z.string().uuid(),
  description: z.string().min(10).max(5000),
  scheduleSummary: ScheduleSummarySchema
});

export const FileUploadSchema = z.object({
  name: z.string().min(1),
  size: z.number().min(1).max(100 * 1024 * 1024), // 100MB max
  type: z.string().regex(/^.*\.xer$/i, 'File must be a .xer file')
});

export const ImpactAnalysisSchema = z.object({
  projectDelay: z.number().min(0),
  criticalPathImpact: z.string(),
  costImpact: z.number(),
  recommendations: z.array(z.string())
});

export type DelayInputType = z.infer<typeof DelayInputSchema>;
export type DelayAnalysisRequestType = z.infer<typeof DelayAnalysisRequestSchema>;
export type FileUploadType = z.infer<typeof FileUploadSchema>;
export type ScheduleSummaryType = z.infer<typeof ScheduleSummarySchema>;
export type ImpactAnalysisType = z.infer<typeof ImpactAnalysisSchema>;