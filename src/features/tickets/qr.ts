import QRCode from "qrcode";

export interface TicketQrOptions {
  margin?: number;
  width?: number;
  errorCorrectionLevel?: "L" | "M" | "Q" | "H";
}

/**
 * Generates an inline SVG string containing ONLY the ticket code.
 * Deterministic, server-generated, and never makes external network calls.
 *
 * @param ticketCode Raw unique Ticket.code
 * @param options QR code rendering configuration
 */
export async function generateTicketQrSvg(
  ticketCode: string,
  options: TicketQrOptions = {}
): Promise<string> {
  if (!ticketCode || typeof ticketCode !== "string") {
    throw new Error("Ticket code must be a non-empty string");
  }

  // Strictly encode ONLY the ticket code — no personal data or URLs
  const rawSvg = await QRCode.toString(ticketCode.trim(), {
    type: "svg",
    margin: options.margin ?? 2,
    width: options.width ?? 256,
    errorCorrectionLevel: options.errorCorrectionLevel ?? "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });

  return rawSvg.trim();
}

/**
 * Generates a base64 Data URL containing ONLY the ticket code.
 * Useful for <img> tags and browser rendering.
 *
 * @param ticketCode Raw unique Ticket.code
 * @param options QR code rendering configuration
 */
export async function generateTicketQrDataUrl(
  ticketCode: string,
  options: TicketQrOptions = {}
): Promise<string> {
  if (!ticketCode || typeof ticketCode !== "string") {
    throw new Error("Ticket code must be a non-empty string");
  }

  // Strictly encode ONLY the ticket code — no personal data or URLs
  return QRCode.toDataURL(ticketCode.trim(), {
    margin: options.margin ?? 2,
    width: options.width ?? 256,
    errorCorrectionLevel: options.errorCorrectionLevel ?? "M",
    color: {
      dark: "#000000",
      light: "#FFFFFF",
    },
  });
}

/**
 * Extracts the 2D bit matrix representation of the QR code for deterministic
 * verification and Phase 7 scanning inspection.
 */
export function getTicketQrMatrix(
  ticketCode: string,
  options: TicketQrOptions = {}
): { size: number; data: boolean[][] } {
  if (!ticketCode || typeof ticketCode !== "string") {
    throw new Error("Ticket code must be a non-empty string");
  }

  const qr = QRCode.create(ticketCode.trim(), {
    errorCorrectionLevel: options.errorCorrectionLevel ?? "M",
  });

  const size = qr.modules.size;
  const data: boolean[][] = [];

  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      row.push(Boolean(qr.modules.get(r, c)));
    }
    data.push(row);
  }

  return { size, data };
}
