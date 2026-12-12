-- ============================================================================
-- Aptivio AI — Phase 2 Seed Data
-- Migration: 002_seed_skills.sql
-- ============================================================================

INSERT INTO public.skill_categories (name, slug)
VALUES
  ('Technical', 'technical'),
  ('Programming', 'programming'),
  ('Data & Analytics', 'data-analytics'),
  ('Design & Creative', 'design-creative'),
  ('Communication', 'communication'),
  ('Business & Management', 'business-management'),
  ('Marketing', 'marketing'),
  ('Finance', 'finance'),
  ('Education', 'education'),
  ('Research', 'research'),
  ('Productivity', 'productivity'),
  ('Other', 'other')
ON CONFLICT (slug) DO NOTHING;

WITH cats AS (
  SELECT id, slug FROM public.skill_categories
)
INSERT INTO public.skills (name, normalized_name, category_id, description)
VALUES
  -- Programming
  ('TypeScript', 'typescript', (SELECT id FROM cats WHERE slug = 'programming'), 'Typed superset of JavaScript for scalable web applications.'),
  ('JavaScript', 'javascript', (SELECT id FROM cats WHERE slug = 'programming'), 'Core web programming language for frontend and backend development.'),
  ('Python', 'python', (SELECT id FROM cats WHERE slug = 'programming'), 'General-purpose language widely used in data, AI, and backend services.'),
  ('React', 'react', (SELECT id FROM cats WHERE slug = 'programming'), 'Component-based library for building modern user interfaces.'),
  ('Next.js', 'nextjs', (SELECT id FROM cats WHERE slug = 'programming'), 'Full-stack React framework with App Router and server rendering.'),
  ('SQL', 'sql', (SELECT id FROM cats WHERE slug = 'programming'), 'Structured query language for relational databases.'),
  ('Java', 'java', (SELECT id FROM cats WHERE slug = 'programming'), 'Object-oriented language for enterprise and Android systems.'),

  -- Technical
  ('Cloud Architecture', 'cloud architecture', (SELECT id FROM cats WHERE slug = 'technical'), 'Designing reliable, scalable cloud infrastructure and services.'),
  ('Git & Version Control', 'git version control', (SELECT id FROM cats WHERE slug = 'technical'), 'Collaborative source code management and branching workflows.'),
  ('REST APIs', 'rest apis', (SELECT id FROM cats WHERE slug = 'technical'), 'Designing and consuming HTTP-based web service interfaces.'),
  ('Cybersecurity Fundamentals', 'cybersecurity fundamentals', (SELECT id FROM cats WHERE slug = 'technical'), 'Core principles of application, network, and identity security.'),
  ('DevOps & CI/CD', 'devops cicd', (SELECT id FROM cats WHERE slug = 'technical'), 'Automated testing, integration, and deployment pipelines.'),

  -- Data & Analytics
  ('Data Analysis', 'data analysis', (SELECT id FROM cats WHERE slug = 'data-analytics'), 'Interpreting datasets to uncover trends and inform decisions.'),
  ('Excel & Spreadsheets', 'excel spreadsheets', (SELECT id FROM cats WHERE slug = 'data-analytics'), 'Financial and operational modeling using spreadsheet formulas and pivots.'),
  ('Power BI', 'power bi', (SELECT id FROM cats WHERE slug = 'data-analytics'), 'Interactive business intelligence dashboards and reporting.'),
  ('Tableau', 'tableau', (SELECT id FROM cats WHERE slug = 'data-analytics'), 'Visual analytics platform for exploring complex datasets.'),
  ('Machine Learning', 'machine learning', (SELECT id FROM cats WHERE slug = 'data-analytics'), 'Building predictive models and statistical learning systems.'),

  -- Design & Creative
  ('UI/UX Design', 'uiux design', (SELECT id FROM cats WHERE slug = 'design-creative'), 'Designing intuitive interfaces and user-centered digital experiences.'),
  ('Figma', 'figma', (SELECT id FROM cats WHERE slug = 'design-creative'), 'Collaborative interface design, prototyping, and design systems.'),
  ('Graphic Design', 'graphic design', (SELECT id FROM cats WHERE slug = 'design-creative'), 'Visual communication through typography, layout, and branding.'),
  ('Video Editing', 'video editing', (SELECT id FROM cats WHERE slug = 'design-creative'), 'Storytelling and post-production for digital media.'),

  -- Communication
  ('Public Speaking', 'public speaking', (SELECT id FROM cats WHERE slug = 'communication'), 'Delivering clear, persuasive presentations to live or virtual audiences.'),
  ('Technical Writing', 'technical writing', (SELECT id FROM cats WHERE slug = 'communication'), 'Authoring clear documentation, guides, and specifications.'),
  ('Cross-Functional Collaboration', 'crossfunctional collaboration', (SELECT id FROM cats WHERE slug = 'communication'), 'Aligning engineering, design, and business stakeholders.'),
  ('Stakeholder Management', 'stakeholder management', (SELECT id FROM cats WHERE slug = 'communication'), 'Communicating priorities, trade-offs, and progress effectively.'),

  -- Business & Management
  ('Project Management', 'project management', (SELECT id FROM cats WHERE slug = 'business-management'), 'Planning timelines, scope, and delivery across teams.'),
  ('Product Management', 'product management', (SELECT id FROM cats WHERE slug = 'business-management'), 'Defining product vision, user needs, and roadmap priorities.'),
  ('Agile & Scrum', 'agile scrum', (SELECT id FROM cats WHERE slug = 'business-management'), 'Iterative delivery frameworks and sprint facilitation.'),
  ('Strategic Planning', 'strategic planning', (SELECT id FROM cats WHERE slug = 'business-management'), 'Setting long-term goals and measurable execution plans.'),

  -- Marketing
  ('Digital Marketing', 'digital marketing', (SELECT id FROM cats WHERE slug = 'marketing'), 'Planning and measuring online customer acquisition campaigns.'),
  ('SEO & Content Strategy', 'seo content strategy', (SELECT id FROM cats WHERE slug = 'marketing'), 'Improving organic discoverability through structured content.'),
  ('Copywriting', 'copywriting', (SELECT id FROM cats WHERE slug = 'marketing'), 'Writing persuasive messaging for landing pages and campaigns.'),

  -- Finance
  ('Financial Modeling', 'financial modeling', (SELECT id FROM cats WHERE slug = 'finance'), 'Forecasting revenue, costs, and cash flows for decision-making.'),
  ('Budgeting & Forecasting', 'budgeting forecasting', (SELECT id FROM cats WHERE slug = 'finance'), 'Tracking financial plans against actual performance.'),
  ('Accounting Fundamentals', 'accounting fundamentals', (SELECT id FROM cats WHERE slug = 'finance'), 'Understanding financial statements, ledgers, and compliance.'),

  -- Education
  ('Curriculum Design', 'curriculum design', (SELECT id FROM cats WHERE slug = 'education'), 'Structuring learning outcomes, modules, and assessments.'),
  ('Mentoring & Coaching', 'mentoring coaching', (SELECT id FROM cats WHERE slug = 'education'), 'Guiding peers or junior talent toward skill growth.'),

  -- Research
  ('User Research', 'user research', (SELECT id FROM cats WHERE slug = 'research'), 'Conducting interviews and usability studies to validate needs.'),
  ('Market Research', 'market research', (SELECT id FROM cats WHERE slug = 'research'), 'Analyzing industry trends, competitors, and customer segments.'),
  ('Academic & Literature Research', 'academic literature research', (SELECT id FROM cats WHERE slug = 'research'), 'Synthesizing peer-reviewed findings and primary sources.'),

  -- Productivity
  ('Time Management', 'time management', (SELECT id FROM cats WHERE slug = 'productivity'), 'Prioritizing high-impact tasks and managing deadlines.'),
  ('Notion & Knowledge Systems', 'notion knowledge systems', (SELECT id FROM cats WHERE slug = 'productivity'), 'Organizing team wikis, workflows, and personal notes.'),

  -- Other
  ('Problem Solving', 'problem solving', (SELECT id FROM cats WHERE slug = 'other'), 'Breaking down ambiguous challenges into structured solutions.'),
  ('Critical Thinking', 'critical thinking', (SELECT id FROM cats WHERE slug = 'other'), 'Evaluating evidence objectively before forming conclusions.')
ON CONFLICT (normalized_name) DO NOTHING;
