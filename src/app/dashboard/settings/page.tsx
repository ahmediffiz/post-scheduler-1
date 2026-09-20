import { requireUser } from "@/lib/auth";
import SettingsClient from "@/components/dashboard/SettingsClient";

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <SettingsClient
      user={{
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        company: user.company,
        timezone: user.timezone,
      }}
    />
  );
}
