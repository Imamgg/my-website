export interface Certificate {
  title: string;
  issuer: string;
  date: string;
  image: string;
  credential?: string;
}

export const certificates: Certificate[] = [
  {
    title: "Memulai Pemrograman dengan Python",
    issuer: "Dicoding Indonesia",
    date: "2024",
    image: "/assets/certificates/cert1.png",
    credential: "",
  },
  {
    title: "Belajar Dasar Visualisasi Data",
    issuer: "Dicoding Indonesia",
    date: "2024",
    image: "/assets/certificates/cert2.png",
    credential: "",
  },
  {
    title: "Belajar Dasar AI",
    issuer: "Dicoding Indonesia",
    date: "2024",
    image: "/assets/certificates/cert3.png",
    credential: "",
  },
  {
    title: "Participant Study Jam x Bootcamp 2023",
    issuer: "Google Developer Student Clubs",
    date: "2023",
    image: "/assets/certificates/cert4.png",
    credential: "",
  },
  {
    title:
      'Committee at Fullstack Study Jam 2026: "From Interface to Infrastructure"',
    issuer: "Google Developer Groups On Campus",
    date: "2026",
    image: "/assets/certificates/cert5.png",
    credential: "",
  },
  {
    title:
      'Peserta Tech Talk "Transforming Education Through AI: Innovation and Collaboration for a Digital Future"',
    issuer: "Google Developer Groups On Campus",
    date: "2024",
    image: "/assets/certificates/cert6.png",
    credential: "",
  },
  {
    title: "Networking Devices and Basic Configuration",
    issuer: "Cisco Networking Academy",
    date: "2026",
    image: "/assets/certificates/cert7.png",
    credential: "",
  },
  {
    title: "CCNA: Switching, Routing, and Wireless Essentials",
    issuer: "Cisco Networking Academy",
    date: "2025",
    image: "/assets/certificates/cert8.png",
    credential: "",
  },
  {
    title: "Linux System Administration",
    issuer: "Btech Academy",
    date: "2026",
    image: "/assets/certificates/cert9.png",
    credential: "",
  },
  {
    title: "Docker Fundamental",
    issuer: "Btech Academy",
    date: "2026",
    image: "/assets/certificates/cert10.png",
    credential: "",
  },
  {
    title: "Automation with Ansible",
    issuer: "Btech Academy",
    date: "",
    image: "/assets/certificates/cert11.png",
    credential: "",
  },
  {
    title: "CCNA: Switching, Routing, and Wireless Essentials",
    issuer: "Cisco Networking Academy",
    date: "2025",
    image: "/assets/certificates/cert12.png",
    credential: "",
  },
  {
    title: "Networking Devices and Initial Configuration",
    issuer: "Cisco Networking Academy",
    date: "2026",
    image: "/assets/certificates/cert13.png",
    credential: "",
  },
  {
    title: "Networking Essentials",
    issuer: "Cisco Networking Academy",
    date: "2025",
    image: "/assets/certificates/cert14.png",
    credential: "",
  },
  {
    title: "Python Essentials 1",
    issuer: "Cisco Networking Academy",
    date: "2023",
    image: "/assets/certificates/cert15.png",
    credential: "",
  },
];

// Curated 10-item selection for the home page Visual Gallery (diverse issuers, no duplicates)
const curatedGalleryImages = new Set([
  "/assets/certificates/cert5.png",
  "/assets/certificates/cert9.png",
  "/assets/certificates/cert10.png",
  "/assets/certificates/cert11.png",
  "/assets/certificates/cert8.png",
  "/assets/certificates/cert7.png",
  "/assets/certificates/cert14.png",
  "/assets/certificates/cert3.png",
  "/assets/certificates/cert1.png",
  "/assets/certificates/cert4.png",
]);

export const galleryCertificates: Certificate[] = certificates.filter((cert) =>
  curatedGalleryImages.has(cert.image)
);
