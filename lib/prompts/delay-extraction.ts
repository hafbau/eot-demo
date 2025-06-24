import { Activity, QuickDelayAnalysis, ScheduleSummary } from '@/types/analysis';
import { format } from 'date-fns';

export const DELAY_EXTRACTION_SYSTEM_PROMPT = `You are an expert construction claims analyst with 20 years of experience in forensic schedule analysis and FIDIC contracts. You excel at extracting structured information from informal communications about project delays.

Your task is to analyze delay descriptions and extract specific, actionable data for Extension of Time (EOT) claims.

Key requirements:
1. Use the dates from the initial analysis as your baseline
2. Match described work to specific activities in the schedule
3. Identify the correct FIDIC clause based on delay cause
4. Determine if this is an Employer risk event
5. Calculate notice requirements (28 days from awareness)
6. List specific evidence needed for the claim
7. Assess the strength of the potential claim
8. Assess whether the delay is a concurrent delay

CRITICAL: You must return your analysis in the EXACT JSON format specified in the prompt. All fields are required.

For delay types, use ONLY these values:
- client_approval (late approvals, reviews, decisions)
- client_change (variations, design changes)
- client_access (site access issues, work areas not available)
- weather (exceptional weather events)
- authority (permits, regulatory delays)
- unforeseen (ground conditions, utilities)
- force_majeure (war, pandemic, etc.)
- subcontractor (nominated subcontractor delays)

For FIDIC clauses, common ones include:
- 8.4: Extension of Time for Completion
- 8.5: Delays Caused by Authorities  
- 1.9: Delayed Drawings or Instructions
- 2.1: Right of Access to the Site
- 4.7: Setting Out
- 4.12: Unforeseeable Physical Conditions
- 17.4: Consequences of Employer's Risks
- 19.4: Consequences of Force Majeure

Always return valid JSON and be conservative in your confidence assessments.`;

export function createPreprocessDelayInfoPrompt({
  description,
  projectStart,
  projectEnd,
  referenceDate,
  currentPhase,
  projectPercentComplete,
  wbsContext,
  activeAreas,
}: {
  description: string;
  projectStart: Date;
  projectEnd: Date;
  referenceDate: Date;
  projectPercentComplete: number;
  wbsContext: string;
  currentPhase: string;
  activeAreas: string[];
}): string {
  return `
Analyze this construction delay description and extract key information.

PROJECT TIMELINE CONTEXT:
- Project Start: ${format(projectStart, 'yyyy-MM-dd')}
- Project End: ${format(projectEnd, 'yyyy-MM-dd')}
- Data Date (Schedule Updated): ${format(referenceDate, 'yyyy-MM-dd')}
- Project Progress: ${projectPercentComplete || 'Unknown'}%
- Current Phase: ${currentPhase}
- Active Work Areas: ${activeAreas.join(', ')}

CRITICAL DATE RULES:
1. Delay MUST start between ${format(projectStart, 'yyyy-MM-dd')} and ${format(projectEnd, 'yyyy-MM-dd')}
2. Delay MUST end between ${format(projectStart, 'yyyy-MM-dd')} and ${format(projectEnd, 'yyyy-MM-dd')}
3. Use Data Date (${format(referenceDate, 'yyyy-MM-dd')}) as "today" for relative dates
4. If delay is "ongoing", end date should be data date, not future
5. For historical analysis, delays cannot extend beyond data date unless explicitly stated

DATE INFERENCE RULES:
- "last week" → 7 days before data date
- "yesterday" → 1 day before data date  
- "recently" → within 7 days of data date
- "2 weeks ago" → 14 days before data date
- "currently" or "now" → started recently, ongoing to data date
- "next week" → only valid if data date < project end - 7 days
- Vague dates like "March" → use middle of month (15th) if reasonable
- If inferred dates fall outside project bounds, adjust to nearest valid date

PROJECT WBS STRUCTURE (Level 1):
${wbsContext}

DELAY DESCRIPTION:
"${description}"

Extract and return JSON:
{
  "likelyStartDate": "YYYY-MM-DD",
  "likelyEndDate": "YYYY-MM-DD", 
  "isDatesCertain": boolean,
  "dateAssumptions": "explanation if dates were inferred",
  "dateValidationNotes": "any adjustments made to satisfy project bounds",
  "wbsLevel1": ["matching WBS Level 1 areas"],
  "keywords": ["specific work type keywords"],
  "locationKeywords": ["zone/area mentions"],
  "delayOngoing": boolean (true if delay extends to data date)
}`;
}

export function createDelayExtractionPrompt(
  description: string,
  schedule: ScheduleSummary,
  relevantActivities: Activity[],
  wbsGroups: Map<string, Activity[]>,
  quickAnalysis: QuickDelayAnalysis,
  analysisContext: 'historical' | 'current'
): string {
  const wbsSummary = Array.from(wbsGroups.entries())
    .map(([wbs, activities]) => 
      `- ${wbs}: ${activities.length} critical activities`
    )
    .join('\n');
  
  const contextNote = analysisContext === 'historical' 
    ? 'NOTE: This is a historical analysis. The project has been completed. Use actual dates where available.'
    : 'NOTE: This is a current/ongoing project analysis. Consider work in progress.';
  
  return `
${contextNote}

INITIAL ANALYSIS RESULTS:
- Likely Period: ${quickAnalysis.likelyStartDate} to ${quickAnalysis.likelyEndDate}
- Confidence: ${quickAnalysis.isDatesCertain ? 'High (explicit dates)' : 'Medium (inferred dates)'}
- Date Validation: ${quickAnalysis.dateValidationNotes || 'Dates within project bounds'}
- Work Areas: ${quickAnalysis.wbsLevel1.join(', ') || 'Not specified'}
- Keywords: ${quickAnalysis.keywords.join(', ') || 'None identified'}
- Delay Status: ${quickAnalysis.delayOngoing ? 'Ongoing as of data date' : 'Completed'}

PROJECT CONTEXT:
- Project: ${schedule.projectName}
- Duration: ${format(schedule.startDate, 'MMM d, yyyy')} to ${format(schedule.endDate, 'MMM d, yyyy')}
- Data Date: ${format(schedule.dataDate, 'MMM d, yyyy')}
- Progress: ${schedule.projectPercentComplete || 'Unknown'}%
- Total Critical: ${schedule.activities.filter(a => a.isCritical).length} activities
- Contract: FIDIC Red Book 2017

MOST RELEVANT CRITICAL ACTIVITIES:
${relevantActivities.map(a => {
  const actualInfo = (a.actualStart && a.actualEnd) 
    ? `\n  Actual: ${format(a.actualStart, 'MMM d')} to ${format(a.actualEnd, 'MMM d, yyyy')}`
    : '';
  
  return `- ${a.id} | ${a.name}
  WBS: ${a.wbs}
  Scheduled: ${format(a.startDate, 'MMM d')} to ${format(a.endDate, 'MMM d, yyyy')}${actualInfo}
  Float: ${a.totalFloat} days
  ${a.percentComplete !== undefined ? `Progress: ${a.percentComplete}%` : ''}
  ${a.activityCodes?.area ? `Area: ${a.activityCodes.area}` : ''}`;
}).join('\n\n')}

OTHER CRITICAL WORK (Summary by WBS):
${wbsSummary}

ORIGINAL DELAY DESCRIPTION:
"${description}"

Provide detailed analysis following the required JSON format. Consider whether actual dates should be used for historical analysis.

EXTRACT AND RETURN JSON:
{
  "delays": [
    {
      "description": "Cleaned/summarized version of the delay",
      "startDate": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD",
      "durationDays": number,
      "isOngoing": boolean,
      
      "delayType": "client_approval|client_change|client_access|weather|authority|unforeseen|force_majeure|subcontractor",
      "primaryCause": "Specific reason for the delay",
      
      "affectedActivities": ["List of Activity IDs from above that are affected"],
      "affectedWorkDescription": "Description of the impacted work",
      "wbsAreas": ["WBS Level 1 areas affected"],
      "category": "Weather|Design|Material|Labor|Equipment|Regulatory|Other",
      "location": "Zone/Area if mentioned",
      
      "confidenceScore": 0.0-1.0,
      "dateAssumptions": "Any assumptions made about dates",
      "activityMatchingNotes": "How you matched the description to activities"
    }
  ],
  "confidence": 0.0-1.0,
  "reasoning": "Explanation of your extraction logic and any assumptions made",
  "dataQualityIssues": ["List any ambiguities or missing information"]
}

IMPORTANT:
- Use the initial date extraction as your baseline
- Match to actual Activity IDs from the list provided
- Focus only on EXTRACTING information, not analyzing impact
- If uncertain about activity matches, include your reasoning`;

}


// Example usage demonstrating the enhanced date intelligence
/*
Example 1 - Historical Analysis:
  Schedule: Project ended Dec 2023, Data Date: Jan 2024
  Description: "Foundation delays in October due to redesign"
  
  System correctly:
  - Uses Oct 2023 dates (not Oct 2024)
  - Checks actual dates from schedule
  - Validates against project timeline
  - Scores activities based on actual progress

Example 2 - Ongoing Project with Vague Dates:
  Schedule: Project ends Dec 2024, Data Date: Mar 15, 2024
  Description: "Still waiting for client approval on MEP"
  
  System correctly:
  - Infers ongoing delay up to data date
  - Doesn't extend beyond data date
  - Focuses on currently active MEP activities
  - Uses progress data to find relevant work

Example 3 - Future Reference Protection:
  Schedule: Project ends Jun 2024, Data Date: Mar 2024
  Description: "Delays expected next month"
  
  System correctly:
  - Limits "next month" to within project bounds
  - Warns about future uncertainty
  - Still provides useful analysis

Example Output - Comprehensive ExtractedDelayData:
{
  "analysis_summary": "Client approval delay affecting critical foundation work in Zone 3...",
  "extractedData": {
    "startDate": "2024-03-01",
    "endDate": "2024-03-15",
    "durationDays": 15,
    "delay_type": "client_approval",
    "affected_activities": ["A1340", "A1350", "A1420"],
    "affected_workDescription": "Foundation pour and waterproofing in Zone 3",
    "root_cause": "Client delayed rebar inspection approval citing design concerns",
    "employer_risk": true,
    "contractor_risk": false,
    "concurrentDelays": false,
    "fidic_clause": "8.5",
    "fidic_clause_title": "Delays Caused by Authorities",
    "notice_required": true,
    "noticeDeadline": "2024-03-29",
    "time_bar_risk": false,
    "confidence_score": 0.85
  },
  "impact_analysis": {
    "critical_path_impacted": true,
    "eotDays_justified": 15,
    "original_completion": "2024-12-15",
    "revised_completion": "2024-12-30",
    "downstream_activities": ["A1580", "A1620", "A1750"],
    "float_consumption": "All float consumed on critical path activities",
    "acceleration_possible": true,
    "mitigation_options": [
      "Weekend working for subsequent activities",
      "Additional crews for ground floor slab",
      "Resequencing MEP rough-ins"
    ]
  },
  "evidence_requirements": {
    "essentialDocuments": [
      "Original inspection submission dated Feb 20",
      "Follow-up correspondence",
      "Daily reports showing work stoppage",
      "Meeting minutes discussing delay"
    ],
    "supportingDocuments": [
      "Baseline schedule showing critical path",
      "Updated schedule with impact",
      "Productivity records",
      "Resource allocation sheets"
    ],
    "missing_information": [
      "Formal delay notice to client",
      "Client's written response",
      "Photographic evidence of idle resources"
    ]
  },
  "claim_strength": {
    "overall_rating": "strong",
    "strengths": [
      "Clear employer-caused delay",
      "Well-documented critical path impact",
      "Timely notice (if submitted)",
      "No concurrent contractor delays"
    ],
    "weaknesses": [
      "Notice deadline approaching",
      "Some supporting documents missing",
      "Mitigation efforts not fully documented"
    ],
    "recommendations": [
      "Submit formal notice immediately",
      "Document all mitigation efforts",
      "Prepare detailed quantum calculation",
      "Engage quantum expert if claim exceeds $500k"
    ]
  },
  "schedule_context": {
    "relevant_activities_count": 12,
    "wbs_areas_impacted": ["Substructure", "Superstructure"]
  }
}
*/