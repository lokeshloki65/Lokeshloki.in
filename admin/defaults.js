// Default portfolio baseline for Admin Studio (mirrors current live index.html 1:1)
// Used for preview before seeding and for the 1-Click "Seed Current Portfolio to Firebase" action.

export const ADMIN_EMAIL = "lokesh152005@gmail.com";
export const CLOUDINARY_CLOUD_NAME = "dk7tldvvb";

export const DEFAULT_SITE = {
  brand: {
    firstName: "Lokesh",
    lastName: "M",
    tagline: "B.Tech AI & DS · Web & UI/UX",
    footerBio: "Final-year B.Tech AI & Data Science fresher — Web, UI/UX, Full-Stack & AI builder from Vellore, Tamil Nadu, India.",
    copyright: "Lokesh M. Crafted with precision & care."
  },

  hero: {
    firstName: "Lokesh",
    lastName: "M",
    roles: [
      { label: "Aspiring UI/UX Developer", main: "UI/UX", accent: "DEVELOPER" },
      { label: "AI & Full-Stack Builder", main: "AI &", accent: "FULL-STACK" },
      { label: "Web Developer · Fresher", main: "WEB", accent: "DEVELOPER" },
      { label: "Software Developer · Fresher", main: "SOFTWARE", accent: "DEVELOPER" }
    ],
    roleTail: "Building fast, real-world web & AI products.",
    lede: "Final-year B.Tech AI & Data Science student & fresher engineer — AI & ML Intern at NIT Tiruchirappalli (TCS Foundation) and First Prize winner at NIT AI for ALL Ideathon 2026. Crafting intuitive user interfaces, full-stack web apps, and practical AI solutions.",
    resumeUrl: "RESUME.pdf",
    photoUrl: "",
    metrics: [
      { value: 65, suffix: "+", label: "Projects Built", sub: "Web, UI/UX & AI apps" },
      { value: 10, suffix: "+", label: "Certifications", sub: "Oracle, NIT & Hackathons" },
      { value: 3, suffix: "+", label: "Years Building", sub: "Hands-on production craft" },
      { value: 5, suffix: "", label: "Clients Served", sub: "Including UK delivery" }
    ]
  },

  about: {
    kicker: "About",
    titleMain: "Background &",
    titleAccent: "engineering focus",
    lede: "From Vellore to NIT Tiruchirappalli — designing clean interfaces and building AI systems that solve real problems.",
    quote: "Building scalable, real-world AI applications with a strong focus on clean UI, performance, and measurable impact.",
    paragraphs: [
      "I'm Lokesh M from Vellore, a passionate Final-year B.Tech student in AI & Data Science. I've worked as an AI & ML Intern at NIT Tiruchirappalli (TCS Foundation), building real-world AI agriculture solutions, and delivered a UK client project worth ₹40,000.",
      "I also organized FutureAI Global Hackathon, bringing together 350+ participants and judges from Google, Amazon, Meta & AWS. I specialize in AI & Full-Stack Development, Web Development, and UI/UX Design — building scalable, real-world web and AI applications with a strong focus on clean UI, performance, and measurable impact."
    ],
    photoUrl: ""
  },

  contact: {
    titleMain: "Looking to hire a fresher engineer?",
    titleAccent: "Let's connect.",
    lede: "Final-year B.Tech AI & Data Science fresher eager to contribute from day one — open to software development, web engineering, UI/UX, AI/ML, and exciting entry-level tech opportunities.",
    email: "Lokesh@lokeshloki.in",
    phoneDisplay: "+91 96558 65777",
    phoneRaw: "919655865777",
    location: "Vellore, Tamil Nadu, India",
    github: "https://github.com/lokeshloki65",
    linkedin: "https://linkedin.com/in/lokesh-m-265b832b3",
    linkedinLabel: "linkedin.com/in/lokesh-m",
    instagram: "https://instagram.com/lovely_loki._65",
    formspreeUrl: "https://formspree.io/f/xnjaveww"
  },

  achievements: {
    items: [
      {
        id: "ach-nit",
        variant: "feature",
        tag: "National First Place · NIT Trichy · Feb 2026",
        metricNumber: "1st",
        metricColor: "gold",
        metricUnit: "Prize · National Ideathon",
        title: "First Prize — AI for ALL National Ideathon 2026",
        description: "Won First Prize at the National Level One-Day Ideathon conducted at NIT Tiruchirappalli in collaboration with TCS Foundation. Designed and presented a Smart Agriculture AI solution that placed first among teams from top engineering institutions across India, directly leading to an AI/ML internship selection.",
        linkLabel: "View LinkedIn post",
        linkUrl: "https://www.linkedin.com/feed/update/urn:li:activity:7424759789999575040/",
        link2Label: "",
        link2Url: "",
        showcaseType: "cert",
        certId: "cert-nit-ideathon-2026",
        certThumb: "image/optimized/certs/nit-ideathon-2026-480.webp",
        certCaption: "Inspect NIT Trichy Certificate",
        scopeKicker: "",
        scopeDomain: "",
        scopeItems: []
      },
      {
        id: "ach-propcare",
        variant: "client",
        tag: "International Client · UK",
        metricNumber: "₹40K",
        metricColor: "teal",
        metricUnit: "Project value · UK client",
        title: "End-to-End Digital Growth Delivery for PropCare NW (UK)",
        description: "Delivered a complete digital growth package for PropCare NW, a property maintenance company in the United Kingdom — covering full Website Design, Custom Domain setup, Technical SEO, Lead Generation, and Google Ads Management. Project value: ₹40,000. Built and launched their online presence from scratch into a live lead-generating storefront.",
        linkLabel: "Visit propcarenw.co.uk",
        linkUrl: "https://propcarenw.co.uk",
        link2Label: "Read LinkedIn announcement",
        link2Url: "https://www.linkedin.com/posts/lokesh-m-265b832b3_webdevelopment-internationalclient-websitelaunch-activity-7460903351749099520-m4qt",
        showcaseType: "scope",
        certId: "",
        certThumb: "",
        certCaption: "",
        scopeKicker: "Delivered Scope",
        scopeDomain: "propcarenw.co.uk",
        scopeItems: [
          "Website Design & Responsive UI",
          "Technical SEO & Indexing",
          "Google Ads Management",
          "Custom Domain & Lead Generation"
        ]
      },
      {
        id: "ach-futureai",
        variant: "community",
        tag: "Global Hackathon · Manager & Organizer",
        metricNumber: "350+",
        metricColor: "azure",
        metricUnit: "Participants coordinated",
        title: "FutureAI Global Hackathon — Event Operations & Judging",
        description: "Served as Manager at a global-level hackathon organization. Attracted, vetted, and coordinated 350+ participants across multi-track schedules and international time zones, hosting industry judges from Google, Meta, Amazon, AWS, and leading technology enterprises.",
        linkLabel: "Visit futureai.lokeshloki.in",
        linkUrl: "https://futureai.lokeshloki.in",
        link2Label: "",
        link2Url: "",
        showcaseType: "judges",
        certId: "",
        certThumb: "",
        certCaption: "",
        scopeKicker: "",
        scopeDomain: "",
        scopeItems: []
      }
    ]
  },

  experience: {
    items: [
      {
        id: "exp-nit-trichy",
        kind: "experience",
        isCurrent: true,
        year: "2026",
        period: "MAY 2026 – Present",
        sub: "Applied AI Research · NIT Tiruchirappalli",
        shortTitle: "AI & ML Intern",
        shortOrg: "NIT Trichy · TCS Foundation",
        typeLabel: "Current Role",
        tag: "Offline Internship AT ( NIT )",
        tagTone: "accent",
        icon: "brain",
        role: "Artificial Intelligence & Machine Learning Intern",
        org: "TCS Foundation (in collaboration with NIT Tiruchirappalli)",
        description: "Selected through the AI for ALL Ideathon conducted by NIT in collaboration with TCS Foundation. Working on Artificial Intelligence and Machine Learning solutions focused on real-world agricultural problem solving, AI model development, and applied research.",
        highlights: ["Applied AI & ML", "AgriTech Research", "NIT × TCS Foundation"]
      },
      {
        id: "edu-btech-aids",
        kind: "education",
        isCurrent: false,
        year: "2023",
        period: "2023 – 2027",
        sub: "Undergraduate Degree · B.Tech AI & DS",
        shortTitle: "B.Tech AI & DS",
        shortOrg: "Undergraduate · Engineering",
        typeLabel: "Education",
        tag: "Undergraduate Degree",
        tagTone: "default",
        icon: "graduation-cap",
        role: "B.Tech in Artificial Intelligence & Data Science",
        org: "Shree Venkateshwara Hi-Tech Engineering College",
        description: "Focusing on machine learning, data structures, applied AI systems, and full-stack web engineering while maintaining a strong academic record.",
        highlights: ["Machine Learning", "Data Structures", "Full-Stack Web Systems"]
      },
      {
        id: "exp-codtech",
        kind: "experience",
        isCurrent: false,
        year: "2025",
        period: "June 2025 – July 2025",
        sub: "Industry Internship · Web Engineering",
        shortTitle: "Web Dev Intern",
        shortOrg: "CodeTech-IT Solution",
        typeLabel: "Experience",
        tag: "Industry Internship",
        tagTone: "accent",
        icon: "code",
        role: "Web Development Intern",
        org: "CodeTech-IT Solution",
        description: "Built and maintained responsive web applications using HTML, CSS, and JavaScript, shipping UI features and collaborating via Git.",
        highlights: ["HTML · CSS · JavaScript", "Responsive UI Craft", "Git Workflows"]
      },
      {
        id: "edu-hsc",
        kind: "education",
        isCurrent: false,
        year: "2022",
        period: "2022 – 2023",
        sub: "Higher Secondary · 90% Computer Science",
        shortTitle: "HSC · 90% Score",
        shortOrg: "Computer Science Core",
        typeLabel: "Education",
        tag: "90% Score",
        tagTone: "gold",
        icon: "award",
        role: "HSC — Higher Secondary Certificate",
        org: "Sri Saraswathi Vidiyaliya Matric School",
        description: "Completed higher secondary education with a focus on computer science, scoring 90%.",
        highlights: ["Computer Science", "90% Academic Score", "STEM Foundation"]
      }
    ]
  },

  projects: {
    items: [
      {
        id: "proj-ai-agro",
        title: "AI-Agro",
        category: "ai",
        categoryLabel: "AI & ML",
        subtitle: "Smart Agriculture",
        tint: "#0b8a72",
        description: "Smart AI agriculture system providing crop suggestions, plant disease detection, and real-time weather reports for farmers.",
        features: ["AI-driven crop suggestions", "Plant disease detection", "Real-time weather reports for farmers"],
        tags: ["Applied AI", "AgriTech", "Production Web"],
        imageUrl: "image/optimized/projects/ai-agro-anim.webp?v=4",
        liveUrl: "https://ai-agro-assistant-1.onrender.com/",
        githubUrl: ""
      },
      {
        id: "proj-sv-academy",
        title: "SV Academy",
        category: "web",
        categoryLabel: "Web App",
        subtitle: "Academic Portal",
        tint: "#2563eb",
        description: "Official academic portal managing student admissions, gallery, and digital notices for a smart campus experience.",
        features: ["Student admissions management", "Campus gallery", "Digital notice board"],
        tags: ["Web Portal", "EdTech"],
        imageUrl: "image/optimized/projects/sv-academy-anim.webp?v=4",
        liveUrl: "https://quiz.lokeshloki.in/",
        githubUrl: ""
      },
      {
        id: "proj-medicine-tracker",
        title: "Medicine Tracker",
        category: "web",
        categoryLabel: "Web App",
        subtitle: "HealthTech",
        tint: "#e11d48",
        description: "Digital health assistant to track prescriptions, configure pill reminders, and manage medical inventory efficiently.",
        features: ["Prescription tracking", "Configurable pill reminders", "Medical inventory management"],
        tags: ["HealthTech", "UI/UX"],
        imageUrl: "image/optimized/projects/medicine-tracker-anim.webp?v=4",
        liveUrl: "",
        githubUrl: "https://github.com/lokeshloki65/medicine-tracker-"
      },
      {
        id: "proj-whatsapp-clone",
        title: "WhatsApp Clone — Real-Time Chat",
        category: "web",
        categoryLabel: "Web App",
        subtitle: "Real-Time Messaging",
        tint: "#059669",
        description: "Full-featured real-time chat app built with Flask & Firebase supporting messaging, status stories, call history, file sharing, dark mode, and encryption indicators.",
        features: ["Real-time messaging", "Status stories & call history", "File sharing, dark mode & encryption indicators"],
        tags: ["Flask", "Firebase"],
        imageUrl: "image/optimized/projects/whatsapp-clone-anim.webp?v=4",
        liveUrl: "",
        githubUrl: "https://github.com/lokeshloki65/whatsapp--Clone-chat-Application-"
      },
      {
        id: "proj-face-attendance",
        title: "AI Face Attendance",
        category: "ai",
        categoryLabel: "AI & Vision",
        subtitle: "Automated Biometrics",
        tint: "#4f46e5",
        description: "Automated attendance system built with Python & OpenCV to detect and verify student faces accurately in real time.",
        features: ["Real-time face detection", "Student face verification", "Automated attendance marking"],
        tags: ["Python", "OpenCV"],
        imageUrl: "image/optimized/projects/ai-face-attendance-anim.webp?v=4",
        liveUrl: "",
        githubUrl: "https://github.com/lokeshloki65/face-attendance-system"
      },
      {
        id: "proj-learnpro",
        title: "LearnPro",
        category: "web",
        categoryLabel: "Web App",
        subtitle: "E-Learning Platform",
        tint: "#d97706",
        description: "E-learning platform with Firebase Authentication, structured course progress tracking, and a responsive interface.",
        features: ["Firebase Authentication", "Structured course progress tracking", "Responsive learning interface"],
        tags: ["Firebase Auth", "EdTech"],
        imageUrl: "image/optimized/projects/learnpro-anim.webp?v=4",
        liveUrl: "",
        githubUrl: "https://github.com/lokeshloki65/e-learning-platform"
      }
    ]
  },

  skills: {
    items: [
      { id: "sk-react", name: "React", category: "frontend", tagline: "Component UI", note: "Reusable component libraries, stateful dashboards, and responsive single-page applications.", core: true, iconUrl: "image/skills/react.svg", mono: false, marqueeRow: 1 },
      { id: "sk-figma", name: "Figma", category: "frontend", tagline: "UI/UX Prototyping", note: "High-craft wireframes, design systems, component variants, and interactive UI/UX prototypes.", core: true, iconUrl: "figma:svg", mono: false, marqueeRow: 1 },
      { id: "sk-uiux", name: "UI/UX Design", category: "frontend", tagline: "Product Craft", note: "User flows, visual hierarchy, micro-interactions, and responsive cross-device ergonomics.", core: true, iconUrl: "image/skills/uiux.svg", mono: false, marqueeRow: 1 },
      { id: "sk-js", name: "JavaScript", category: "frontend", tagline: "Interactive UI", note: "Zero-bloat interactive UI state, scroll-driven animations, Canvas & modern ES architectures.", core: true, iconUrl: "image/skills/javascript.svg", mono: false, marqueeRow: 1 },
      { id: "sk-html5", name: "HTML5", category: "frontend", tagline: "Semantic Markup", note: "Accessible, semantic document architecture and SEO-first markup across every web build.", core: true, iconUrl: "image/skills/html5.svg", mono: false, marqueeRow: 1 },
      { id: "sk-css3", name: "CSS3", category: "frontend", tagline: "Design Systems", note: "Custom design systems, fluid container queries, GPU motion choreography & dark/light tokens.", core: true, iconUrl: "image/skills/css3.svg", mono: false, marqueeRow: 1 },
      { id: "sk-python", name: "Python", category: "backend", tagline: "Backend & AI", note: "Powers AI-Agro advisory pipelines, OpenCV Face Attendance, Flask apps & NIT Trichy ML work.", core: true, iconUrl: "image/skills/python.svg", mono: false, marqueeRow: 1 },
      { id: "sk-ai", name: "Artificial Intelligence", category: "ai", tagline: "Applied AI Systems", note: "Applied ML solutions for AgriTech decision support, crop diagnostics & intelligent assistants.", core: true, iconUrl: "image/skills/ai.svg", mono: false, marqueeRow: 1 },
      { id: "sk-flutter", name: "Flutter", category: "frontend", tagline: "Cross-Platform", note: "Cross-platform mobile and web interfaces built from a single reactive widget codebase.", core: false, iconUrl: "image/skills/flutter.svg", mono: false, marqueeRow: 1 },
      { id: "sk-ml", name: "Machine Learning", category: "ai", tagline: "Predictive Models", note: "Supervised models, feature pipelines, and evaluation workflows for real-world datasets.", core: false, iconUrl: "image/skills/ml.svg", mono: false, marqueeRow: 1 },
      { id: "sk-cv", name: "Computer Vision (OpenCV)", category: "ai", tagline: "Real-Time Vision", note: "Real-time face detection and automated biometric verification built with Python & OpenCV.", core: false, iconUrl: "image/skills/opencv.svg", mono: false, marqueeRow: 1 },
      { id: "sk-node", name: "Node.js", category: "backend", tagline: "Server Runtime", note: "Fast REST APIs, real-time server tooling, build automation, and full-stack JS services.", core: false, iconUrl: "image/skills/nodejs.svg", mono: false, marqueeRow: 2 },
      { id: "sk-mysql", name: "MySQL", category: "backend", tagline: "Relational DB", note: "Normalized relational schema design, structured queries, and transactional web backends.", core: false, iconUrl: "image/skills/mysql.svg", mono: false, marqueeRow: 2 },
      { id: "sk-mongo", name: "MongoDB", category: "backend", tagline: "NoSQL DB", note: "Flexible document modeling for rapid full-stack web apps and real-time data pipelines.", core: false, iconUrl: "image/skills/mongodb.svg", mono: false, marqueeRow: 2 },
      { id: "sk-firebase", name: "Firebase", category: "backend", tagline: "BaaS & Auth", note: "Authentication, Firestore real-time sync & cloud storage powering LearnPro and Chat App.", core: false, iconUrl: "image/skills/firebase.svg", mono: false, marqueeRow: 2 },
      { id: "sk-vercel", name: "Vercel", category: "cloud", tagline: "Edge Cloud", note: "Zero-downtime edge hosting, CSP headers, and global CDN performance for web platforms.", core: false, iconUrl: "image/skills/vercel.svg", mono: true, marqueeRow: 2 },
      { id: "sk-render", name: "Render", category: "cloud", tagline: "API Hosting", note: "Production deployment for Python/Flask AI web backends including AI-Agro Assistant.", core: false, iconUrl: "image/skills/render.svg", mono: true, marqueeRow: 2 },
      { id: "sk-netlify", name: "Netlify", category: "cloud", tagline: "Web Delivery", note: "Instant CI/CD static hosting, previews, and custom domain routing for client sites.", core: false, iconUrl: "image/skills/netlify.svg", mono: false, marqueeRow: 2 },
      { id: "sk-gcp", name: "GCP (Google Cloud)", category: "cloud", tagline: "Cloud Platform", note: "Cloud APIs, scalable deployment services, and production web infrastructure on GCP.", core: false, iconUrl: "image/skills/googlecloud.svg", mono: false, marqueeRow: 2 }
    ]
  },

  certifications: {
    items: [
      {
        id: "cert-nit-ideathon-2026",
        title: "AI for ALL Ideathon 2026 — First Prize",
        issuer: "NIT Trichy · TCS Foundation",
        date: "Feb 2026",
        category: "honor",
        kicker: "1st Prize · National Honor",
        kickerTone: "gold",
        summary: "Awarded First Prize at NIT Tiruchirappalli in collaboration with TCS Foundation for engineering a practical AI agricultural advisory system — directly leading to the offline AI/ML research internship.",
        imageUrl: "image/optimized/certs/nit-ideathon-2026-1600.jpg",
        thumbUrl: "image/optimized/certs/nit-ideathon-2026-480.jpg"
      },
      {
        id: "cert-oracle-apex",
        title: "Oracle APEX Cloud Developer",
        issuer: "Oracle University",
        date: "May 2025",
        category: "oracle",
        kicker: "Oracle Certified",
        kickerTone: "accent",
        summary: "",
        imageUrl: "image/optimized/certs/oracle-apex-1600.jpg",
        thumbUrl: "image/optimized/certs/oracle-apex-480.jpg"
      },
      {
        id: "cert-oracle-ai-agent-studio",
        title: "Oracle — AI Agent Studio",
        issuer: "Oracle University",
        date: "June 2025",
        category: "oracle",
        kicker: "Oracle Certified",
        kickerTone: "accent",
        summary: "",
        imageUrl: "image/optimized/certs/oracle-ai-agent-studio-1600.jpg",
        thumbUrl: "image/optimized/certs/oracle-ai-agent-studio-480.jpg"
      },
      {
        id: "cert-shridevi-national-hackathon",
        title: "National Hackathon",
        issuer: "Shridevi Institute",
        date: "Oct 2024",
        category: "hackathon",
        kicker: "National Hackathon",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/shridevi-national-hackathon-1600.jpg",
        thumbUrl: "image/optimized/certs/shridevi-national-hackathon-480.jpg"
      },
      {
        id: "cert-velammal-project-competition",
        title: "Project Competition 2K25",
        issuer: "Velammal Institute of Technology",
        date: "Aug 2025",
        category: "hackathon",
        kicker: "Project Competition",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/velammal-project-competition-1600.jpg",
        thumbUrl: "image/optimized/certs/velammal-project-competition-480.jpg"
      },
      {
        id: "cert-kongu-hackathon",
        title: "Hackathon",
        issuer: "Kongu Engineering College",
        date: "Mar 2025",
        category: "hackathon",
        kicker: "Hackathon",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/kongu-certificate-1600.jpg",
        thumbUrl: "image/optimized/certs/kongu-certificate-480.jpg"
      },
      {
        id: "cert-silicon-hackverse",
        title: "HackVerse",
        issuer: "Silicon Hack Club",
        date: "Sep 2025",
        category: "hackathon",
        kicker: "Hackathon",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/silicon-hackverse-1600.jpg",
        thumbUrl: "image/optimized/certs/silicon-hackverse-480.jpg"
      },
      {
        id: "cert-kongu-genai",
        title: "Gen-AI with Cloud",
        issuer: "Kongu Engineering College",
        date: "Oct 2024",
        category: "hackathon",
        kicker: "Cloud & Gen-AI",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/kongu-certificate-1600.jpg",
        thumbUrl: "image/optimized/certs/kongu-certificate-480.jpg"
      },
      {
        id: "cert-codtech-internship",
        title: "Web Development Internship",
        issuer: "Codtech IT Solutions (Online)",
        date: "July 2025",
        category: "honor",
        kicker: "Online Internship",
        kickerTone: "default",
        summary: "",
        imageUrl: "image/optimized/certs/codtech-internship-1600.jpg",
        thumbUrl: "image/optimized/certs/codtech-internship-480.jpg"
      }
    ]
  }
};

export const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isAdmin() {
      return request.auth != null
        && request.auth.token.email == "lokesh152005@gmail.com";
    }

    // Public portfolio real-time CMS content (read by all, write by Admin only)
    match /site_v2/{docId} {
      allow read: if docId != "settings" || isAdmin();
      allow write: if isAdmin();
    }

    // Contact form inbox (anyone can submit validated message; only Admin can read/manage)
    match /messages/{msgId} {
      allow create: if request.resource.data.name is string
        && request.resource.data.name.size() >= 2
        && request.resource.data.name.size() <= 100
        && request.resource.data.email is string
        && request.resource.data.email.size() <= 160
        && request.resource.data.message is string
        && request.resource.data.message.size() >= 5
        && request.resource.data.message.size() <= 3500;
      allow read, update, delete: if isAdmin();
    }

    // Real-time visitor analytics v2 (public telemetry writes; Admin-only reads & cleanup)
    match /analytics_v2/{docId} {
      allow read, delete: if isAdmin();
      allow create, update: if true;
    }
    match /analytics_v2/{docId}/{sub=**} {
      allow read, delete: if isAdmin();
      allow create, update: if true;
    }

    // Legacy collections (Admin-only so you can wipe old data cleanly from Settings)
    match /cms/{doc=**} { allow read, write: if isAdmin(); }
    match /analytics/{doc=**} { allow read, write: if isAdmin(); }
    match /reviews/{doc=**} { allow read, write: if isAdmin(); }
    match /skills/{doc=**} { allow read, write: if isAdmin(); }
    match /projects/{doc=**} { allow read, write: if isAdmin(); }
    match /certificates/{doc=**} { allow read, write: if isAdmin(); }
  }
}`;
