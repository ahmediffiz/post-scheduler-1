import { Suspense } from "react";
import SignupForm from "@/components/auth/SignupForm";

export const metadata = {
  title: "Sign Up – Scheduliz",
};

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
