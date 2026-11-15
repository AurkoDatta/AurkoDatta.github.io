export interface Entry {
  id: string;
  /** Short line shown in the margin column: dates, or nothing. */
  when?: string;
  title: string;
  subtitle: string;
  summary: string;
  details: string[];
  stack: string[];
  href?: string;
}

export const experience: Entry[] = [
  {
    id: 'cibc-2026',
    when: 'May – Aug 2026',
    title: 'Application Developer Co-op',
    subtitle: 'CIBC, Commercial Banking and Payment Technology',
    summary:
      'Worked through Jira tickets on the EDIx application: bug fixes, enhancements and configuration changes, each taken from analysis through code review to business sign-off.',
    details: [
      'Made backend changes in Java and Spring Boot: REST endpoint updates, input validation and service-layer refactors.',
      'Wrote JUnit tests for service classes that had none.',
      'Wrote SQL against the EDIx databases to seed test data and check data integrity.',
      'Raised and managed change requests for releases, with deployment windows, approvals and rollback plans across development, QA and production support.',
      'Wrote a PowerShell script, run by Windows Task Scheduler, that clears unneeded files off the EDIx jump server so its disk does not fill up.',
    ],
    stack: ['Java', 'Spring Boot', 'JUnit', 'SQL', 'PowerShell'],
  },
  {
    id: 'cibc-2025',
    when: 'May – Aug 2025',
    title: 'Application Developer Co-op',
    subtitle: 'CIBC, Commercial Banking and Payment Technology',
    summary:
      'Designed a web-app replacement for an Excel-based resource management tool: documentation, a React demo UI and a Spring Web and PostgreSQL backend plan.',
    details: [
      'Contributed code to a team initiative simplifying international B2B payments, and ran its recurring project meetings.',
      'Compared multi-factor authentication options on user friction, security, cost and integration effort, and presented a recommendation to the project lead.',
      'Built Spring Boot features against an H2 test database for another department, and documented an internal project for QA handoff.',
      'Standardised the Excel templates several teams used to log code changes, and cross-checked expense records against invoices with the finance team.',
    ],
    stack: ['Java', 'Spring Boot', 'React', 'PostgreSQL', 'H2'],
  },
  {
    id: 'cibc-2024',
    when: 'May – Aug 2024',
    title: 'Application Developer Co-op',
    subtitle: 'CIBC, WISE, Wealth Management Technology',
    summary:
      'Built a Java tool that gathers error-code definitions from several wealth management applications into one searchable source.',
    details: [
      'Developed a Spring Boot web application with keyword and filter search plus file upload, download and versioning for the team’s internal documents.',
      'Used Spring dependency injection, Spring Data JPA and REST controllers across team projects, working from senior developers’ code-review feedback.',
      'Was the contact between the WISE and Standard Policy teams, turning policy updates into technical requirements and tracking each into WISE systems.',
    ],
    stack: ['Java', 'Spring Boot', 'Spring Data JPA', 'REST'],
  },
];
