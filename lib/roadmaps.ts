import type { GroqCareerGuidance } from "@/lib/groq";
type PlanTemplate = {
  id: string;
  title: string;
  description: string;
  targetRole: string;
  estimatedMonths: string;
  marketDemand: string;
  milestones: {
    id: string;
    stage: "BASELINE" | "SKILL_GAP" | "RECOMMENDED" | "CAPSTONE" | "TARGET";
    title: string;
    description: string;
    skills: string[];
    resources: string[];
  }[];
};
export const CAREER_PATHWAYS: Record<string, PlanTemplate> = {
  fullstack: {
    id: "fullstack",
    title: "Full-Stack Software Engineer",
    description:
      "From client-side UI to database modeling, authentication security, and scalable cloud deployment.",
    targetRole: "Full-Stack Engineer (React + Next.js + PostgreSQL)",
    estimatedMonths: "3 - 5 Months",
    marketDemand: "No labor-market estimate",
    milestones: [
      {
        id: "m-1",
        stage: "BASELINE",
        title: "1. Core Frontend Fundamentals",
        description:
          "Semantic HTML5, CSS Grid/Flexbox, JavaScript ES6+ (Promises, async/await, closures), and Git version control.",
        skills: ["HTML5", "CSS3", "JavaScript ES6", "Git"],
        resources: ["MDN Web Docs", "Modern JS Handbook"],
      },
      {
        id: "m-2",
        stage: "SKILL_GAP",
        title: "2. React Architecture & Next.js App Router",
        description:
          "Component composition, custom hooks, Server Components (RSC), Streaming SSR, and routing patterns.",
        skills: [
          "React 19",
          "Next.js App Router",
          "TypeScript",
          "Tailwind CSS",
        ],
        resources: ["Next.js Documentation", "React Reconciliation Deep Dive"],
      },
      {
        id: "m-3",
        stage: "SKILL_GAP",
        title: "3. Database Modeling & Backend APIs",
        description:
          "PostgreSQL relational schemas, Prisma ORM queries, JWT cookie authentication, and REST/Server Action endpoints.",
        skills: [
          "PostgreSQL",
          "Prisma ORM",
          "NextAuth / Jose JWT",
          "Zod Validation",
        ],
        resources: ["PostgreSQL Indexing Guide", "Prisma Schema Modeling"],
      },
      {
        id: "m-4",
        stage: "RECOMMENDED",
        title: "4. State Management & API Performance",
        description:
          "Zustand state store, TanStack Query (React Query) caching, optimistic UI updates, and Core Web Vitals profiling.",
        skills: ["Zustand", "TanStack Query", "Web Vitals", "Lighthouse"],
        resources: ["Frontend Performance Playbook", "Optimistic Mutations"],
      },
      {
        id: "m-5",
        stage: "CAPSTONE",
        title: "5. Production Capstone & Peer Review",
        description:
          "Build, test, and deploy a production SaaS application with user authentication, database persistence, and a peer code review session.",
        skills: ["Vercel CI/CD", "Docker", "Jest / Playwright"],
        resources: ["Production Deployment Checklist"],
      },
      {
        id: "m-6",
        stage: "TARGET",
        title: "Target Role: Full-Stack Engineer",
        description:
          "Ready for technical portfolio evaluations, take-home challenges, and system design interviews.",
        skills: ["System Design", "Technical Interviews", "Portfolio Projects"],
        resources: ["System Design Primer", "Mock Interview Rubric"],
      },
    ],
  },
  aiml: {
    id: "aiml",
    title: "AI & Machine Learning Engineer",
    description:
      "Master modern Python, deep learning with PyTorch, vector databases, and RAG application deployment.",
    targetRole: "Applied Machine Learning Engineer",
    estimatedMonths: "4 - 6 Months",
    marketDemand: "No labor-market estimate",
    milestones: [
      {
        id: "m-ai-1",
        stage: "BASELINE",
        title: "1. Python Foundations & Mathematics",
        description:
          "Object-oriented Python, Linear Algebra, Multivariable Calculus, and Probability basics.",
        skills: ["Python", "NumPy", "Pandas", "Linear Algebra"],
        resources: ["3Blue1Brown Linear Algebra", "Python for Data Analysis"],
      },
      {
        id: "m-ai-2",
        stage: "SKILL_GAP",
        title: "2. Deep Learning with PyTorch",
        description:
          "Building neural networks, backpropagation, CNNs for computer vision, and Transformer architectures.",
        skills: ["PyTorch", "Transformers", "Hugging Face", "CUDA"],
        resources: ["PyTorch Official Tutorials", "Attention Is All You Need"],
      },
      {
        id: "m-ai-3",
        stage: "RECOMMENDED",
        title: "3. RAG Architecture & Vector DBs",
        description:
          "Document chunking strategies, embeddings, ChromaDB / Pinecone, and LLM orchestration with LangChain.",
        skills: ["LangChain", "Vector DB", "Embeddings", "FastAPI"],
        resources: ["RAG Engineering Playbook"],
      },
      {
        id: "m-ai-4",
        stage: "CAPSTONE",
        title: "4. Production ML Deployment (MLOps)",
        description:
          "Containerize ML APIs using Docker, optimize inference latency with ONNX, and deploy scalable endpoints.",
        skills: ["Docker", "FastAPI", "ONNX", "MLflow"],
        resources: ["Full Stack Deep Learning Course"],
      },
      {
        id: "m-ai-5",
        stage: "TARGET",
        title: "Target Role: AI / ML Engineer",
        description:
          "Equipped to develop enterprise LLM applications, model fine-tuning pipelines, and data systems.",
        skills: ["Model Fine-tuning", "Evaluation Benchmarks"],
        resources: ["ML Interview Guide"],
      },
    ],
  },
  uiux: {
    id: "uiux",
    title: "Product Designer & Design Systems",
    description:
      "From user research and Figma component architecture to design tokens, wireframing, and design-dev handoff.",
    targetRole: "Product Designer (UI/UX & Design Systems)",
    estimatedMonths: "3 - 4 Months",
    marketDemand: "No labor-market estimate",
    milestones: [
      {
        id: "m-ui-1",
        stage: "BASELINE",
        title: "1. Visual & Interaction Design Basics",
        description:
          "Color theory, typography scale, visual hierarchy, and basic wireframing in Figma.",
        skills: ["Figma Basics", "Typography", "Color Theory", "Grid Layouts"],
        resources: ["Refactoring UI", "Material Design Guidelines"],
      },
      {
        id: "m-ui-2",
        stage: "SKILL_GAP",
        title: "2. Scalable Design Systems & Tokens",
        description:
          "Auto-layout components, variant properties, multi-mode variables (light/dark theme), and token naming schemas.",
        skills: [
          "Design Tokens",
          "Auto Layout",
          "Component Sets",
          "Figma Variables",
        ],
        resources: ["Design Systems Handbook", "Figma Auto Layout Deep Dive"],
      },
      {
        id: "m-ui-3",
        stage: "RECOMMENDED",
        title: "3. User Research & Usability Testing",
        description:
          "Conducting user interviews, journey mapping, low-to-high fidelity interactive prototyping, and usability audits.",
        skills: [
          "User Research",
          "Usability Testing",
          "Prototyping",
          "WCAG Accessibility",
        ],
        resources: ["Don't Make Me Think", "UX Research Field Guide"],
      },
      {
        id: "m-ui-4",
        stage: "CAPSTONE",
        title: "4. End-to-End Case Study Portfolio",
        description:
          "Publish 2 in-depth case studies solving a real-world problem with verified peer mentor feedback.",
        skills: ["Portfolio Case Studies", "Design Presentation"],
        resources: ["Case Study Framework"],
      },
      {
        id: "m-ui-5",
        stage: "TARGET",
        title: "Target Role: Product Designer",
        description:
          "Ready for product design critiques, whiteboard design challenges, and portfolio reviews.",
        skills: ["Design Critique", "Portfolio Review"],
        resources: ["Product Design Interview Handbook"],
      },
    ],
  },
};
export function templateGuidance(key: string): GroqCareerGuidance | null {
  const value = CAREER_PATHWAYS[key];
  return value
    ? {
        targetRole: value.title,
        careerSummary: value.description,
        estimatedMonths: value.estimatedMonths,
        marketDemand: value.marketDemand,
        keySkillGaps: [],
        milestones: value.milestones,
        capstoneProjectIdea: {
          title: "Build a project using your chosen skills",
          description:
            "Choose a real project and agree on deliverables with your mentor.",
          deliverables: [
            "Working project",
            "Documentation",
            "Review with a mentor",
          ],
        },
      }
    : null;
}
