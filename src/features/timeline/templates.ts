import { MilestoneTemplate, TimelineTaskTemplate } from "./types";

export const BASE_MILESTONES: MilestoneTemplate[] = [
  {
    daysBefore: 90,
    title: "3 Months Out: Vision & Foundations",
    description: "Establish core parameters, budget ceiling, and preliminary concepts.",
    baseTasks: [
      {
        title: "Define event theme and target attendee capacity",
        description: "Clarify expected headcount, target audience, and primary event objectives.",
        priority: "HIGH",
      },
      {
        title: "Establish total budget ceiling and category allocations",
        description: "Set planned budget across venue, catering, production, and marketing.",
        priority: "HIGH",
      },
      {
        title: "Shortlist potential event dates and physical venues",
        description: "Check availability, capacity limits, and pricing for candidate venues.",
        priority: "MEDIUM",
        isVenueSpecific: true,
      },
    ],
  },
  {
    daysBefore: 60,
    title: "2 Months Out: Key Bookings & Vendors",
    description: "Lock in primary location, essential suppliers, and key agreements.",
    baseTasks: [
      {
        title: "Finalize and sign primary venue contract",
        description: "Review cancellation policies, deposit milestones, and access hours.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
      {
        title: "Select and confirm core service vendors",
        description: "Collect itemized quotes, review portfolios, and pay initial vendor deposits.",
        priority: "HIGH",
      },
      {
        title: "Draft preliminary event schedule and running order",
        description: "Outline session blocks, meal breaks, speaker slots, or entertainment sets.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: 30,
    title: "1 Month Out: Registrations & Agenda",
    description: "Open attendee signups, publish agenda, and coordinate materials.",
    baseTasks: [
      {
        title: "Launch ticket sales or registration forms",
        description: "Publish registration forms, verify ticket limits, and share public links.",
        priority: "HIGH",
      },
      {
        title: "Send initial RSVP invitations and announcements",
        description: "Dispatch invitations by email and social channels to confirm early headcount.",
        priority: "HIGH",
      },
      {
        title: "Finalize speaker, entertainer, or VIP roster",
        description: "Collect bios, presentation slides, and technical rider requirements.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: 14,
    title: "2 Weeks Out: Logistics & Staffing",
    description: "Review attendance numbers, assign team roles, and lock catering counts.",
    baseTasks: [
      {
        title: "Confirm final catering headcount with suppliers",
        description: "Provide dietary restrictions, meal counts, and refreshment delivery times.",
        priority: "HIGH",
      },
      {
        title: "Brief event team and assign door check-in roles",
        description: "Appoint staff to registration desks, crowd assistance, and stage coordination.",
        priority: "HIGH",
      },
      {
        title: "Review equipment, audiovisual, and badge supplies",
        description: "Verify microphones, display screens, badges, and lanyard counts.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: 7,
    title: "1 Week Out: Final Confirmations",
    description: "Send attendee guidance, finalize running order, and reconfirm arrivals.",
    baseTasks: [
      {
        title: "Send attendee pre-event briefing and directions",
        description: "Share venue address, parking instructions, entry passes, and schedule highlights.",
        priority: "HIGH",
      },
      {
        title: "Reconfirm arrival schedule with all suppliers",
        description: "Provide vendor loading dock access times and day-of coordinator phone numbers.",
        priority: "HIGH",
      },
      {
        title: "Prepare door check-in devices and scanner apps",
        description: "Test QR scanning on staff phones and print backup attendee rosters.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: 1,
    title: "Eve of Event: Setup & Walkthrough",
    description: "Stage inspection, audiovisual soundchecks, and volunteer briefing.",
    baseTasks: [
      {
        title: "Conduct venue walkthrough and room layout check",
        description: "Verify seating arrangements, stage florals, signage, and emergency exits.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
      {
        title: "Perform audiovisual and livestream soundcheck",
        description: "Test wireless microphones, projectors, presentation clickers, and stream feeds.",
        priority: "HIGH",
      },
      {
        title: "Pack registration kits, badges, and emergency kit",
        description: "Prepare check-in tables, first aid supplies, extension cords, and chargers.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: 0,
    title: "Event Day: Execution",
    description: "Live door check-in, stage coordination, and guest hospitality.",
    baseTasks: [
      {
        title: "Open door check-in and welcome attendees",
        description: "Scan attendee QR passes, issue badges, and answer guest arrival inquiries.",
        priority: "HIGH",
      },
      {
        title: "Coordinate stage timeline and speaker transitions",
        description: "Keep sessions on time, manage question-and-answer mics, and cue announcements.",
        priority: "HIGH",
      },
      {
        title: "Oversee catering replenishment and vendor deliveries",
        description: "Ensure food service starts punctually and refreshments remain stocked.",
        priority: "MEDIUM",
      },
    ],
  },
  {
    daysBefore: -1,
    title: "Wrap-up & Debrief (1 Day After)",
    description: "Venue pack-down, final payments, and attendee thank-yous.",
    baseTasks: [
      {
        title: "Settle remaining vendor payments and invoices",
        description: "Review overtime charges, return security deposits, and log all expenses.",
        priority: "HIGH",
      },
      {
        title: "Send thank-you email and feedback survey to attendees",
        description: "Express gratitude, share event photos/recordings, and collect reviews.",
        priority: "MEDIUM",
      },
      {
        title: "Conduct team debrief and document lessons learned",
        description: "Review attendance numbers, financial surplus/deficit, and operational wins.",
        priority: "LOW",
      },
    ],
  },
];

/**
 * Category-specific bonus tasks injected into the timeline.
 */
export const CATEGORY_EXTRA_TASKS: Record<string, Record<number, TimelineTaskTemplate[]>> = {
  wedding: {
    90: [
      {
        title: "Book wedding photographer & videographer",
        description: "Confirm shot list, pre-wedding shoot date, and ceremony coverage hours.",
        priority: "HIGH",
      },
      {
        title: "Finalize wedding attire and bridal party styling",
        description: "Schedule fittings, accessories selection, and garment delivery timeline.",
        priority: "MEDIUM",
      },
    ],
    60: [
      {
        title: "Design and order wedding invitations",
        description: "Choose invitation design, print cards, and compile guest postal addresses.",
        priority: "HIGH",
      },
      {
        title: "Schedule wedding cake tasting and floral consultations",
        description: "Sample cake flavors, choose floral color palette, and confirm stage decor.",
        priority: "MEDIUM",
      },
    ],
    14: [
      {
        title: "Finalize table seating arrangements and place cards",
        description: "Assign guests to banquet tables and print seating chart easel board.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
    1: [
      {
        title: "Conduct wedding ceremony rehearsal",
        description: "Walk through bridal entrance, vows positioning, and recessional order.",
        priority: "HIGH",
      },
    ],
  },
  birthday: {
    30: [
      {
        title: "Order customized celebration cake and party favors",
        description: "Select cake flavor, dietary requirements, candle set, and guest gift bags.",
        priority: "HIGH",
      },
    ],
    14: [
      {
        title: "Finalize party games, playlist, and entertainment",
        description: "Prepare game props, party prizes, and music playlist for dance segments.",
        priority: "MEDIUM",
      },
    ],
  },
  corporate: {
    60: [
      {
        title: "Confirm keynote speaker contracts and travel accommodations",
        description: "Finalize honorariums, flight reservations, and hotel room blocks.",
        priority: "HIGH",
      },
    ],
    30: [
      {
        title: "Distribute sponsor booth floor plans and branding kits",
        description: "Provide booth dimensions, electrical power guidelines, and banner specs.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
    14: [
      {
        title: "Print attendee lanyard badges and company conference brochures",
        description: "Proof attendee name spelling, company logos, and session agenda pocket cards.",
        priority: "MEDIUM",
      },
    ],
  },
  conference: {
    60: [
      {
        title: "Confirm keynote speaker contracts and travel accommodations",
        description: "Finalize honorariums, flight reservations, and hotel room blocks.",
        priority: "HIGH",
      },
    ],
    30: [
      {
        title: "Distribute sponsor booth floor plans and branding kits",
        description: "Provide booth dimensions, electrical power guidelines, and banner specs.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
    14: [
      {
        title: "Print attendee lanyard badges and company conference brochures",
        description: "Proof attendee name spelling, company logos, and session agenda pocket cards.",
        priority: "MEDIUM",
      },
    ],
  },
  concert: {
    60: [
      {
        title: "Secure city sound permits and event insurance",
        description: "Apply for municipal decibel permits, police clearance, and liability insurance.",
        priority: "HIGH",
      },
      {
        title: "Finalize sound system, stage lighting, and generator rentals",
        description: "Reserve line array speakers, subwoofer arrays, stage trusses, and backup generators.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
    14: [
      {
        title: "Arrange artist green room riders and hospitality",
        description: "Stock backstage refreshments, towels, dressing rooms, and security escorts.",
        priority: "MEDIUM",
        isVenueSpecific: true,
      },
    ],
  },
  festival: {
    60: [
      {
        title: "Secure municipal festival permits and emergency services",
        description: "Coordinate with city council, local fire department, and private security teams.",
        priority: "HIGH",
      },
    ],
    30: [
      {
        title: "Allocate food truck and craft vendor stalls",
        description: "Verify food safety certificates, electrical plug allocations, and waste bins.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
  },
  sports: {
    60: [
      {
        title: "Reserve sports field, pitch markings, and referee officials",
        description: "Confirm tournament schedule, certified match referees, and timing gear.",
        priority: "HIGH",
        isVenueSpecific: true,
      },
    ],
    14: [
      {
        title: "Book certified on-field first aid paramedic team",
        description: "Arrange emergency medical tent, ice packs, stretcher, and ambulance on standby.",
        priority: "HIGH",
      },
    ],
  },
};
