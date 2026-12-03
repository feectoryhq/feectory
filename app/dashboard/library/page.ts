import { redirect } from "next/navigation";
import { routes } from "@/libs/dashboard/routes";

// The Library lives at /dashboard; /dashboard/library only hosts item pages.
export default function LibraryIndex() {
  redirect(routes.library);
}
