import { GlobalRole } from "@prisma/client";
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    globalRole?: GlobalRole | string;
  }

  interface Session {
    user: {
      id: string;
      globalRole?: GlobalRole | string;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    globalRole?: GlobalRole | string;
  }
}
