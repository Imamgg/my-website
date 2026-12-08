export interface ExperienceItem {
  role: string;
  organization: string;
  date: string;
  description: string;
  tags: string[];
}

export const experiences: ExperienceItem[] = [
  {
    role: "Lab Admin",
    organization: "Wargalab TIF UTM",
    date: "2025 — Present",
    description:
      "Managing lab facilities, maintaining equipment, and handling all administrative duties related to lab operations.",
    tags: ["Lab Operations", "Infrastructure", "Maintenance", "Administration"],
  },
  {
    role: "Practicum Assistant",
    organization: "Wargalab TIF UTM — Web Programming",
    date: "Mar 2025 — Jun 2025",
    description:
      "Practicum Assistant for Web Programming Fundamentals. Assisted students in understanding core web programming concepts, including HTML, CSS, JavaScript, Bootstrap, and jQuery. Provided hands-on guidance for weekly practical sessions and assignments.",
    tags: ["HTML", "CSS", "JavaScript", "Bootstrap", "jQuery"],
  },
  {
    role: "Staff Litbang",
    organization: "UKMFT-ITC",
    date: "Feb 2025 — Aug 2025",
    description:
      "Responsible for enhancing the quality and competence of UKMFT-ITC members in technology through research and development initiatives. Organized training and workshops to prepare members for innovation and changes in the tech world.",
    tags: ["Research & Dev", "Workshops", "Tech Training", "Innovation"],
  },
  {
    role: "Practicum Assistant",
    organization: "Wargalab TIF UTM — IT Fundamentals",
    date: "Sep 2024 — Dec 2024",
    description:
      "Practicum Assistant for Introduction to Information Technology. Assisted students in understanding the fundamental concepts of Information Technology and provided hands-on practice with weekly lecture materials.",
    tags: ["IT Fundamentals", "Mentoring", "Hands-on Labs"],
  },
  {
    role: "Training Division",
    organization: "Wargalab TIF UTM",
    date: "Jul 2024 — Present",
    description:
      "Member of the Wargalab TIF Training division, an informatics engineering student association, which focuses on the development and delivery of practical training programs in the field of technology and informatics.",
    tags: ["Curriculum", "Technical Training", "Community"],
  },
];
