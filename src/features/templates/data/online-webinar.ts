import { EventTemplate } from "../schema";
import { EventMode, TaskPriority, VendorServiceType, BudgetCategory } from "@prisma/client";

export const onlineWebinarTemplate: EventTemplate = {
  slug: "online-webinar",
  name: "Online Webinar & Virtual Masterclass",
  categorySlug: "online-hybrid",
  defaultMode: EventMode.ONLINE,
  shortDescription: "A turnkey virtual webinar blueprint focusing on streaming tech, slide decks, attendee registration, and live Q&A.",
  suggestedAbout: "An interactive online seminar and masterclass delivered over video conference. Learn directly from specialists, ask questions live, and receive digital resources.",
  suggestedExpectedAttendees: {
    min: 100,
    max: 1000,
  },
  tasks: [
    { title: "Define webinar topic, learning objectives, and abstract", priority: TaskPriority.HIGH, daysBeforeEvent: 30, description: "Outline key takeaways and confirm presenter bios." },
    { title: "Configure virtual video conference room and webinar settings", priority: TaskPriority.HIGH, daysBeforeEvent: 25, description: "Set up high-capacity streaming room, enable waiting room, and disable attendee unmuting." },
    { title: "Create and publish online webinar registration page", priority: TaskPriority.HIGH, daysBeforeEvent: 21, description: "Build registration form to capture attendee emails, job roles, and questions." },
    { title: "Design webinar promotional graphics and social posts", priority: TaskPriority.MEDIUM, daysBeforeEvent: 18, description: "Prepare slide banners, LinkedIn promo images, and email announcement banners." },
    { title: "Launch attendee email invitations and reminder sequence", priority: TaskPriority.HIGH, daysBeforeEvent: 14, description: "Send invitation broadcasts to subscriber mailing lists." },
    { title: "Review presenter slide decks and interactive polls", priority: TaskPriority.HIGH, daysBeforeEvent: 7, description: "Ensure legible typography, high-res diagrams, and configure live poll questions." },
    { title: "Conduct virtual audio, webcam, and lighting tech check", priority: TaskPriority.HIGH, daysBeforeEvent: 3, description: "Test presenter microphone quality, studio lighting, screen sharing, and backup internet line." },
    { title: "Send 24-hour reminder with join access link", priority: TaskPriority.HIGH, daysBeforeEvent: 1, description: "Automated email reminder with calendar invite file and system requirements." },
    { title: "Pre-session green room briefing with presenters", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Join 30 minutes early to check presenter microphones and assign co-host privileges." },
    { title: "Live Webinar: Deliver keynote presentation and monitor chat", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Broadcast live, moderate attendee questions, and launch audience polls." },
    { title: "Facilitate live Q&A and wrap up session", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Curate top attendee questions, share resource links, and thank attendees." },
    { title: "Process webinar recording and export attendee analytics", priority: TaskPriority.MEDIUM, daysBeforeEvent: 0, description: "Trim pre-session banter, generate video link, and review registration logs." },
    { title: "Send follow-up email with recording and slide deck", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Distribute replay link, presentation PDF, and satisfaction feedback survey." },
  ],
  vendorTypes: [
    VendorServiceType.EQUIPMENT,
    VendorServiceType.PRINTING,
    VendorServiceType.OTHER,
  ],
  budgetSplit: [
    { category: BudgetCategory.MARKETING, percentage: 45 },
    { category: BudgetCategory.STAFF, percentage: 35 },
    { category: BudgetCategory.OTHER, percentage: 20 },
  ],
  scheduleSkeleton: [
    { title: "Virtual Waiting Room & Pre-Show Music", startOffsetMinutes: 0, durationMinutes: 10, description: "Attendees join, view house rules slide, and hear warm-up audio." },
    { title: "Welcome, Housekeeping & Host Introduction", startOffsetMinutes: 10, durationMinutes: 10, description: "Introduce topic, speakers, and explain how to use the Q&A panel." },
    { title: "Main Masterclass Presentation", startOffsetMinutes: 20, durationMinutes: 45, description: "Core presentation, screen sharing, and slide walkthrough." },
    { title: "Interactive Audience Polls & Discussion", startOffsetMinutes: 65, durationMinutes: 15, description: "Launch interactive quiz questions and discuss live results." },
    { title: "Moderated Live Q&A Session", startOffsetMinutes: 80, durationMinutes: 25, description: "Presenters answer upvoted questions from the audience." },
    { title: "Wrap-up, Resource Sharing & Sign-off", startOffsetMinutes: 105, durationMinutes: 15, description: "Announce next events, share slide download link, and close broadcast." },
  ],
  formTemplateIds: ["basic_registration"],
  whatYouGetSummary: [
    "13 virtual-first tasks covering streaming room config, tech rehearsals, and replay distribution",
    "Digital-focused budget split eliminating physical venue costs in favor of marketing and production",
    "Tailored supplier categories strictly for digital broadcasting, AV equipment, and marketing",
    "Attendee registration form ready to collect attendee emails and pre-submitted questions",
    "Crisp 2-hour online webinar schedule skeleton from waiting room to live Q&A",
  ],
};
