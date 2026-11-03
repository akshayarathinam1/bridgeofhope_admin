import { redirect } from "next/navigation";

/** "My account" moved into Settings (Profile tab); keep old links and bookmarks working. */
export default function AccountPage() {
  redirect("/settings");
}
