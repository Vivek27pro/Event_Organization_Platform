import { EventTemplate } from "../schema";
import { EventMode, TaskPriority, VendorServiceType, BudgetCategory } from "@prisma/client";

export const birthdayTemplate: EventTemplate = {
  slug: "birthday",
  name: "Birthday Party",
  categorySlug: "birthday",
  defaultMode: EventMode.IN_PERSON,
  shortDescription: "A festive party plan for milestone birthdays, kid birthdays, or surprise family celebrations.",
  suggestedAbout: "Join us to celebrate another great year! Enjoy tasty food, fun games, drinks, music, and cake cutting.",
  suggestedExpectedAttendees: {
    min: 30,
    max: 80,
  },
  tasks: [
    { title: "Choose birthday theme and party date", priority: TaskPriority.HIGH, daysBeforeEvent: 45, description: "Decide on color theme, casual vs formal, and pick the weekend date." },
    { title: "Book venue or party hall", priority: TaskPriority.HIGH, daysBeforeEvent: 35, description: "Reserve cafe, community clubhouse, or backyard setup." },
    { title: "Order custom birthday cake and cupcakes", priority: TaskPriority.HIGH, daysBeforeEvent: 25, description: "Select bakery flavors, theme decorations, and delivery time." },
    { title: "Book DJ or create party playlist", priority: TaskPriority.MEDIUM, daysBeforeEvent: 20, description: "Assemble favorite songs and set up portable Bluetooth speakers." },
    { title: "Plan catering or party snack menu", priority: TaskPriority.HIGH, daysBeforeEvent: 18, description: "Arrange finger foods, sliders, pizzas, punch bowls, and dietary snacks." },
    { title: "Send digital invitations and collect RSVPs", priority: TaskPriority.HIGH, daysBeforeEvent: 15, description: "Share RSVP form link to confirm headcount for food orders." },
    { title: "Purchase party decorations and balloons", priority: TaskPriority.MEDIUM, daysBeforeEvent: 10, description: "Banners, photo booth props, fairy lights, and tableware." },
    { title: "Plan party games and activities", priority: TaskPriority.LOW, daysBeforeEvent: 7, description: "Trivia, party games, or entertainer for kids." },
    { title: "Confirm cake delivery and food timings", priority: TaskPriority.HIGH, daysBeforeEvent: 3, description: "Verify caterer and bakery delivery windows." },
    { title: "Charge party speaker and camera batteries", priority: TaskPriority.MEDIUM, daysBeforeEvent: 1, description: "Double-check playlist access, cameras, and party lights." },
    { title: "Venue decoration setup and table layout", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Arrive 2 hours early to inflate balloons, arrange tables, and set up photo booth." },
    { title: "Host party, cake cutting and celebrations", priority: TaskPriority.HIGH, daysBeforeEvent: 0, description: "Welcome guests, guide games, cut cake, and distribute return gifts." },
  ],
  vendorTypes: [
    VendorServiceType.VENUE,
    VendorServiceType.CATERING,
    VendorServiceType.DECORATION,
    VendorServiceType.PHOTOGRAPHY,
    VendorServiceType.DJ_MUSIC,
  ],
  budgetSplit: [
    { category: BudgetCategory.VENUE, percentage: 25 },
    { category: BudgetCategory.FOOD, percentage: 35 },
    { category: BudgetCategory.DECORATION, percentage: 20 },
    { category: BudgetCategory.ENTERTAINMENT, percentage: 15 },
    { category: BudgetCategory.OTHER, percentage: 5 },
  ],
  scheduleSkeleton: [
    { title: "Guest Arrival & Welcome Drinks", startOffsetMinutes: 0, durationMinutes: 45, description: "Socializing, background music, and finger foods." },
    { title: "Party Games & Activities", startOffsetMinutes: 45, durationMinutes: 60, description: "Fun group games and photo booth sessions." },
    { title: "Cake Cutting & Birthday Toast", startOffsetMinutes: 105, durationMinutes: 30, description: "Sing birthday song, cut cake, and take group pictures." },
    { title: "Dinner & Refreshments", startOffsetMinutes: 135, durationMinutes: 60, description: "Buffet meal and casual conversations." },
    { title: "Music, Dancing & Goodie Bags", startOffsetMinutes: 195, durationMinutes: 45, description: "Dance floor open and thank-you gift distribution." },
  ],
  formTemplateIds: ["basic_registration"],
  whatYouGetSummary: [
    "12 practical tasks tailored for stress-free birthday planning",
    "Balanced budget split with focus on food, venue, and festive decor",
    "5 vendor categories for party halls, caterers, bakers, and DJs",
    "Pre-configured attendee registration form for easy RSVP tracking",
    "Sample 4-hour party schedule skeleton from arrival to cake cutting",
  ],
};
