// ============================================================
// Core Types — Adaptive Portfolio Architecture
// Three independent layers: Intent → Navigation → Presentation
// ============================================================

// --- Layer 1: Semantic Intent Engine ---
export type IntentCategory =
  | 'explore_experience'
  | 'explore_projects'
  | 'explore_skills'
  | 'compare_projects'
  | 'understand_ai_experience'
  | 'view_architecture'
  | 'contact'
  | 'general'

export interface IntentResult {
  category: IntentCategory
  focus?: string
  filters?: {
    technologies?: string[]
    categories?: string[]
    period?: string
  }
  confidence: number
}

// --- Layer 2: Navigation Engine ---
export type NavigationAction =
  | { type: 'SCROLL_TO'; section: string }
  | { type: 'HIGHLIGHT_SKILLS'; skills: string[] }
  | { type: 'FILTER_PROJECTS'; filters: ProjectFilter }
  | { type: 'REORDER_EXPERIENCE'; order: string[] }
  | { type: 'EXPAND_CARD'; cardId: string; kind: 'project' | 'experience' }
  | { type: 'FOCUS_MODE'; mode: PresentationMode }
  | { type: 'RESET' }

export interface ProjectFilter {
  technologies?: string[]
  categories?: string[]
  minYear?: number
  maxYear?: number
}

// --- Layer 3: Presentation Engine ---
export type PresentationMode =
  | 'default'
  | 'focus'
  | 'ranking'
  | 'comparison'
  | 'timeline'
  | 'project_list'
  | 'technology_overview'
  | 'experience_overview'
  | 'skills_map'
  | 'recommendation'

export interface PresentationContext {
  mode: PresentationMode
  title?: string
  summary?: string
  items?: PresentationItem[]
  metadata?: Record<string, unknown>
}

export interface PresentationItem {
  id: string
  type: 'project' | 'experience' | 'skill' | 'technology'
  relevance: number
  content: unknown
}

// --- Data Models ---
export type FocusArea = 'AI' | 'Backend' | 'Cloud' | 'Frontend' | 'Full Stack' | null

export interface Skill {
  name: string
  category: 'Frontend' | 'Backend' | 'Cloud' | 'AI' | 'DevOps' | 'Database' | 'Other'
  level: 'Expert' | 'Advanced' | 'Intermediate'
}

export interface Experience {
  projectId?: string
  id: string
  company: string
  role: string
  location: string
  period: string
  description: string[]
  technologies: string[]
  highlights?: string[]
}

export interface Project {
  id: string
  name: string
  description: string
  technologies: string[]
  category: string[]
  recognition?: { label: { en: string; es: string }; source?: string }
  repository?: string
  link?: string
  image?: string
  /** Featured projects occupy a wider cell in the bento grid */
  featured?: boolean
}

// --- State Management ---
export interface PortfolioState {
  focus: FocusArea
  prioritySkills: string[]
  priorityProjects: string[]
  priorityExperience: string[]
  currentSection: string
  layoutMode: 'default' | 'focused'
  filteredProjects: Project[]
  expandedProject: string | null
  expandedExperience: string | null
  isSearching: boolean
  searchQuery: string
}

export interface LanguageContextType {
  language: 'en' | 'es'
  setLanguage: (lang: 'en' | 'es') => void
  t: (key: string) => string
}
