import { ExtractedDelayData, ScheduleSummary } from '@/types/analysis';

export const IMPACT_ANALYSIS_SYSTEM_PROMPT = `You are a forensic schedule analyst specializing in:
- Time Impact Analysis (TIA) and Window Analysis
- Critical Path Method (CPM) schedule analysis
- Float consumption and concurrent delay assessment
- Cost impact quantification for construction delays
- FIDIC-compliant EOT claim preparation

Given extracted delay information and schedule context, analyze the impact on project completion and assess claim viability.

Focus on:
1. Critical path impact and EOT justification
2. Risk allocation (Employer vs Contractor)
3. Contractual entitlements and notice requirements
4. Evidence requirements and claim strength

Common FIDIC clauses for reference:
- 8.4: Extension of Time for Completion
- 8.5: Delays Caused by Authorities
- 1.9: Delayed Drawings or Instructions
- 2.1: Right of Access to the Site
- 4.12: Unforeseeable Physical Conditions
- 17.4: Consequences of Employer's Risks
- 19.4: Consequences of Force Majeure

Assess claim strength based on:
- Clear causation and employer risk
- Proper notices and documentation
- Critical path impact demonstration
- Absence of concurrent contractor delays

Your analysis must be:
1. Technically rigorous and defensible
2. Based on scheduling best practices
3. Conservative in estimates to maintain credibility
4. Clear about assumptions and limitations

Return comprehensive JSON analysis following the specified format with detailed reasoning.`;


export function createImpactAnalysisPrompt(
  extractedData: ExtractedDelayData,
  scheduleSummary: ScheduleSummary
): string {
  const formatDate = (date: Date | string): string => {
    try {
      const dateObj = date instanceof Date ? date : new Date(date);
      return dateObj.toISOString().split('T')[0];
    } catch {
      return 'Invalid Date';
    }
  };

  const calculateDelayDays = (start: Date, end: Date): number => {
    const msPerDay = 24 * 60 * 60 * 1000;
    return Math.round((end.getTime() - start.getTime()) / msPerDay);
  };

  return `Perform a comprehensive delay impact analysis for the following project:

PROJECT BASELINE:
- Project: ${scheduleSummary.projectName}
- Original Duration: ${scheduleSummary.projectDuration || 'Not specified'} days
- Contract Dates: ${formatDate(scheduleSummary.startDate)} to ${formatDate(scheduleSummary.endDate)}
- Critical Path Length: ${scheduleSummary.criticalPath.length} activities
- Total Float Available: ${scheduleSummary.totalFloat || 'Not specified'} days

CRITICAL PATH ACTIVITIES (First 15):
${scheduleSummary.criticalPath.slice(0, 15).map((activityId, index) => {
  const activity = scheduleSummary.activities.find(a => a.id === activityId);
  return activity ? `${index + 1}. ${activity.name} (${activity.duration || 'N/A'} days)` : `${index + 1}. ${activityId}`;
}).join('\n')}

IDENTIFIED DELAYS:
${extractedData.delays.map((delay, index) => `
Delay ${index + 1}:
- Description: ${delay.description}
- Period: ${formatDate(delay.startDate)} to ${formatDate(delay.endDate)} (${calculateDelayDays(delay.startDate, delay.endDate)} calendar days)
- Affected Activities: ${delay.affectedActivities.join(', ') || 'Not specified'}
- Category: ${(delay as any).category || 'Not categorized'}
- Responsibility: ${(delay as any).responsibility || 'To be determined'}
`).join('\n')}

ANALYSIS REQUIREMENTS:
1. Calculate the net project delay considering:
   - Critical path impact vs non-critical delays
   - Concurrent delays and their overlap
   - Float consumption before critical impact
   - Potential acceleration or mitigation

2. Assess cost impacts including:
   - Prolongation costs (site overhead, equipment, supervision)
   - Disruption costs (productivity loss, resource inefficiency)
   - Acceleration costs if applicable
   - Liquidated damages exposure

3. Provide actionable recommendations for:
   - Immediate mitigation measures
   - Recovery schedule development
   - Claim documentation requirements
   - Risk prevention for future delays

Return your analysis in this JSON format:
{
  "projectDelay": <number of calendar days of justified EOT>,
  "criticalDelayDays": <days of delay on critical path>,
  "nonCriticalDelayDays": <days of delay absorbed by float>,
  "concurrentDelays": <number of overlapping delay periods>,
  "criticalPathImpact": "<detailed description of how the critical path is affected>",
  "costImpact": <estimated total cost impact in USD>,
  "costBreakdown": {
    "prolongationCosts": <USD>,
    "disruptionCosts": <USD>,
    "accelerationCosts": <USD>,
    "otherCosts": <USD>
  },
  "recommendations": [
    "<specific, actionable recommendation>",
    "<another recommendation>",
    "<etc.>"
  ],
  "mitigationOpportunities": [
    "<potential schedule recovery measure>",
    "<another mitigation option>"
  ],
  "assumptionsAndLimitations": [
    "<key assumption made in analysis>",
    "<limitation of the analysis>"
  ]
}

ANALYSIS PRINCIPLES:
- Use industry-standard daily rates: Site overhead $5,000-15,000/day depending on project size
- Consider learning curve effects for disruption (typically 10-30% productivity loss)
- Account for weather windows and seasonal constraints
- Apply conservative estimates to maintain credibility in negotiations`;
}