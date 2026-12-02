import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/Forms";
import { lightCard, lightLink } from "@/components/light-ui";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
      <div className={lightCard}>
        <h1 className="font-serif text-[40px] leading-[1.05] md:text-5xl">Forgot password</h1>
        <p className="mt-3 text-sm leading-relaxed">
          We email a single-use link that expires in 60 minutes. It comes from GSR &lt;no-reply@gsr.surf&gt;.
        </p>
        <div className="mt-6">
          <ForgotPasswordForm />
        </div>
        <p className="mt-4">
          <Link href="/sign-in" className={lightLink}>
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
