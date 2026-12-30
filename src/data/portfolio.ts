// Selected examples drawn from existing published experience descriptions.
// No confidential employer or system details are added.
export const specialties = [
  { title: 'Identity governance and access', description: 'Joiner-mover-leaver lifecycle governance, external identities, RBAC maturity, entitlements, certifications, access reviews, and privileged access boundaries.' },
  { title: 'Security architecture and systems', description: 'Thinking across dependencies, control design, operational resilience, and the people affected by security decisions.' },
  { title: 'Audit readiness and GRC', description: 'Control evidence, policy translation, repeatable documentation, risk reduction, and collaboration with technical teams.' },
  { title: 'Automation and process design', description: 'Using scripting, reporting, and systems thinking to make fragile workflows understandable and repeatable.' },
] as const;

export const impactCases = [
  { title: 'Enterprise access certifications and application onboarding', problem: 'Access decisions need accountable owners, well-defined entitlement models, and consistent review evidence.', approach: 'Configured access certification campaigns, coordinated reviewers and escalations, and personally onboarded approximately 15–20 enterprise applications into identity governance.', result: 'Supported traceable access decisions and more consistent governance coverage.', tags: ['Identity governance', 'Certifications', 'Application onboarding'] },
  { title: 'Cloud ownership and access governance', problem: 'Unclear cloud resource ownership and certificate lifecycles can undermine accountability.', approach: 'Led a cloud governance review focusing on storage-account access, ownership reconciliation, certificate lifecycle cleanup, and policy improvements.', result: 'Supported clearer ownership, access accountability, and remediation priorities.', tags: ['Cloud governance', 'Risk', 'Ownership'] },
  { title: 'Independent website security program', problem: 'A portfolio of public websites requires ongoing security maintenance without unnecessary operational complexity.', approach: 'Established repeatable reviews of dependency updates, DNS security, email authentication, security headers, and deployment validation.', result: 'Created an evidence-driven process for identifying, validating, and maintaining security improvements.', tags: ['Independent project', 'Security governance', 'Continuous assurance'] },
  {
    title: 'External identity cleanup at scale',
    problem: 'Dormant identities introduce lingering access risk and complicate governance.',
    approach: 'Cleaned up more than 10,000 dormant external Active Directory accounts as part of identity lifecycle and data-quality work.',
    result: 'Reduced stale access and improved the reliability of the external identity population.',
    tags: ['Active Directory', 'Identity lifecycle', 'Risk reduction'],
  },
  {
    title: 'SailPoint IIQ governance reporting',
    problem: 'Identity governance workflows need repeatable reporting to support operational decisions.',
    approach: 'Developed a more streamlined SailPoint IdentityIQ license true-up reporting process.',
    result: 'Made the reporting process easier to repeat and less time-consuming.',
    tags: ['SailPoint IdentityIQ', 'Reporting', 'Governance'],
  },
  {
    title: 'Privileged access separation',
    problem: 'High-impact administrator credentials need stronger separation from ordinary endpoint activity.',
    approach: 'Made the case for dedicated privileged access workstations as a practical architecture control.',
    result: 'Helped connect control design to administrator-account exposure and operational risk.',
    tags: ['Privileged access', 'Architecture', 'Risk'],
  },
  {
    title: 'Audit evidence and communication',
    problem: 'Control owners and auditors may interpret security evidence using different terminology.',
    approach: 'Served as an IAM audit liaison, coordinating control walkthroughs, evidence, issue tracking, remediation follow-up, and technical-to-business communication.',
    result: 'Improved the clarity of requests and supported actionable follow-through.',
    tags: ['GRC', 'Audit evidence', 'Collaboration'],
  },
] as const;

export const careerProgression = [
  { stage: 'Foundation', title: 'Systems engineering and operations', description: 'Infrastructure, platform support, user-facing operations, and reliable technical foundations.' },
  { stage: 'Specialization', title: 'Identity and access engineering', description: 'Directory services, enterprise access, SailPoint IdentityIQ, lifecycle controls, and scripting.' },
  { stage: 'Current focus', title: 'Governance, architecture, and security', description: 'Access governance, control design, risk management, audit readiness, and systems-level decisions.' },
] as const;

export const experienceHighlights = [
  { value: '20+ years', label: 'Information technology experience' },
  { value: 'Nearly a decade', label: 'Identity and cybersecurity experience' },
  { value: '70,000–80,000', label: 'Users in an enterprise IAM environment supported' },
  { value: '10,000+', label: 'Stale external identities reconciled' },
  { value: '15–20', label: 'Enterprise applications personally onboarded' },
  { value: 'Nearly seven years', label: 'Enterprise IAM engineering experience at Nike' },
] as const;
