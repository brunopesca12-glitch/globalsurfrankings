import { notFound } from "next/navigation";

/** Guardian waiting is closed. Accept, delete, and manage pages are not served. */
export default function GuardianLayout() {
  notFound();
}
