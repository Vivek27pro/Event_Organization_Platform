import { z } from "zod";

export const documentCategoryEnum = z.enum([
  "CONTRACT",
  "INVOICE",
  "AGREEMENT",
  "PLAN",
  "PERMIT",
  "IMAGE",
  "OTHER",
]);

export type DocumentCategoryType = z.infer<typeof documentCategoryEnum>;

export const uploadDocumentMetadataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(120, "Title cannot exceed 120 characters"),
  category: documentCategoryEnum,
  vendorId: z.string().trim().nullable().optional(),
});

export const updateDocumentSchema = z.object({
  documentId: z.string().min(1, "Document ID is required"),
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(120, "Title cannot exceed 120 characters"),
  category: documentCategoryEnum,
  vendorId: z.string().trim().nullable().optional(),
});

export const deleteDocumentSchema = z.object({
  documentId: z.string().min(1, "Document ID is required"),
});
