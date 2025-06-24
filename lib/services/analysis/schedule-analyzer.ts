import { WBSNode, ScheduleSummary, Activity, ExtractedDelayData, QuickDelayAnalysis } from '@/types/analysis';
import { format, parseISO, subDays, addDays, differenceInDays } from 'date-fns';
import { AIService } from '../ai-service';


export class ScheduleAnalyzer {
  private wbsIndex: Map<string, WBSNode>;
  private activityIndex: Map<string, Activity>;
  private wbsLevel1Options: string[];

  constructor(private schedule: ScheduleSummary, private aiService: AIService) {
    this.wbsIndex = new Map();
    this.activityIndex = new Map();
    // Extract Level 1 WBS options
    this.wbsLevel1Options = this.schedule.wbsNodes
      .filter(node => node.level === 1)
      .map(node => node.name);
    this.buildIndexes();
  }

  private buildIndexes() {
    // Build WBS index
    this.schedule.wbsNodes.forEach(node => {
      this.wbsIndex.set(node.code, node);
    });

    // Build activity index
    this.schedule.activities.forEach(activity => {
      this.activityIndex.set(activity.id, activity);
    });

  }

  /**
   * Quick analysis to understand the delay before full processing
   */
  async analyzeDelayType(description: string): Promise<QuickDelayAnalysis> {
    const wbsContext = this.wbsLevel1Options.join(', ');

    // Determine project context for better date inference
    const projectContext = this.getProjectContext();

    try {
      const response = await this.aiService.preprocessDelayInfo(
        description,
        wbsContext,
        this.schedule,
        projectContext
      );
      // Validate and adjust dates if needed
      const validatedResult = this.validateExtractedDates(response);
      
      return validatedResult;
    } catch (error) {
      // Fallback with project-aware defaults
      return this.createFallbackAnalysis(description);
    }
  }

  /**
   * Get current project context for better inference
   */
  private getProjectContext(): { currentPhase: string; activeAreas: string[] } {
    const dataDate = this.schedule.dataDate;
    
    // Find activities that are in progress (started but not finished)
    const activeActivities = this.schedule.activities.filter(activity => {
      if (activity.actualStart && !activity.actualEnd) return true;
      if (activity.percentComplete && activity.percentComplete > 0 && activity.percentComplete < 100) return true;
      // If no actual dates, check if scheduled to be active around data date
      return activity.startDate <= dataDate && activity.endDate >= dataDate;
    });

    // Determine current phase from active work
    const activeWBSGroups = new Map<string, number>();
    activeActivities.forEach(activity => {
      const wbsLevel1 = this.getWBSLevel1(activity.wbs || '');
      activeWBSGroups.set(wbsLevel1, (activeWBSGroups.get(wbsLevel1) || 0) + 1);
    });

    // Find most active WBS area
    let currentPhase = 'Unknown';
    let maxActivities = 0;
    activeWBSGroups.forEach((count, wbs) => {
      if (count > maxActivities) {
        maxActivities = count;
        currentPhase = wbs;
      }
    });

    const activeAreas = Array.from(activeWBSGroups.keys());

    return { currentPhase, activeAreas };
  }

  /**
   * Validate extracted dates against project constraints
   */
  private validateExtractedDates(result: any): QuickDelayAnalysis {
    const projectStart = this.schedule.startDate;
    const projectEnd = this.schedule.endDate;
    const dataDate = this.schedule.dataDate;
    
    let startDate = parseISO(result.likelyStartDate);
    let endDate = parseISO(result.likelyEndDate);
    let validationNotes = result.dateValidationNotes || '';

    // Validate start date
    if (startDate < projectStart) {
      startDate = projectStart;
      validationNotes += ` Adjusted start to project start (${format(projectStart, 'yyyy-MM-dd')}).`;
      result.isDatesCertain = false;
    }
    if (startDate > projectEnd) {
      startDate = subDays(dataDate, 7); // Default to week before data date
      validationNotes += ` Start date was after project end, defaulted to week before data date.`;
      result.isDatesCertain = false;
    }

    // Validate end date
    if (endDate < projectStart) {
      endDate = addDays(startDate, 7); // Default to 1 week duration
      validationNotes += ` End date was before project start, assumed 1 week duration.`;
      result.isDatesCertain = false;
    }
    if (endDate > projectEnd) {
      endDate = projectEnd;
      validationNotes += ` Adjusted end to project end (${format(projectEnd, 'yyyy-MM-dd')}).`;
      result.isDatesCertain = false;
    }

    // Special handling for ongoing delays
    if (result.delayOngoing && endDate < dataDate) {
      endDate = dataDate;
      validationNotes += ` Ongoing delay extended to data date.`;
    }

    // Ensure end is after start
    if (endDate < startDate) {
      endDate = addDays(startDate, 7);
      validationNotes += ` Adjusted end date to be after start date.`;
      result.isDatesCertain = false;
    }

    return {
      ...result,
      likelyStartDate: format(startDate, 'yyyy-MM-dd'),
      likelyEndDate: format(endDate, 'yyyy-MM-dd'),
      dateValidationNotes: validationNotes.trim()
    };
  }

  /**
   * Create fallback analysis when LLM fails
   */
  private createFallbackAnalysis(description: string): QuickDelayAnalysis {
    const dataDate = this.schedule.dataDate;
    const projectStart = this.schedule.startDate;
    const projectEnd = this.schedule.endDate;
    
    // Smart fallback based on project timeline
    let fallbackStart: Date;
    let fallbackEnd: Date;
    
    if (dataDate > projectEnd) {
      // Historical analysis - assume delay was near project end
      fallbackStart = subDays(projectEnd, 14);
      fallbackEnd = subDays(projectEnd, 7);
    } else {
      // Ongoing project - assume recent delay
      fallbackStart = subDays(dataDate, 7);
      fallbackEnd = dataDate;
    }

    // Ensure within bounds
    if (fallbackStart < projectStart) fallbackStart = projectStart;
    if (fallbackEnd > projectEnd) fallbackEnd = projectEnd;

    return {
      likelyStartDate: format(fallbackStart, 'yyyy-MM-dd'),
      likelyEndDate: format(fallbackEnd, 'yyyy-MM-dd'),
      isDatesCertain: false,
      dateAssumptions: "Analysis failed, assumed recent delay relative to data date",
      dateValidationNotes: `Fallback dates based on data date ${format(dataDate, 'yyyy-MM-dd')}`,
      wbsLevel1: [],
      keywords: this.extractKeywords(description),
      locationKeywords: this.extractLocationKeywords(description),
      delayOngoing: fallbackEnd.getTime() === dataDate.getTime()
    };
  }

  /**
   * Select relevant activities based on quick analysis
   */
  async selectRelevantActivities(
    allCriticalActivities: Activity[],
    delayDescription: string,
    quickAnalysis: QuickDelayAnalysis
  ): Promise<Activity[]> {
    const startDate = parseISO(quickAnalysis.likelyStartDate);
    const endDate = parseISO(quickAnalysis.likelyEndDate);
    const dataDate = this.schedule.dataDate;

    // Score each activity
    const scoredActivities = allCriticalActivities.map(activity => {
      let score = 0;
      const reasons: string[] = [];

      // 1. Date overlap scoring (highest weight)
      const overlapScore = this.calculateDateOverlapScore(
        activity.startDate,
        activity.endDate,
        startDate,
        endDate
      );
      score += overlapScore * 100;
      if (overlapScore > 0) reasons.push(`Date overlap: ${overlapScore.toFixed(2)}`);

      // 2. WBS matching (second highest weight)
      const activityWBSLevel1 = this.getWBSLevel1(activity.wbs || '');
      if (quickAnalysis.wbsLevel1.includes(activityWBSLevel1)) {
        score += 80;
        reasons.push(`WBS match: ${activityWBSLevel1}`);
      }

      // 3. Active work bonus (if delay is ongoing)
      if (quickAnalysis.delayOngoing && activity.percentComplete) {
        if (activity.percentComplete > 0 && activity.percentComplete < 100) {
          score += 40;
          reasons.push('Currently active');
        }
      }

      // 4. Data date relevance (activities around data date are more relevant)
      if (activity.startDate <= dataDate && activity.endDate >= dataDate) {
        score += 30;
        reasons.push('Active at data date');
      }

      // 5. Keyword matching in activity name
      quickAnalysis.keywords.forEach(keyword => {
        if (activity.name.toLowerCase().includes(keyword.toLowerCase())) {
          score += 50;
          reasons.push(`Keyword: ${keyword}`);
        }
      });

      // 6. Location matching
      quickAnalysis.locationKeywords.forEach(location => {
        if (activity.name.toLowerCase().includes(location.toLowerCase()) ||
            activity.activityCodes?.area?.toLowerCase().includes(location.toLowerCase())) {
          score += 60;
          reasons.push(`Location: ${location}`);
        }
      });

      // 7. Near-critical bonus (activities with low float are risky)
      if (activity.totalFloat > 0 && activity.totalFloat <= 5) {
        score += 20;
        reasons.push('Near-critical');
      }

      // 8. Activity code matching
      if (activity.activityCodes) {
        quickAnalysis.keywords.forEach(keyword => {
          const lowerKeyword = keyword.toLowerCase();
          if (activity.activityCodes!.discipline?.toLowerCase().includes(lowerKeyword) ||
              activity.activityCodes!.phase?.toLowerCase().includes(lowerKeyword)) {
            score += 30;
            reasons.push(`Code match: ${keyword}`);
          }
        });
      }

      // 9. Historical relevance (for past delays, actual dates matter)
      if (dataDate >= this.schedule.endDate && activity.actualStart && activity.actualEnd) {
        const actualOverlap = this.calculateDateOverlapScore(
          activity.actualStart,
          activity.actualEnd,
          startDate,
          endDate
        );
        if (actualOverlap > 0) {
          score += actualOverlap * 50;
          reasons.push(`Actual date overlap: ${actualOverlap.toFixed(2)}`);
        }
      }

      return {
        activity,
        score,
        reasons
      };
    });

    // Sort by score and select top activities
    const sortedActivities = scoredActivities
      .filter(item => item.score > 0) // Only include activities with some relevance
      .sort((a, b) => b.score - a.score);

    // Take top 20, but ensure we have good coverage
    const selected: Activity[] = [];
    const selectedWBS = new Set<string>();
    
    for (const item of sortedActivities) {
      const wbsLevel1 = this.getWBSLevel1(item.activity.wbs || '');
      
      // Always include top 10
      if (selected.length < 10) {
        selected.push(item.activity);
        selectedWBS.add(wbsLevel1);
      }
      // For 11-20, prefer diverse WBS representation
      else if (selected.length < 20) {
        if (!selectedWBS.has(wbsLevel1) || item.score > 150) {
          selected.push(item.activity);
          selectedWBS.add(wbsLevel1);
        }
      } else {
        break;
      }
    }

    // If we have less than 10 activities, add some context activities
    if (selected.length < 10) {
      const contextActivities = await this.addContextActivities(
        allCriticalActivities,
        selected,
        startDate,
        endDate
      );
      selected.push(...contextActivities.slice(0, 10 - selected.length));
    }

    return selected;
  }

  /**
   * Calculate how much two date ranges overlap
   */
  private calculateDateOverlapScore(
    activityStart: Date,
    activityEnd: Date,
    delayStart: Date,
    delayEnd: Date
  ): number {
    // Check if ranges overlap at all
    if (activityEnd < delayStart || activityStart > delayEnd) {
      // No overlap, but check proximity
      const daysBefore = differenceInDays(delayStart, activityEnd);
      const daysAfter = differenceInDays(activityStart, delayEnd);
      
      if (daysBefore > 0 && daysBefore <= 7) {
        return 0.5 / daysBefore; // Close predecessor
      }
      if (daysAfter > 0 && daysAfter <= 7) {
        return 0.3 / daysAfter; // Close successor
      }
      return 0;
    }

    // Calculate overlap
    const overlapStart = new Date(Math.max(activityStart.getTime(), delayStart.getTime()));
    const overlapEnd = new Date(Math.min(activityEnd.getTime(), delayEnd.getTime()));
    const overlapDays = differenceInDays(overlapEnd, overlapStart) + 1;
    
    const activityDuration = differenceInDays(activityEnd, activityStart) + 1;
    const delayDuration = differenceInDays(delayEnd, delayStart) + 1;
    
    // Score based on percentage of overlap
    const activityOverlapPct = overlapDays / activityDuration;
    const delayOverlapPct = overlapDays / delayDuration;
    
    return (activityOverlapPct + delayOverlapPct) / 2;
  }

  /**
   * Get WBS Level 1 from a WBS code
   */
  private getWBSLevel1(wbsCode: string): string {
    const parts = wbsCode.split('.');
    const level1Code = parts[0];
    const wbsNode = this.wbsIndex.get(level1Code);
    return wbsNode?.name || level1Code;
  }

  /**
   * Get WBS Level 2 from a WBS code
   */
  private getWBSLevel2(wbsCode: string): string | undefined {
    const parts = wbsCode.split('.');
    if (parts.length < 2) return undefined;
    
    const level2Code = `${parts[0]}.${parts[1]}`;
    const wbsNode = this.wbsIndex.get(level2Code);
    return wbsNode?.name || level2Code;
  }

  /**
   * Add context activities if we don't have enough relevant ones
   */
  private async addContextActivities(
    allActivities: Activity[],
    alreadySelected: Activity[],
    delayStart: Date,
    delayEnd: Date
  ): Promise<Activity[]> {
    const selectedIds = new Set(alreadySelected.map(a => a.id));
    
    // Find activities that:
    // 1. Start within 30 days of delay period
    // 2. Are milestones
    // 3. Have many successors (important activities)
    
    return allActivities
      .filter(a => !selectedIds.has(a.id))
      .filter(a => {
        const daysDiff = Math.min(
          Math.abs(differenceInDays(a.startDate, delayStart)),
          Math.abs(differenceInDays(a.startDate, delayEnd))
        );
        return daysDiff <= 30;
      })
      .sort((a, b) => {
        // Prioritize milestones
        const aMilestone = a.name.toLowerCase().includes('milestone') ? 1 : 0;
        const bMilestone = b.name.toLowerCase().includes('milestone') ? 1 : 0;
        if (aMilestone !== bMilestone) return bMilestone - aMilestone;
        
        // Then by successor count
        return (b.successors?.length || 0) - (a.successors?.length || 0);
      });
  }

  /**
   * Group activities by WBS for summary
   */
  groupActivitiesByWBS(activities: Activity[]): Map<string, Activity[]> {
    const groups = new Map<string, Activity[]>();
    
    activities.forEach(activity => {
      const wbsLevel1 = this.getWBSLevel1(activity.wbs || '');
      if (!groups.has(wbsLevel1)) {
        groups.set(wbsLevel1, []);
      }
      groups.get(wbsLevel1)!.push(activity);
    });
    
    return groups;
  }

  /**
   * Extract keywords using simple NLP
   */
  private extractKeywords(text: string): string[] {
    const commonWords = new Set([
      'the', 'and', 'for', 'will', 'has', 'been', 'are', 'was',
      'have', 'had', 'were', 'being', 'having', 'does', 'did',
      'can', 'could', 'should', 'would', 'may', 'might', 'must',
      'shall', 'to', 'of', 'in', 'on', 'at', 'by', 'from', 'with'
    ]);
    
    const constructionKeywords = [
      // Structural
      'foundation', 'footing', 'pile', 'cap', 'grade', 'beam',
      'slab', 'concrete', 'pour', 'rebar', 'formwork', 'steel',
      'column', 'wall', 'shear', 'core', 'deck', 'roof',
      
      // MEP
      'mechanical', 'electrical', 'plumbing', 'mep', 'hvac',
      'duct', 'pipe', 'conduit', 'cable', 'panel', 'equipment',
      
      // Finishes
      'finish', 'paint', 'tile', 'ceiling', 'floor', 'facade',
      'glass', 'door', 'window', 'partition', 'cladding',
      
      // Site
      'excavation', 'backfill', 'grade', 'utility', 'road',
      'landscape', 'site', 'earthwork', 'soil', 'rock'
    ];
    
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word));
    
    return words.filter(word => 
      constructionKeywords.some(keyword => 
        word.includes(keyword) || keyword.includes(word)
      )
    );
  }

  /**
   * Extract location keywords
   */
  private extractLocationKeywords(text: string): string[] {
    const patterns = [
      /zone\s*\w+/gi,
      /area\s*\w+/gi,
      /building\s*\w+/gi,
      /tower\s*\w+/gi,
      /block\s*\w+/gi,
      /sector\s*\w+/gi,
      /phase\s*\w+/gi,
      /level\s*\w+/gi,
      /floor\s*\w+/gi,
      /north|south|east|west/gi
    ];
    
    const locations = new Set<string>();
    
    patterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(match => 
          locations.add(match.toLowerCase().replace(/\s+/g, ' '))
        );
      }
    });
    
    return Array.from(locations);
  }
}