import type { Experience, Project, Skill } from './types'

export const skills: Skill[] = [
  // Frontend
  { name: 'React', category: 'Frontend', level: 'Expert' },
  { name: 'TypeScript', category: 'Frontend', level: 'Expert' },
  { name: 'Vue', category: 'Frontend', level: 'Advanced' },
  { name: 'JavaScript', category: 'Frontend', level: 'Expert' },
  { name: 'CSS/Tailwind', category: 'Frontend', level: 'Expert' },
  { name: 'WordPress', category: 'Frontend', level: 'Advanced' },
  // Backend
  { name: 'Node.js', category: 'Backend', level: 'Expert' },
  { name: 'Laravel', category: 'Backend', level: 'Expert' },
  { name: 'Python', category: 'Backend', level: 'Advanced' },
  { name: 'Django', category: 'Backend', level: 'Advanced' },
  { name: 'Go (Golang)', category: 'Backend', level: 'Intermediate' },
  { name: 'ASP.NET', category: 'Backend', level: 'Intermediate' },
  // Cloud & Infrastructure
  { name: 'AWS', category: 'Cloud', level: 'Advanced' },
  { name: 'Google Cloud', category: 'Cloud', level: 'Advanced' },
  { name: 'DigitalOcean', category: 'Cloud', level: 'Advanced' },
  { name: 'GoDaddy', category: 'Cloud', level: 'Advanced' },
  { name: 'Docker', category: 'Cloud', level: 'Expert' },
  { name: 'Kubernetes', category: 'Cloud', level: 'Advanced' },
  // AI & Machine Learning
  { name: 'LLMs', category: 'AI', level: 'Advanced' },
  { name: 'RAG', category: 'AI', level: 'Advanced' },
  { name: 'Prompt Engineering', category: 'AI', level: 'Advanced' },
  { name: 'llama.cpp', category: 'AI', level: 'Advanced' },
  { name: 'Vector Embeddings', category: 'AI', level: 'Advanced' },
  { name: 'GPU Servers', category: 'AI', level: 'Advanced' },
  // DevOps & Database
  { name: 'CI/CD', category: 'DevOps', level: 'Advanced' },
  { name: 'Linux', category: 'DevOps', level: 'Expert' },
  { name: 'Git/GitHub Actions', category: 'DevOps', level: 'Expert' },
  { name: 'PostgreSQL', category: 'Database', level: 'Advanced' },
  { name: 'MySQL', category: 'Database', level: 'Advanced' },
]

export const experiences: Experience[] = [
  {
    id: 'kenduit',
    projectId: 'kenduit-platform',
    company: 'KENDUIT.com',
    role: 'Full Stack Developer',
    location: 'Remote (Hawaii, USA)',
    period: 'Nov 2022 – Dec 2026',
    description: [
      'Built the cart and checkout from scratch in Laravel. Integrated Stripe webhooks for server-side payment confirmation in a separate flow.',
      'Designed REST APIs and implemented booking flows and search filters.',
      'Administered Linux servers and handled production deployments across several providers, including AWS and GoDaddy.',
      'Web performance optimization and SEO.',
      'Deployment automation using Git and GitHub Actions.',
      'Custom plugin development for WordPress.',
      'Database administration with MySQL and PostgreSQL.',
      'Daily work with international clients completely in English.',
    ],
    technologies: ['JavaScript', 'TypeScript', 'Laravel', 'PHP', 'REST APIs', 'AWS', 'GoDaddy', 'Linux', 'WordPress', 'MySQL', 'PostgreSQL', 'GitHub Actions'],
    highlights: ['20+ international clients', 'Full Stack JavaScript & PHP', 'Cloud Infrastructure', 'API Development'],
  },
  {
    id: 'urbaniaplaneacion',
    projectId: 'urbaniaplaneacion-saas',
    company: 'Urbania Planeación',
    role: 'Full Stack Developer (Dual Training Program)',
    location: 'Cancún, Mexico',
    period: 'Feb 2026 – Dec 2026',
    description: [
      'Built the SaaS from scratch to organize files and track hundreds of projects.',
      'Automated document workflows in Django, cutting preparation time for budgets and schedules from days to minutes.',
      'Implementation of AI assistants using llama.cpp, RAG, and open-source models for regulation consultation.',
      'React + TypeScript interface development for file management, timelines, and project tracking.',
      'Integration with Google Cloud APIs, Google Workspace, and file storage.',
      'Optimization of deployments and infrastructure on AWS and DigitalOcean.',
    ],
    technologies: ['Python', 'Django', 'React', 'TypeScript', 'llama.cpp', 'RAG', 'Google Cloud', 'AWS', 'DigitalOcean', 'Docker'],
    highlights: ['SaaS Platform', 'AI Assistants with RAG', 'llama.cpp Integration', 'Google Cloud APIs'],
  },
  {
    id: 'fiverr',
    company: 'Fiverr',
    role: 'Freelance Python Developer',
    location: 'Remote',
    period: 'Mar 2024 – May 2025',
    description: [
      'Delivered more than nine freelance projects, mostly in Python, with an average rating of 4.5/5.',
      'Built tools to analyze data and automate financial workflows for clients.',
      'Built a Telegram bot that connected to a client’s exchange account, evaluated trading instructions against the client’s strategy, and executed the resulting trades.',
      'Built a portfolio rebalancer that bought or sold assets as their weights drifted, using the client’s risk rules to restore the target allocation.',
      'Developed websites and web applications for clients.',
      'Took on DevOps work, including containerizing and deploying applications with Docker.',
      'Communication with international clients in English and Spanish.',
    ],
    technologies: ['Python', 'Data Analysis', 'Docker', 'Telegram Bot API', 'REST APIs', 'Machine Learning'],
    highlights: ['9+ Projects Delivered', '4.5/5 Average Rating', 'Python and Data Analysis', 'Web Development and DevOps'],
  },
]

export const projects: Project[] = [
  {
    id: 'urbaniaplaneacion-saas',
    name: 'Urbania Planeación SaaS',
    description: 'A single workspace for files, budgets and schedules, with a local AI assistant that cites regulations.',
    technologies: ['Python', 'Django', 'React', 'TypeScript', 'llama.cpp', 'RAG', 'Google Cloud'],
    category: ['Full Stack', 'AI', 'Backend', 'Frontend'],
    featured: true,
  },
  {
    id: 'kenduit-platform',
    name: 'KENDUIT Platform',
    description: 'E-commerce, booking flows and WordPress for an agency serving international clients.',
    technologies: ['JavaScript', 'TypeScript', 'Laravel', 'PHP', 'AWS', 'GoDaddy', 'MySQL', 'PostgreSQL', 'WordPress', 'Stripe'],
    category: ['Full Stack', 'Backend', 'Frontend', 'Cloud'],
    link: 'https://kenduit.com',
  },
  {
    id: 'ai-legal-research',
    name: 'AI Legal Research Tool',
    description: 'Prototype: Local LLM-powered legal research assistant using llama.cpp and RAG for Mexican regulatory consultation.',
    technologies: ['Python', 'llama.cpp', 'RAG', 'Vector Embeddings', 'Docker'],
    category: ['AI', 'Backend'],
  },
  {
    id: 'portfolio-intent-driven',
    name: 'AI-Powered Adaptive Portfolio',
    description: 'The console turns questions in English or Spanish into changes you can see, from filtering projects to opening a specific demo.',
    technologies: ['React', 'TypeScript', 'Information Retrieval', 'WebGL', 'CSS'],
    category: ['Full Stack', 'Frontend', 'AI'],
  },
  {
    id: 'ocuscan',
    name: 'OcuScan',
    description: 'Research prototype with a Flutter app and a local inference service. It runs separate model pipelines for external eye and retinal images, then organizes the outputs by eye.',
    technologies: ['Flutter', 'Dart', 'Python', 'FastAPI', 'PyTorch', 'Computer Vision', 'MAHILA', 'EyeCLIP', 'RETFound'],
    category: ['AI', 'Engineering'],
    recognition: {
      label: { en: 'InnovaTecNM 2026 · 1st place, local round · Human Health Technologies', es: 'InnovaTecNM 2026 · 1.er lugar en la fase local · Tecnologías para la Salud Humana' },
      source: 'https://innova.chontalpa.tecnm.mx/croquis.php',
    },
  },
  {
    id: 'transfemoral-prosthesis',
    name: 'StepBionic',
    description: 'Above-knee prosthesis project developed at Instituto Tecnológico de Cancún for the InnovaTecNM 2024 innovation competition.',
    technologies: ['Arduino', 'MPU6050', 'Node.js', 'Socket.IO', 'Three.js'],
    category: ['Engineering'],
    recognition: {
      label: { en: 'InnovaTecNM 2024 · 1st place, Health category', es: 'InnovaTecNM 2024 · 1.er lugar en Salud' },
    },
  },
  {
    id: 'robotic-arm',
    name: 'Vidaxi Bot',
    description: 'Robotic arm designed for InnovaTecNM 2025. During the competition, the system used camera data to calculate how the arm should move to grasp different objects and avoid obstacles.',
    technologies: ['Python', 'OpenCV', 'NumPy', 'dlib', 'Computer Vision'],
    category: ['AI', 'Engineering'],
    repository: 'https://github.com/darkem156/brazo/blob/main/main.py',
    recognition: {
      label: { en: 'InnovaTecNM 2025 · 3rd place, Electrical and Electronics Industry', es: 'InnovaTecNM 2025 · 3.er lugar en Industria Eléctrica y Electrónica' },
    },
  },
]

export const contactLinks = {
  email: 'mailto:emmanuelchan809@gmail.com',
  linkedin: 'https://www.linkedin.com/in/darkem',
  github: 'https://github.com/darkem156',
}

export type ContactChannel = keyof typeof contactLinks

export const education = {
  institution: 'Instituto Tecnológico de Cancún',
  degree: { es: 'Ingeniería en Sistemas Computacionales', en: 'Computer Systems Engineering' },
  status: { es: 'Fin de estudios en diciembre de 2026 · Titulación pendiente', en: 'Coursework completion in December 2026 · Degree conferral pending' },
  gpa: '92.7/100',
  location: 'Cancún, Q. Roo',
  years: '2022 – 2026',
  achievements: [
    '1st place – Health Category, InnovaTecNM 2026',
    '1st place – Health Category, InnovaTecNM 2024',
    '3rd place – Electrical Category, InnovaTecNM 2025',
  ],
}
