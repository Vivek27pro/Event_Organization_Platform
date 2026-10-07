import { type FormFieldType } from "./schemas";

export interface TemplateFieldConfig {
  label: string;
  type: FormFieldType;
  required: boolean;
  helpText?: string;
  placeholder?: string;
  options?: string[];
  sortOrder: number;
}

export interface FormTemplate {
  key: string;
  title: string;
  description: string;
  confirmationMessage: string;
  fields: TemplateFieldConfig[];
}

export const FORM_TEMPLATES: Record<string, FormTemplate> = {
  basic_registration: {
    key: "basic_registration",
    title: "Basic Registration",
    description: "Collect essential attendee contact information.",
    confirmationMessage: "Thank you for registering! We look forward to seeing you.",
    fields: [
      {
        label: "Full Name",
        type: "TEXT",
        required: true,
        placeholder: "e.g. Jane Doe",
        sortOrder: 0,
      },
      {
        label: "Email Address",
        type: "EMAIL",
        required: true,
        placeholder: "jane@example.com",
        helpText: "We will send event updates to this address.",
        sortOrder: 1,
      },
      {
        label: "Phone Number",
        type: "PHONE",
        required: false,
        placeholder: "+91 98765 43210",
        helpText: "Optional mobile phone for day-of SMS notifications.",
        sortOrder: 2,
      },
    ],
  },

  wedding_guest: {
    key: "wedding_guest",
    title: "Wedding Guest RSVP & Details",
    description: "Collect attendance, dietary preferences, and travel accommodations for our special day.",
    confirmationMessage: "Thank you for your RSVP! We cannot wait to celebrate together.",
    fields: [
      {
        label: "Guest Name",
        type: "TEXT",
        required: true,
        placeholder: "Your full name",
        sortOrder: 0,
      },
      {
        label: "Number of Guests",
        type: "NUMBER",
        required: true,
        placeholder: "1",
        helpText: "Total number of attendees in your party including yourself.",
        sortOrder: 1,
      },
      {
        label: "Food Preference",
        type: "DROPDOWN",
        required: true,
        options: ["Vegetarian", "Non-Vegetarian", "Vegan", "Jain", "No Preference"],
        helpText: "Please choose your meal preference for the reception.",
        sortOrder: 2,
      },
      {
        label: "Accommodation Required",
        type: "RADIO",
        required: true,
        options: ["Yes", "No"],
        helpText: "Let us know if you need hotel room arrangements reserved.",
        sortOrder: 3,
      },
      {
        label: "Special Notes & Dietary Allergies",
        type: "LONG_TEXT",
        required: false,
        placeholder: "Song requests, severe allergies, or special assistance needed...",
        sortOrder: 4,
      },
    ],
  },

  conference_registration: {
    key: "conference_registration",
    title: "Conference Attendee Registration",
    description: "Register for keynotes, workshops, and breakout sessions.",
    confirmationMessage: "Registration confirmed! Check your inbox for pass details and schedule links.",
    fields: [
      {
        label: "Full Name",
        type: "TEXT",
        required: true,
        placeholder: "Jane Doe",
        sortOrder: 0,
      },
      {
        label: "Work Email",
        type: "EMAIL",
        required: true,
        placeholder: "jane@company.com",
        sortOrder: 1,
      },
      {
        label: "Company / Organization",
        type: "TEXT",
        required: true,
        placeholder: "Acme Corp",
        sortOrder: 2,
      },
      {
        label: "Job Title",
        type: "TEXT",
        required: true,
        placeholder: "Senior Engineering Lead",
        sortOrder: 3,
      },
      {
        label: "Session Selection",
        type: "CHECKBOX",
        required: true,
        options: [
          "Keynote Address",
          "AI & Architecture",
          "Engineering Leadership",
          "Product Workshop",
          "Networking Dinner",
        ],
        helpText: "Select which sessions and tracks you plan to attend.",
        sortOrder: 4,
      },
    ],
  },
};
