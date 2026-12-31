// First-run content, taken from the public GitHub repositories of prabhatsingh01.
// Runs only once; after that everything is managed from the admin panel.
import fs from 'node:fs';
import path from 'node:path';
import { models, Setting } from './db.js';
import { config } from './config.js';
import { slugify } from './validate.js';

const GH = 'https://github.com/prabhatsingh01';
const shot = (name) => (fs.existsSync(path.join(config.uploadDir, name)) ? `/uploads/${name}` : '');

export const SECTION_DEFAULTS = [
  ['home', 'Home', true], ['services', 'Services', true], ['projects', 'Projects', true], ['process', 'How I Work', false],
  ['about', 'About', true], ['skills', 'Skills', true], ['experience', 'Experience', true], ['education', 'Education', false],
  ['certifications', 'Certifications', false], ['learning', 'Learning Journey', true], ['github', 'GitHub', false],
  ['resume', 'Resume', false], ['contact', 'Contact', true],
].map(([id, label, inNav]) => ({ id, label, inNav, visible: true }));

const settings = {
  hero: {
    name: 'Prabhat Singh Chauhan',
    headline: 'Building Digital Solutions. Exploring Data. Creating Intelligence.',
    designation: 'Full-Stack Developer | Python Programmer | Aspiring Data Scientist | Machine Learning Enthusiast',
    intro: 'I am a developer passionate about building scalable web applications and exploring the world of data science and machine learning. I enjoy transforming ideas into functional digital products while continuously learning how data and intelligent systems can solve real-world problems.',
    photo: '', workLabel: 'View My Work', resumeLabel: 'Download Resume', contactLabel: 'Contact Me',
  },
  about: {
    heading: 'Two interests, one goal: useful software',
    intro: 'I build full-stack web applications, and I am growing my skills in data science and machine learning.',
    devTitle: 'Software Development',
    devPoints: ['Full-stack web development', 'Frontend and backend development', 'REST API development', 'Database management', 'Responsive website development', 'Real-world application development'],
    dataTitle: 'Data Science & Machine Learning',
    dataPoints: ['Python programming', 'Data analysis', 'Data cleaning and preprocessing', 'Exploratory Data Analysis (EDA)', 'Data visualization', 'Statistical analysis', 'Machine learning algorithms', 'Predictive modeling', 'AI and intelligent applications'],
  },
  contact: { heading: 'Let’s talk', text: 'Have a project, an opportunity or a question? Send me a message.', email: 'prabhatsinghc01@gmail.com', phone: '', location: '' },
  social: { github: GH, linkedin: 'https://www.linkedin.com/in/prabhat-singh-chauhan-211a79419', twitter: '', kaggle: '', website: '' },
  resume: { file: '', note: '' },
  seo: {
    title: 'Prabhat Singh Chauhan | Full-Stack Developer & Aspiring Data Scientist',
    description: 'Portfolio of Prabhat Singh Chauhan: full-stack web applications, data science and machine learning projects.',
    keywords: 'Prabhat Singh Chauhan, full-stack developer, React, Node.js, PostgreSQL, Python, data science, machine learning',
    image: '',
  },
  brand: { logoText: 'Prabhat.', logo: '', favicon: '', background: '#fafaf8', surface: '#ffffff', ink: '#14213d', accent: '#2563eb' },
  layout: { sections: SECTION_DEFAULTS, links: [] },
  footer: { text: 'Full-Stack Developer passionate about data science, machine learning and intelligent real-world applications.', copyright: 'Prabhat Singh Chauhan' },
};

// [category, level, visible, names]. Hidden skills were not found in any repository: confirm, then show them.
const skills = [
  ['Programming Languages', 'proficient', true, ['Python', 'JavaScript', 'TypeScript', 'HTML', 'CSS', 'SQL']],
  ['Full-Stack Development', 'proficient', true, ['React.js', 'Node.js', 'Express.js', 'REST APIs', 'Tailwind CSS', 'React Router', 'Vite', 'Framer Motion']],
  ['Databases', 'proficient', true, ['PostgreSQL', 'MongoDB']],
  ['Databases', 'proficient', false, ['MySQL']],
  ['Data Science & Machine Learning', 'learning', true, ['NumPy', 'Pandas', 'Matplotlib', 'Seaborn', 'Scikit-learn', 'XGBoost', 'Jupyter Notebook', 'Exploratory Data Analysis', 'Data preprocessing', 'Feature engineering', 'Model evaluation']],
  ['Tools & Platforms', 'proficient', true, ['Git', 'GitHub', 'Vercel']],
  ['Tools & Platforms', 'proficient', false, ['VS Code', 'Postman', 'MongoDB Compass']],
  ['Blockchain', 'learning', true, ['Solidity', 'Hardhat', 'Ethers.js']],
];

const projects = () => [
  {
    title: 'TripNexa: Tourism & Travel Booking', repoName: 'TripNexa', featured: true, image: shot('seed-tripnexa.webp'),
    liveUrl: 'https://tripnexa-six.vercel.app/',
    summary: 'Travel agency website with an enquiry and booking workflow, online booking advance payments and an admin dashboard for all content.',
    tech: ['React', 'Tailwind CSS', 'Framer Motion', 'Node.js', 'Express', 'PostgreSQL', 'JWT', 'Razorpay'],
    features: ['Package search and filters', 'Booking and custom trip planner forms', 'Razorpay booking advance, calculated on the server', 'Admin dashboard for enquiries, packages and site content', 'Per-page SEO and sitemap'],
  },
  {
    title: 'Stay Smile Dental Clinic Management', repoName: 'Stay-Smile-Dental-Clinic', featured: true, image: shot('seed-stay-smile.webp'),
    liveUrl: 'https://stay-smile-dental-clinic-5ll6.vercel.app/',
    summary: 'Dental clinic website with secure admin and staff dashboards for patients, appointments, billing, payments and reports.',
    tech: ['React', 'Tailwind CSS', 'Recharts', 'Node.js', 'Express', 'PostgreSQL', 'JWT', 'Zod'],
    features: ['Online appointment booking', 'Admin and staff dashboards', 'Patient, treatment and follow-up management', 'Invoices, payments and Excel / PDF export', 'Email notifications'],
  },
  {
    title: 'Sunlight Realtors: Real Estate Platform', repoName: 'Sunlight-Realtors', featured: true, image: shot('seed-sunlight.webp'),
    liveUrl: 'https://sunlight-realtors-server.vercel.app/',
    summary: 'Property discovery website with a database-backed enquiry system, email notifications and a protected admin CMS with analytics.',
    tech: ['React', 'Tailwind CSS', 'Node.js', 'Express', 'PostgreSQL', 'JWT', 'Nodemailer'],
    features: ['Public property discovery', 'Enquiries with email notifications', 'Dynamic SEO and JSON-LD metadata', 'JWT-protected admin CMS and analytics'],
  },
  {
    title: 'NeteInterio: Interior Design Website', repoName: 'NeteInterio', image: shot('seed-neteinterio.webp'),
    liveUrl: 'https://nete-interio.vercel.app/',
    summary: 'Responsive, performance-focused website for an interior design studio showcasing projects, services and enquiries.',
    tech: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'GSAP', 'Express'],
    features: ['Project portfolio and services', 'Smooth scrolling and animations', 'Enquiry form', 'SEO with server-side rendering', 'Optimized images'],
  },
  {
    title: 'Organ Donation System', repoName: 'organ-donation-system',
    summary: 'Blockchain-based organ donation application with a Solidity smart contract, React front end and Express backend.',
    tech: ['Solidity', 'Hardhat', 'Ethers.js', 'React', 'Node.js', 'Express', 'MongoDB'],
    features: ['Donor smart contract', 'Web front end connected to the contract'],
  },
  {
    title: 'Online Voting Machine', repoName: 'online_voting_machine', published: false,
    summary: 'Online voting web application. Add a description before publishing.',
    tech: ['PHP', 'HTML', 'CSS'], liveUrl: '',
  },
  {
    title: 'Tesla Stock Price Movement Prediction', category: 'ml', repoName: 'codealpha_tasks', featured: true,
    image: shot('seed-stock-1.webp'), images: [2, 3, 4, 5, 6, 7].map((n) => shot(`seed-stock-${n}.webp`)).filter(Boolean),
    summary: 'A notebook that explores Tesla share price history and tests whether the next day closes higher.',
    tech: ['Python', 'NumPy', 'Pandas', 'Matplotlib', 'Seaborn', 'Scikit-learn', 'XGBoost'],
    githubUrl: `${GH}/codealpha_tasks/blob/main/Stock_Price_Pridiction.ipynb`,
    problem: 'Classify whether the closing price on the next trading day will be higher than today’s close.',
    dataset: 'Tesla daily stock prices (Tesla.csv): 1,692 rows with Date, Open, High, Low, Close, Volume and Adj Close, starting 29 June 2010.',
    preprocessing: 'Removed Adj Close (identical to Close), checked for missing values, split the date into day, month and year, and standardised the features.',
    featureEngineering: 'Created open-close, low-high and is_quarter_end features.',
    algorithm: 'Logistic Regression, Support Vector Classifier (polynomial kernel) and XGBoost classifier.',
    training: 'Random 90/10 train and validation split (1,522 and 170 rows).',
    metrics: 'ROC-AUC on predicted probabilities, plus a confusion matrix.',
    performance: 'Validation ROC-AUC: Logistic Regression 0.544, SVC 0.447, XGBoost 0.573.\nTraining ROC-AUC: Logistic Regression 0.519, SVC 0.472, XGBoost 0.964.',
    results: 'All validation scores are close to 0.5 (random guessing), so these features do not reliably predict next-day movement. The gap between XGBoost’s training and validation scores shows overfitting. A time-ordered split would be a better test for this kind of data.',
  },
];

const learning = [
  ['Python for Data Science', 'Foundations', 'current'], ['NumPy and Pandas', 'Foundations', 'current'],
  ['Data Cleaning and EDA', 'Data Analysis', 'current'], ['Data Visualization', 'Data Analysis', 'current'],
  ['Statistics and Probability', 'Data Analysis', 'upcoming'], ['Scikit-learn', 'Machine Learning', 'current'],
  ['Supervised Learning', 'Machine Learning', 'current'], ['Unsupervised Learning', 'Machine Learning', 'upcoming'],
  ['Model Evaluation', 'Machine Learning', 'current'], ['Feature Engineering', 'Machine Learning', 'current'],
  ['Real-world ML Projects', 'Practice', 'upcoming'],
];

export async function seed() {
  await seedContent();
  await seedFreelance();
}

async function seedContent() {
  if (await Setting.findByPk('seeded')) return;
  await models.projects.sequelize.transaction(async (transaction) => {
    const add = (name, rows) => models[name].bulkCreate(rows.map((r, i) => ({ order: i + 1, ...r })), { transaction });
    await Setting.bulkCreate(Object.entries(settings).map(([key, value]) => ({ key, value })), { transaction, ignoreDuplicates: true });
    await add('skills', skills.flatMap(([category, level, published, names]) => names.map((name) => ({ name, category, level, published, order: undefined }))).map((s, i) => ({ ...s, order: i + 1 })));
    await add('projects', projects().map((p) => ({ category: 'fullstack', published: true, githubUrl: `${GH}/${p.repoName}`, slug: slugify(p.title), ...p })));
    await add('learning', learning.map(([topic, category, status]) => ({ topic, category, status })));
    await add('timeline', [
      { period: '2023', title: 'Joined GitHub', description: 'Started publishing code publicly.' },
      { period: '2025', title: 'First machine learning notebook', description: 'Explored stock price data and compared classification models in Python.' },
      { period: '2026', title: 'Shipping full-stack applications', description: 'Built and deployed travel, dental clinic, real estate and interior design websites.' },
    ]);
    await add('experience', [{ company: 'Your company name', title: 'Your role', responsibilities: ['Replace with your real experience, then make it visible.'], published: false }]);
    await add('education', [{ degree: 'Your qualification', institution: 'Your institution', published: false }]);
    await add('certifications', [{ title: 'Your certificate', provider: 'Provider', published: false }]);
    await Setting.create({ key: 'seeded', value: { at: new Date().toISOString() } }, { transaction });
  });
}

// Client-facing content. Runs once, on new and existing databases, and leaves your own edits alone.
async function seedFreelance() {
  if (await Setting.findByPk('seeded:freelance')) return;
  await models.services.sequelize.transaction(async (transaction) => {
    if (!(await models.services.count({ transaction }))) {
      await models.services.bulkCreate([
        { title: 'Business websites', description: 'A fast, mobile-friendly website that presents your business clearly and brings in enquiries.', points: ['Responsive design for phone and desktop', 'Enquiry and contact forms', 'Search engine basics'] },
        { title: 'Booking and management systems', description: 'Take bookings or appointments online and manage customers and payments in one place.', points: ['Booking and appointment flows', 'Staff and admin dashboards', 'Online payment integration'] },
        { title: 'Admin panels you control', description: 'Update your own text, photos and listings without asking a developer every time.', points: ['Secure sign-in', 'Content and enquiry management', 'No code needed for daily changes'] },
        { title: 'Backend and REST APIs', description: 'The server and database behind your app, built to be maintainable.', points: ['Node.js and Express', 'PostgreSQL or MongoDB', 'Email notifications'] },
      ].map((row, i) => ({ ...row, published: true, order: i + 1 })), { transaction });
    }
    await Setting.bulkCreate([
      { key: 'process', value: { heading: 'From idea to launch in four steps', steps: [
        'Discuss: You tell me about your business, goals and must-have features.',
        'Plan: We agree on the scope, pages, timeline and price before work starts.',
        'Build: You review progress on a live preview link and give feedback.',
        'Launch: I deploy the site and show you how to manage it.',
      ] } },
      { key: 'cta', value: { heading: 'Have a project in mind?', text: 'Tell me what you need. A few lines are enough to get started.', button: 'Start a project' } },
    ], { transaction, ignoreDuplicates: true });

    const hero = await Setting.findByPk('hero', { transaction });
    await hero.update({ value: {
      ...hero.value,
      availability: hero.value.availability ?? 'Available for freelance projects',
      contactLabel: hero.value.contactLabel === 'Contact Me' ? 'Start a project' : hero.value.contactLabel,
    } }, { transaction });

    const layout = await Setting.findByPk('layout', { transaction });
    const byId = new Map(SECTION_DEFAULTS.map((s) => [s.id, s]));
    for (const s of layout.value.sections) byId.set(s.id, s);
    const sections = SECTION_DEFAULTS.map((s) => byId.get(s.id));
    await layout.update({ value: { ...layout.value, sections } }, { transaction });
    await Setting.create({ key: 'seeded:freelance', value: { at: new Date().toISOString() } }, { transaction });
  });
}
