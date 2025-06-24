import React from 'react';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';

// Professional styles for the report
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 11,
    fontFamily: 'Helvetica',
    lineHeight: 1.6,
  },
  header: {
    marginBottom: 30,
    borderBottom: '2pt solid #1a365d',
    paddingBottom: 20,
  },
  logo: {
    width: 100,
    marginBottom: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a365d',
    marginBottom: 5,
  },
  subtitle: {
    fontSize: 14,
    color: '#2d3748',
    marginBottom: 10,
  },
  metadata: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 10,
    color: '#4a5568',
    marginTop: 10,
  },
  section: {
    marginBottom: 25,
  },
  heading: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1a365d',
    marginBottom: 10,
    backgroundColor: '#e6f3ff',
    padding: 8,
  },
  subheading: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#2d3748',
    marginBottom: 8,
    marginTop: 15,
  },
  body: {
    fontSize: 11,
    color: '#2d3748',
    textAlign: 'justify',
    marginBottom: 10,
  },
  summaryBox: {
    backgroundColor: '#f7fafc',
    border: '1pt solid #cbd5e0',
    padding: 15,
    marginTop: 15,
    marginBottom: 20,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  summaryItem: {
    width: '50%',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 10,
    color: '#4a5568',
    fontWeight: 'bold',
  },
  summaryValue: {
    fontSize: 12,
    color: '#1a365d',
    fontWeight: 'bold',
  },
  table: {
    marginTop: 10,
    marginBottom: 15,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#2d3748',
    padding: 8,
  },
  tableHeaderCell: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '1pt solid #e2e8f0',
    padding: 8,
  },
  tableCell: {
    fontSize: 10,
    color: '#2d3748',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    fontSize: 9,
    color: '#718096',
    borderTop: '1pt solid #e2e8f0',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pageNumber: {
    fontSize: 9,
    color: '#718096',
  },
  signature: {
    marginTop: 40,
    borderTop: '1pt solid #2d3748',
    width: 200,
    paddingTop: 5,
  },
  signatureText: {
    fontSize: 10,
    color: '#4a5568',
  },
  criticalNote: {
    backgroundColor: '#fff5f5',
    border: '1pt solid #fc8181',
    padding: 10,
    marginTop: 10,
    marginBottom: 10,
  },
  criticalNoteText: {
    fontSize: 10,
    color: '#c53030',
    fontWeight: 'bold',
  },
});

const EOTClaimReport = ({ analysis, claimContent }) => {
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <Document>
      {/* Page 1 - Executive Summary and Overview */}
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>EXTENSION OF TIME CLAIM</Text>
          <Text style={styles.subtitle}>
            {analysis.analysis_sessions.schedule_summary.projectName}
          </Text>
          <View style={styles.metadata}>
            <Text>Claim Reference: {analysis.claimReference || 'EOT-2024-001'}</Text>
            <Text>Date: {currentDate}</Text>
            <Text>Contract: {analysis.contractType || 'FIDIC Red Book 2017'}</Text>
          </View>
        </View>

        {/* Executive Summary Box */}
        <View style={styles.summaryBox}>
          <Text style={[styles.heading, { marginBottom: 15 }]}>EXECUTIVE SUMMARY</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Extension Claimed:</Text>
              <Text style={styles.summaryValue}>{analysis.eot_days} Calendar Days</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Financial Impact:</Text>
              <Text style={styles.summaryValue}>
                ${(analysis.impact_analysis.costImpact || 0).toLocaleString()}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Contract Clause:</Text>
              <Text style={styles.summaryValue}>{analysis.extracted_data.contractClause}</Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Delay Type:</Text>
              <Text style={styles.summaryValue}>
                {analysis.delayType || 'Excusable, Compensable'}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Notice Date:</Text>
              <Text style={styles.summaryValue}>
                {analysis.noticeDate || 'Within 28 days'}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Critical Path Impact:</Text>
              <Text style={styles.summaryValue}>Yes - Direct Impact</Text>
            </View>
          </View>
        </View>

        {/* 1. Delay Event Overview */}
        <View style={styles.section}>
          <Text style={styles.heading}>1. DELAY EVENT OVERVIEW</Text>
          <Text style={styles.body}>
            This Extension of Time claim is submitted in accordance with Clause {
              analysis.extracted_data.contractClause
            } of the Contract. The Contractor hereby claims an extension of {
              analysis.eot_days
            } calendar days to the Time for Completion due to the following Employer Risk Event(s):
          </Text>
          
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Event Description</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Start Date</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>End Date</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Impact (Days)</Text>
            </View>
            {analysis.delayEvents?.map((event, index) => (
              <View key={index} style={styles.tableRow}>
                <Text style={[styles.tableCell, { flex: 2 }]}>{event.description}</Text>
                <Text style={[styles.tableCell, { flex: 1 }]}>{event.startDate}</Text>
                <Text style={[styles.tableCell, { flex: 1 }]}>{event.endDate}</Text>
                <Text style={[styles.tableCell, { flex: 1 }]}>{event.impact}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 2. Contractual Basis */}
        <View style={styles.section}>
          <Text style={styles.heading}>2. CONTRACTUAL BASIS FOR CLAIM</Text>
          
          <Text style={styles.subheading}>2.1 Applicable Contract Clauses</Text>
          <Text style={styles.body}>
            The Contractor's entitlement to an Extension of Time arises under the following provisions:
          </Text>
          <Text style={styles.body}>
            • Clause {analysis.extracted_data.contractClause}: {claimContent.contractClauseDetail}
            {'\n'}• Clause 20.2: Claims for Payment and/or EOT
            {'\n'}• Clause 8.5: Delays Caused by Authorities
            {'\n'}• Clause 1.9: Errors in the Employer's Requirements
          </Text>

          <Text style={styles.subheading}>2.2 Notice Requirements</Text>
          <Text style={styles.body}>
            The Contractor has complied with all notice requirements under Clause 20.2.1 by submitting:
            {'\n'}• Initial Notice: [Date] - within 28 days of awareness
            {'\n'}• Detailed Claim: This document - within 84 days
            {'\n'}• Contemporary Records: Maintained and available for inspection
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 1 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
        </View>
      </Page>

      {/* Page 2 - Factual Narrative and Timeline */}
      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.heading}>3. FACTUAL NARRATIVE</Text>
          
          <Text style={styles.subheading}>3.1 Background</Text>
          <Text style={styles.body}>{claimContent.background}</Text>

          <Text style={styles.subheading}>3.2 Sequence of Events</Text>
          <Text style={styles.body}>{claimContent.delayDetails}</Text>

          <Text style={styles.subheading}>3.3 Contractor's Mitigation Efforts</Text>
          <Text style={styles.body}>
            The Contractor implemented the following mitigation measures to minimize the impact:
            {'\n'}• Resequencing of non-critical activities
            {'\n'}• Additional resources deployed (details in Appendix C)
            {'\n'}• Alternative work methods explored
            {'\n'}• Acceleration measures where feasible
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>4. TIME IMPACT ANALYSIS</Text>
          
          <Text style={styles.subheading}>4.1 Methodology</Text>
          <Text style={styles.body}>
            The Time Impact Analysis has been performed using the Windows Analysis methodology in accordance with:
            {'\n'}• SCL Delay and Disruption Protocol (2nd Edition)
            {'\n'}• AACE International Recommended Practice 29R-03
            {'\n'}• Contract requirements for demonstrating critical path impact
          </Text>

          <Text style={styles.subheading}>4.2 Baseline Programme</Text>
          <Text style={styles.body}>
            Original Contract Completion Date: {analysis.originalCompletionDate || '[Date]'}
            {'\n'}Current Forecast Completion: {analysis.forecastCompletionDate || '[Date]'}
            {'\n'}Critical Path Activities Affected: {analysis.criticalActivities?.length || 0}
          </Text>

          <Text style={styles.subheading}>4.3 Impact Analysis Results</Text>
          <Text style={styles.body}>{claimContent.timeImpact}</Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 2 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
        </View>
      </Page>

      {/* Page 3 - Critical Path Analysis */}
      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.heading}>5. CRITICAL PATH ANALYSIS</Text>
          
          <Text style={styles.subheading}>5.1 Pre-Impact Critical Path</Text>
          <Text style={styles.body}>
            The following activities formed the critical path prior to the delay event:
          </Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 3 }]}>Activity Description</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Duration</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Float</Text>
            </View>
            {/* Activity rows would be populated here */}
          </View>

          <Text style={styles.subheading}>5.2 Post-Impact Critical Path</Text>
          <Text style={styles.body}>
            The delay event has caused the following changes to the critical path:
            {'\n'}• New critical activities emerged
            {'\n'}• Total float consumption: {analysis.floatConsumed || 'XX'} days
            {'\n'}• Secondary delays avoided through mitigation
          </Text>

          <View style={styles.criticalNote}>
            <Text style={styles.criticalNoteText}>
              CRITICAL FINDING: The delay event directly impacted the critical path, 
              resulting in an unavoidable extension to the completion date of {analysis.eot_days} days.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>6. CAUSATION ANALYSIS</Text>
          
          <Text style={styles.subheading}>6.1 Root Cause</Text>
          <Text style={styles.body}>{claimContent.rootCause || 'Detailed root cause analysis...'}</Text>

          <Text style={styles.subheading}>6.2 Employer's Responsibility</Text>
          <Text style={styles.body}>
            The delay event falls within the Employer's sphere of risk and responsibility as:
            {'\n'}• It was not foreseeable by an experienced contractor
            {'\n'}• The Contractor had no control over the event
            {'\n'}• Mitigation options were limited due to [specific constraints]
          </Text>

          <Text style={styles.subheading}>6.3 Concurrent Delays</Text>
          <Text style={styles.body}>
            Analysis confirms no concurrent Contractor delays during the affected period.
            All Contractor's works were progressing as planned prior to the delay event.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 3 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
        </View>
      </Page>

      {/* Page 4 - Financial Impact */}
      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.heading}>7. FINANCIAL IMPACT ASSESSMENT</Text>
          
          <Text style={styles.subheading}>7.1 Direct Costs</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 3 }]}>Cost Category</Text>
              <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Amount (USD)</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 3 }]}>Extended Preliminaries</Text>
              <Text style={[styles.tableCell, { flex: 2 }]}>
                ${analysis.preliminariesCost?.toLocaleString() || '0'}
              </Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 3 }]}>Site Supervision & Management</Text>
              <Text style={[styles.tableCell, { flex: 2 }]}>
                ${analysis.supervisionCost?.toLocaleString() || '0'}
              </Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 3 }]}>Plant & Equipment Standing</Text>
              <Text style={[styles.tableCell, { flex: 2 }]}>
                ${analysis.equipmentCost?.toLocaleString() || '0'}
              </Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 3 }]}>Head Office Overheads</Text>
              <Text style={[styles.tableCell, { flex: 2 }]}>
                ${analysis.overheadsCost?.toLocaleString() || '0'}
              </Text>
            </View>
            <View style={[styles.tableRow, { backgroundColor: '#e6f3ff' }]}>
              <Text style={[styles.tableCell, { flex: 3, fontWeight: 'bold' }]}>
                TOTAL DIRECT COSTS
              </Text>
              <Text style={[styles.tableCell, { flex: 2, fontWeight: 'bold' }]}>
                ${(analysis.impact_analysis.costImpact || 0).toLocaleString()}
              </Text>
            </View>
          </View>

          <Text style={styles.subheading}>7.2 Loss of Productivity</Text>
          <Text style={styles.body}>
            The delay event caused disruption resulting in:
            {'\n'}• Measured Mile productivity loss: {analysis.productivityLoss || 'XX'}%
            {'\n'}• Additional working hours required: {analysis.additionalHours || 'XX'} hours
            {'\n'}• Inefficient resource utilization costs
          </Text>

          <Text style={styles.subheading}>7.3 Acceleration Costs (If Applicable)</Text>
          <Text style={styles.body}>
            To mitigate delays, acceleration measures incurred additional costs of 
            ${analysis.accelerationCost?.toLocaleString() || '0'} for:
            {'\n'}• Overtime working
            {'\n'}• Additional resources
            {'\n'}• Premium material procurement
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>8. SUPPORTING DOCUMENTATION</Text>
          <Text style={styles.body}>
            The following documents substantiate this claim:
            {'\n'}• Appendix A: Impacted Programme Analysis
            {'\n'}• Appendix B: Contemporary Correspondence
            {'\n'}• Appendix C: Site Records and Daily Reports
            {'\n'}• Appendix D: Cost Substantiation Documents
            {'\n'}• Appendix E: Photographic Evidence
            {'\n'}• Appendix F: Third-Party Verification
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 4 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
        </View>
      </Page>

      {/* Page 5 - Risk and Entitlement */}
      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.heading}>9. RISK ALLOCATION & ENTITLEMENT</Text>
          
          <Text style={styles.subheading}>9.1 Contract Risk Matrix</Text>
          <Text style={styles.body}>
            Under the Contract, the following risk allocation applies:
          </Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 3 }]}>Risk Event</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Employer</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1 }]}>Contractor</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={[styles.tableCell, { flex: 3 }]}>
                {analysis.riskEvent || 'Late access to site'}
              </Text>
              <Text style={[styles.tableCell, { flex: 1 }]}>✓</Text>
              <Text style={[styles.tableCell, { flex: 1 }]}></Text>
            </View>
          </View>

          <Text style={styles.subheading}>9.2 Precedent Cases</Text>
          <Text style={styles.body}>
            Similar claims have been recognized in:
            {'\n'}• [Project Name] - [Year] - [XX] days granted
            {'\n'}• Industry guidance supports this position
            {'\n'}• Arbitral awards confirm this interpretation
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>10. CLAIM SUMMARY & REQUEST</Text>
          
          <Text style={styles.body}>
            Based on the comprehensive analysis presented, the Contractor respectfully claims:
          </Text>
          
          <View style={styles.summaryBox}>
            <Text style={[styles.body, { fontWeight: 'bold', marginBottom: 5 }]}>
              1. Extension of Time: {analysis.eot_days} calendar days
            </Text>
            <Text style={styles.body}>
              Extending the Time for Completion from {analysis.originalCompletionDate || '[Original Date]'} 
              to {analysis.revisedCompletionDate || '[Revised Date]'}
            </Text>
            
            <Text style={[styles.body, { fontWeight: 'bold', marginTop: 10, marginBottom: 5 }]}>
              2. Associated Costs: ${(analysis.impact_analysis.costImpact || 0).toLocaleString()}
            </Text>
            <Text style={styles.body}>
              Comprising time-related costs and disruption as detailed in Section 7
            </Text>
            
            <Text style={[styles.body, { fontWeight: 'bold', marginTop: 10, marginBottom: 5 }]}>
              3. Relief from Liquidated Damages
            </Text>
            <Text style={styles.body}>
              For the period affected by the Employer Risk Event
            </Text>
          </View>

          <Text style={styles.body}>
            The Contractor remains committed to completing the Project successfully and requests 
            the Engineer's determination within the contractual timeframe of 42 days.
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 5 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
        </View>
      </Page>

      {/* Page 6 - Declaration and Signatures */}
      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.heading}>11. DECLARATION</Text>
          
          <Text style={styles.body}>
            I hereby certify that:
            {'\n\n'}• The facts stated in this claim are true and accurate to the best of my knowledge
            {'\n'}• The delay analysis has been conducted in accordance with recognized best practices
            {'\n'}• The costs claimed are actual costs incurred or to be incurred
            {'\n'}• All supporting documentation is authentic and contemporaneous
            {'\n'}• The Contractor has used reasonable endeavors to mitigate the delay
          </Text>

          <View style={{ marginTop: 60 }}>
            <View style={styles.signature}>
              <Text style={styles.signatureText}>Project Director</Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Name: _______________________
              </Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Date: {currentDate}
              </Text>
            </View>

            <View style={[styles.signature, { marginTop: 40 }]}>
              <Text style={styles.signatureText}>Commercial Manager</Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Name: _______________________
              </Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Date: {currentDate}
              </Text>
            </View>

            <View style={[styles.signature, { marginTop: 40 }]}>
              <Text style={styles.signatureText}>Planning Manager</Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Name: _______________________
              </Text>
              <Text style={[styles.signatureText, { marginTop: 5 }]}>
                Date: {currentDate}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.heading}>12. APPENDICES</Text>
          <Text style={styles.body}>
            A. Impacted Programme Analysis (Primavera P6 / MS Project Files)
            {'\n'}B. Contemporary Correspondence and Notices
            {'\n'}C. Site Records, Daily Reports, and Weather Data
            {'\n'}D. Cost Substantiation (Invoices, Payroll, Equipment Records)
            {'\n'}E. Photographic Evidence and Site Conditions
            {'\n'}F. Third-Party Reports and Expert Opinions
            {'\n'}G. Contractual Provisions and Relevant Clauses
            {'\n'}H. Fragnet Analysis and Logic Changes
            {'\n'}I. Resource Histograms and S-Curves
            {'\n'}J. Mitigation Measures Documentation
          </Text>
        </View>

        <View style={styles.footer}>
          <Text>Page 6 of 6</Text>
          <Text>{analysis.analysis_sessions.schedule_summary.projectName}</Text>
          <Text style={{ fontSize: 8, fontStyle: 'italic' }}>
            This document is confidential and proprietary
          </Text>
        </View>
      </Page>
    </Document>
  );
};

export default EOTClaimReport;